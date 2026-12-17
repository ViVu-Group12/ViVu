import { useState, useEffect, useRef, type MutableRefObject } from 'react';
import { api } from '../api';
import type {
  Filters,
  SearchRequest,
  SearchResult,
  Knowledge,
} from '../../../api/src/discovery/types';
import { dedupeSearchItems } from '../explore/sharedDiscoveryState';
import { safeUrl } from '../explore/sharedDiscoveryState';
import sendIcon from '../assets/explore/send.svg';
import './discovery.css';

function isDiscoveryFallback(status: number, body: unknown): body is SearchResult {
  return (
    status === 503 &&
    !!body &&
    typeof body === 'object' &&
    'status' in body &&
    body.status === 'unavailable' &&
    'blocks' in body &&
    Array.isArray(body.blocks) &&
    'items' in body &&
    Array.isArray(body.items) &&
    'interpretedFilters' in body &&
    !!body.interpretedFilters
  );
}

type Turn = { query: string; reply?: string; sources?: Knowledge[]; error?: boolean };
const suggestions = [
  'Find restaurants in Da Nang',
  'What is Hội An famous for?',
  'Tìm khách sạn ở Hà Nội',
];

function isInformation(result: SearchResult) {
  return result.status === 'information' || result.blocks.some((block) => block.type === 'answer');
}

function answer(result: SearchResult, query: string): string {
  const { interpretedFilters: f, items, status } = result;
  const vi =
    /(?:^|\s)(?:tìm|tim|tôi|toi|mình|minh|cho|ở|cần|muốn|dị|nhà|quán|dưới|đổi|hãy|giá|khách|gợi|có|gần)(?:\s|$)/iu.test(
      query,
    );
  const tx = (en: string, vn: string) => (vi ? vn : en);
  const lines = result.blocks.flatMap((block) => ('text' in block ? [block.text] : []));
  if (isInformation(result)) return lines.join(' ');
  if (status === 'unavailable' || result.requiresClarification)
    return (
      lines.join(' ') ||
      result.clarificationQuestion ||
      tx(
        'I couldn’t search right now. Try the Explore filters.',
        'Bạn có thể thử bộ lọc trong Khám phá.',
      )
    );
  const kinds = {
    RESTAURANT: tx('restaurants', 'nhà hàng'),
    HOTEL: tx('hotels', 'khách sạn'),
    DESTINATION: tx('attractions', 'điểm tham quan'),
    FOOD: tx('local food', 'ẩm thực địa phương'),
  };
  const what = f.kind ? kinds[f.kind] : tx('places', 'địa điểm');
  const where = f.region ? tx(' in ', ' ở ') + f.region : '';
  const budget = f.priceLimit
    ? tx(' up to ', ' tối đa ') + f.priceLimit.toLocaleString('en-US') + ' VND'
    : '';
  lines.unshift(tx('I searched for ', 'Mình đã tìm ') + what + where + budget + '.');
  const specific = f.excludedAllergens?.filter((a) => a === 'crab' || a === 'shrimp') ?? [];
  if (specific.length)
    lines.push(
      tx(
        'I selected Shellfish allergy for ' + specific.join(' and ') + '.',
        'Mình đã chọn Dị ứng động vật có vỏ cho ' +
          specific.map((a) => (a === 'crab' ? 'cua' : 'tôm')).join(' và ') +
          '.',
      ),
    );
  if (!items.length)
    lines.push(tx('I found no matches with these filters.', 'Không tìm thấy kết quả phù hợp.'));
  else if (status === 'unverified')
    lines.push(
      tx(
        'The options in Explore still need verification.',
        'Các lựa chọn trong Khám phá vẫn cần được xác minh.',
      ),
    );
  else
    lines.push(
      tx('You can review the results in Explore.', 'Bạn có thể xem kết quả trong Khám phá.'),
    );
  if (f.excludedAllergens?.length)
    lines.push(
      tx(
        'Please confirm ingredients and cross-contact with the venue.',
        'Hãy xác nhận thành phần và nguy cơ tiếp xúc chéo với cơ sở.',
      ),
    );
  return lines.join(' ');
}

export function Discovery({
  anchor,
  initialQuestion = '',
  sharedFilters,
  stateRevisionRef,
  onBumpRevision,
  onAiResult,
  referencePlaceId,
}: {
  anchor: string;
  initialQuestion?: string;
  sharedFilters: Filters;
  stateRevisionRef: MutableRefObject<number>;
  onBumpRevision: () => number;
  referencePlaceId?: string;
  onAiResult: (result: SearchResult | null, error?: string) => void;
}) {
  const [question, setQuestion] = useState(() => initialQuestion.slice(0, 500));
  const [turns, setTurns] = useState<Turn[]>([]);
  const [clarifying, setClarifying] = useState(false);
  const [busy, setBusy] = useState(false);
  const active = useRef<AbortController | null>(null);
  const context = useRef<{ query: string; revision: number } | null>(null);
  const log = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => () => active.current?.abort(), []);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [turns, busy]);
  function reset() {
    active.current?.abort();
    onBumpRevision();
    context.current = null;
    setTurns([]);
    setBusy(false);
    setQuestion('');
    setClarifying(false);
    input.current?.focus();
  }
  async function send(value: string) {
    const query = value.trim();
    if (!query || busy) return;
    const previousQuery =
      context.current?.revision === stateRevisionRef.current ? context.current.query : undefined;
    const request: SearchRequest = {
      mode: 'natural',
      query,
      previousQuery,
      anchor: anchor || undefined,
      referencePlaceId,
      confirmedFilters: Object.keys(sharedFilters).length ? sharedFilters : undefined,
    };
    const revision = onBumpRevision();
    const controller = new AbortController();
    active.current = controller;
    setQuestion('');
    setBusy(true);
    setTurns((prev) => [...prev, { query }]);
    const finish = (turn: Turn) => setTurns((prev) => [...prev.slice(0, -1), turn]);
    const superseded = () => {
      if (controller.signal.aborted) return true;
      if (revision === stateRevisionRef.current) return false;
      finish({ query, reply: 'I kept your newer filter changes.' });
      return true;
    };
    try {
      const raw = await api<SearchResult>(
        '/discovery/search',
        { method: 'POST', body: JSON.stringify(request), signal: controller.signal },
        isDiscoveryFallback,
      );
      if (superseded()) return;
      const result = { ...raw, items: dedupeSearchItems(raw.items) };
      const reply = answer(result, query);
      const sources = result.blocks.flatMap((block) =>
        block.type === 'sources' ? block.items : [],
      );
      finish({ query, reply, sources, error: result.status === 'unavailable' });
      setClarifying(result.requiresClarification);
      if (!isInformation(result)) {
        context.current = { query, revision };
        onAiResult(result, result.status === 'unavailable' ? reply : undefined);
      } else if (context.current && context.current.query === previousQuery)
        context.current.revision = revision;
    } catch (error) {
      if (superseded()) return;
      const reply = error instanceof Error ? error.message : 'Discovery request failed.';
      finish({ query, reply, error: true });
      onAiResult(null, reply);
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  return (
    <section className="discovery-chat" aria-label="Travel chat">
      <div className="chat-tools">
        <span>
          {anchor ? 'Search context from your Trip selection: ' + anchor : 'Explore with ViVu'}
        </span>
        <button type="button" onClick={reset} disabled={!turns.length}>
          New chat
        </button>
      </div>
      <div className="chat-history" ref={log} role="log" aria-label="Conversation">
        <div className="chat-bubble">
          Where would you like to explore? Tell me what you’re looking for and I’ll update your
          filters.
        </div>
        {!turns.length && (
          <div className="chat-suggestions">
            {suggestions.map((q) => (
              <button type="button" key={q} onClick={() => void send(q)}>
                {q}
              </button>
            ))}
          </div>
        )}
        {turns.map(({ query, reply, sources, error }, i) => (
          <div className="chat-turn" key={i}>
            <div className="chat-bubble chat-user">{query}</div>
            {reply || sources?.length ? (
              <div className="chat-bubble" role={error ? 'alert' : undefined}>
                {reply}
                {sources?.map((source) => (
                  <div className="chat-source" key={source.sourceId}>
                    {source.excerpt}
                    <a href={safeUrl(source.url)} target="_blank" rel="noreferrer">
                      {source.title}
                      <span aria-hidden="true"> ↗</span>
                    </a>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        ))}
        {busy && (
          <div role="status" className="chat-bubble chat-thinking">
            Searching…
          </div>
        )}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send(question);
        }}
      >
        <input
          ref={input}
          aria-label={clarifying ? 'Reply to continue' : 'Natural-language search'}
          placeholder={clarifying ? 'Reply to continue…' : 'Message Trip Assistant…'}
          maxLength={500}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
        />
        <button type="submit" aria-label="Ask" disabled={busy || !question.trim()}>
          <img src={sendIcon} alt="" />
        </button>
      </form>
    </section>
  );
}
