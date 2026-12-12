import { useEffect, useRef, useState } from 'react';
import { api, ApiFailure, post, type User } from '../api';
import './moderation.css';

type QueueKind = 'services' | 'reviews';
type Visibility = 'VISIBLE' | 'HIDDEN';
type Target = { id: string; version: number; visibility: Visibility } & (
  | { name: string; description: string; address: string; status: string }
  | { recordId: string; rating: number; content: string }
);
type Page = { items: Target[]; page: number; total: number };
type Decision = {
  targetId: string;
  version: number;
  audit: { id: string; resultingState: Visibility };
};

const pageSize = 20;

export function AdminModeration({
  role,
  onExpired,
}: {
  role: User['role'];
  onExpired: () => void;
}) {
  const [kind, setKind] = useState<QueueKind>('services');
  if (role !== 'ADMIN')
    return (
      <main className="moderation-page">
        <h1>Admin moderation</h1>
        <p role="alert">Only administrators can access this page.</p>
        <a href="/">Back to ViVu</a>
      </main>
    );

  return (
    <main className="moderation-page">
      <a href="/">Back to ViVu</a>
      <h1>Admin moderation</h1>
      <nav className="moderation-controls" aria-label="Moderation queues">
        <button
          type="button"
          aria-pressed={kind === 'services'}
          onClick={() => setKind('services')}
        >
          Listings
        </button>
        <button type="button" aria-pressed={kind === 'reviews'} onClick={() => setKind('reviews')}>
          Reviews
        </button>
      </nav>
      <ModerationQueue key={kind} kind={kind} onExpired={onExpired} />
    </main>
  );
}

function ModerationQueue({ kind, onExpired }: { kind: QueueKind; onExpired: () => void }) {
  const endpoint = '/v1/admin/' + kind;
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Page>();
  const [reload, setReload] = useState(0);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [refreshRequired, setRefreshRequired] = useState(false);
  const applying = useRef(false);
  const query = endpoint + '?page=' + page + '&pageSize=' + pageSize;

  useEffect(() => {
    const controller = new AbortController();
    void api<Page>(query, { signal: controller.signal }).then(
      (result) => {
        if (!controller.signal.aborted) setData(result);
      },
      (failure: unknown) => {
        if (controller.signal.aborted) return;
        if (failure instanceof ApiFailure && failure.status === 401) onExpired();
        else setError('Could not load the moderation queue.');
      },
    );
    return () => controller.abort();
  }, [query, reload, onExpired]);

  function openPage(next: number) {
    setError('');
    setMessage('');
    setData(undefined);
    setRefreshRequired(false);
    setPage(next);
    setReload((value) => value + 1);
  }

  async function decide(target: Target, reason: string): Promise<boolean> {
    if (applying.current || refreshRequired) return false;
    applying.current = true;
    setBusy(true);
    setError('');
    setMessage('');
    const action = target.visibility === 'VISIBLE' ? 'HIDE' : 'RESTORE';
    try {
      const decision = await post<Decision>(
        endpoint + '/' + encodeURIComponent(target.id) + '/moderation',
        {
          action,
          expectedVersion: target.version,
          reason,
        },
      );
      setData(
        (current) =>
          current && {
            ...current,
            items: current.items.map((item) =>
              item.id === decision.targetId
                ? { ...item, version: decision.version, visibility: decision.audit.resultingState }
                : item,
            ),
          },
      );
      setMessage(
        (action === 'HIDE' ? 'Content hidden.' : 'Content restored.') +
          ' Audit ID ' +
          decision.audit.id,
      );
      return true;
    } catch (failure) {
      if (failure instanceof ApiFailure && failure.status === 401) onExpired();
      else if (failure instanceof ApiFailure && failure.status === 409) {
        try {
          setData(await api<Page>(query));
          setError('Content changed. Review the current version before submitting again.');
        } catch (refreshFailure) {
          if (refreshFailure instanceof ApiFailure && refreshFailure.status === 401) onExpired();
          else {
            setRefreshRequired(true);
            setError('Could not refresh the current version. Reload the queue before retrying.');
          }
        }
      } else
        setError(failure instanceof ApiFailure ? failure.message : 'Could not save the decision.');
      return false;
    } finally {
      applying.current = false;
      setBusy(false);
    }
  }

  return (
    <section aria-label={kind === 'services' ? 'Listings queue' : 'Reviews queue'}>
      {message && <p role="status">{message}</p>}
      {error && <p role="alert">{error}</p>}
      {!data && !error && <p role="status">Loading moderation queue…</p>}
      <div className="moderation-controls">
        <button type="button" disabled={busy} onClick={() => openPage(page)}>
          Reload queue
        </button>
        {data && data.total > pageSize && (
          <>
            <button type="button" disabled={busy || page <= 1} onClick={() => openPage(page - 1)}>
              Previous page
            </button>
            <span>
              Page {page} of {Math.ceil(data.total / pageSize)}
            </span>
            <button
              type="button"
              disabled={busy || page * pageSize >= data.total}
              onClick={() => openPage(page + 1)}
            >
              Next page
            </button>
          </>
        )}
      </div>
      {data?.items.length === 0 && <p>There is no content in this queue.</p>}
      {data?.items.map((target) => (
        <ModerationCard
          key={target.id}
          target={target}
          busy={busy || refreshRequired}
          decide={decide}
        />
      ))}
    </section>
  );
}

function ModerationCard({
  target,
  busy,
  decide,
}: {
  target: Target;
  busy: boolean;
  decide: (target: Target, reason: string) => Promise<boolean>;
}) {
  const [reason, setReason] = useState('');
  const action = target.visibility === 'VISIBLE' ? 'Hide' : 'Restore';
  const listing = 'name' in target;
  return (
    <article className="moderation-card">
      <h2>{listing ? target.name : 'Review for ' + target.recordId}</h2>
      <p>{listing ? target.address : target.rating + ' / 5'}</p>
      <p className="moderation-content">{listing ? target.description : target.content}</p>
      <p>
        {target.visibility === 'VISIBLE' ? 'Visible' : 'Hidden'} · Version {target.version}
      </p>
      {listing && target.status !== 'APPROVED' ? (
        <p>
          Only approved listings can be moderated. Current status {target.status.toLowerCase()}.
        </p>
      ) : (
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            if (reason.trim() && (await decide(target, reason.trim()))) setReason('');
          }}
        >
          <label>
            Reason for {action === 'Hide' ? 'hiding' : 'restoring'}
            <textarea
              required
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              disabled={busy}
            />
          </label>
          <button type="submit" disabled={busy || !reason.trim()}>
            {action} {listing ? 'listing' : 'review'}
          </button>
        </form>
      )}
    </article>
  );
}
