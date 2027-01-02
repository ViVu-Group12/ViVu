import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { api, ApiFailure } from '../api';
import { useItineraryRoutes } from './useItineraryRoutes';
import { localTime, zonedInstant } from './time';
import type {
  Activity,
  ActivityOrderResult,
  ItineraryData,
  OrderingPreview,
  PlacePoint,
  TripDay,
} from './types';
import rail from '../assets/itinerary/DashedRail.svg';
import groupIcon from '../assets/explore/group.svg';
import './itinerary.css';
import { VietnamMapSlot as VietnamMap } from '../map/PersistentVietnamMap';
import { TripAssistant } from '../trips/TripAssistant';
import { Discovery as NaturalDiscovery } from '../discovery/Discovery';
import { TripMapHeader } from '../trips/TripMapHeader';
import type { TripMapSummary } from '../trips/TripMapHeader';
import { TripExpensesPanel } from '../expenses/TripExpensesPanel';
import { TripCollaborationPanel } from '../collaboration/TripCollaborationPanel';

type Draft = {
  point?: PlacePoint;
  id?: string;
  title: string;
  start: string;
  end: string;
  note: string;
  expectedVersion: number;
};
const shortTime = (value: string, zone: string) => localTime(value, zone).slice(0, 5);
const dateLabel = (date: string) =>
  new Intl.DateTimeFormat('en', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(date + 'T12:00:00Z'));

export function Itinerary({
  tripId,
  onBack,
  onExpired,
  renderHeader,
  suggestedId,
  suggestedTitle,
  suggestedPoint,
  onNavigationGuard,
  onRecommended,
  initialSummary,
  onSummaryChange,
  hideAssistant = false,
  assistantOpen = false,
  onCloseAssistant,
  onSuggestionApplied,
}: {
  tripId: string;
  onBack: () => void;
  onExpired: () => void;
  renderHeader?: (onBack: () => boolean) => ReactNode;
  suggestedId?: number;
  suggestedTitle?: string;
  suggestedPoint?: PlacePoint;
  onNavigationGuard?: (tripId: string, canLeave: (() => boolean) | null) => void;
  onRecommended?: () => void;
  initialSummary?: TripMapSummary;
  onSummaryChange?: (tripId: string, summary: TripMapSummary) => void;
  hideAssistant?: boolean;
  assistantOpen?: boolean;
  onCloseAssistant?: () => void;
  onSuggestionApplied?: () => void;
}) {
  const [groupOpen, setGroupOpen] = useState(false);
  const [data, setData] = useState<ItineraryData | null>(null),
    [dayId, setDayId] = useState('');
  const [selected, setSelected] = useState<string | null>(null),
    [draft, setDraft] = useState<Draft | null>(null);
  const [loading, setLoading] = useState(true),
    [saving, setSaving] = useState(false),
    [error, setError] = useState('');
  const [stale, setStale] = useState(false),
    [overlap, setOverlap] = useState(''),
    [notice, setNotice] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]),
    [transportPreference, setTransportPreference] = useState(''),
    [suggesting, setSuggesting] = useState(false),
    [orderError, setOrderError] = useState(''),
    [orderPreview, setOrderPreview] = useState<{
      dayId: string;
      selectedActivityIds: string[];
      result: OrderingPreview;
    } | null>(null);
  const [findingPlace, setFindingPlace] = useState(false);
  const [showExpenses, setShowExpenses] = useState(false);
  useEffect(() => {
    setShowExpenses(false);
    setGroupOpen(false);
  }, [tripId]);
  useEffect(() => {
    if (!assistantOpen) return;
    if (typeof window !== 'undefined' && window.innerWidth < 1280) {
      setShowExpenses(false);
      setGroupOpen(false);
    }
  }, [assistantOpen]);
  const titleInput = useRef<HTMLInputElement>(null),
    savingRef = useRef(false),
    activeDayRef = useRef(''),
    generation = useRef(0),
    suggestGeneration = useRef(0);
  const day = data?.days.find((d) => d.id === dayId);
  useEffect(() => {
    activeDayRef.current = dayId;
  }, [dayId]);
  useEffect(() => {
    suggestGeneration.current++;
    setSuggesting(false);
    setSelectedIds([]);
    setTransportPreference('');
    setOrderPreview(null);
    setOrderError('');
  }, [tripId]);
  const routes = useItineraryRoutes(data?.id === tripId ? data : null, dayId, onExpired);
  const canEdit = !!data && data.role !== 'VIEWER';
  const canLeave = useCallback(() => {
    if (saving || suggesting) return false;
    return !draft || window.confirm('Discard the unsaved activity and return to your trips?');
  }, [saving, suggesting, draft]);
  useEffect(() => {
    onNavigationGuard?.(tripId, canLeave);
    return () => onNavigationGuard?.(tripId, null);
  }, [onNavigationGuard, tripId, canLeave]);
  const activity = day?.activities.find((a) => a.id === selected);

  const request = useCallback(
    async <T,>(path: string, options: RequestInit = {}) => {
      try {
        return await api<T>(path, options);
      } catch (e) {
        if (e instanceof ApiFailure && e.status === 401) onExpired();
        throw e;
      }
    },
    [onExpired],
  );

  const load = useCallback(async () => {
    const current = ++generation.current;
    setLoading(true);
    try {
      const result = await request<ItineraryData>(`/trips/${tripId}/itinerary`);
      if (current === generation.current) {
        setData(result);
        const resolvedDayId = result.days.some((d) => d.id === activeDayRef.current)
          ? activeDayRef.current
          : (result.days[0]?.id ?? '');
        activeDayRef.current = resolvedDayId;
        setDayId(resolvedDayId);
        const validIds = new Set(
          result.days.find((d) => d.id === resolvedDayId)?.activities.map((a) => a.id) ?? [],
        );
        setSelectedIds((prev) => prev.filter((id) => validIds.has(id)));
      }
      return result;
    } finally {
      if (current === generation.current) setLoading(false);
    }
  }, [tripId, request]);
  const invalidate = useCallback(() => {
    generation.current++;
    suggestGeneration.current++;
  }, []);
  useEffect(() => {
    void load().catch((e) => setError((e as Error).message));
    return invalidate;
  }, [load, invalidate]);
  const draftKey = draft?.id ?? (draft ? 'new' : null);
  const lastSuggestionKey = useRef<string | number | null>(null);
  useEffect(() => {
    const key = suggestedId ?? (suggestedTitle ? `legacy:${suggestedTitle}` : null);
    if (key === null || lastSuggestionKey.current === key || !suggestedTitle || !data || !day)
      return;
    lastSuggestionKey.current = key;
    if (!canEdit) {
      setNotice('This trip is read-only. Choose an editable trip to add activities.');
      return;
    }
    if (savingRef.current || suggesting || stale) return;
    if (draft && !window.confirm('Discard the unsaved activity and use this place?')) return;
    suggestGeneration.current++;
    setFindingPlace(false);
    setDraft({
      title: suggestedTitle,
      point: suggestedPoint,
      start: '09:00',
      end: '10:00',
      note: '',
      expectedVersion: day.itineraryVersion,
    });
    setShowExpenses(false);
    setGroupOpen(false);
    setOrderPreview(null);
    setOrderError('');
    setSelected(null);
    setError('');
    setOverlap('');
    setNotice('');
    onSuggestionApplied?.();
  }, [
    onSuggestionApplied,
    suggestedId,
    suggestedTitle,
    suggestedPoint,
    data,
    day,
    canEdit,
    draft,
    suggesting,
    stale,
  ]);
  useEffect(() => {
    if (draftKey !== null) titleInput.current?.focus();
  }, [draftKey]);

  const failure = (e: unknown) => {
    if (e instanceof ApiFailure && e.code === 'STALE_ITINERARY') {
      setStale(true);
      setOverlap('');
    }
    setError((e as Error).message);
  };
  const openForm = (item?: Activity, title = '', point?: PlacePoint) => {
    if (!day || !data || !canEdit || suggesting) return;
    suggestGeneration.current++;
    setDraft({
      id: item?.id,
      point,
      title: item?.title ?? title,
      start: item ? localTime(item.startAt, data.timezone) : '09:00',
      end: item ? localTime(item.endAt, data.timezone) : '10:00',
      note: item?.note ?? '',
      expectedVersion: day.itineraryVersion,
    });
    setShowExpenses(false);
    setGroupOpen(false);
    setOrderPreview(null);
    setOrderError('');
    setSelected(item?.id ?? null);
    setError('');
    setOverlap('');
    setNotice('');
  };
  async function save(event?: FormEvent, confirmOverlap = false) {
    event?.preventDefault();
    if (!draft || !day || !data || savingRef.current || stale || !canEdit) return;
    savingRef.current = true;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const payload = {
        title: draft.title,
        ...draft.point,
        startAt: zonedInstant(day.date, draft.start, data.timezone),
        endAt: zonedInstant(day.date, draft.end, data.timezone),
        note: draft.note,
        expectedVersion: draft.expectedVersion,
        confirmOverlap,
      };
      if (payload.endAt <= payload.startAt)
        throw new Error('End time must be after the start time.');
      const result = await request<Activity>(
        draft.id
          ? `/trips/${tripId}/activities/${draft.id}`
          : `/trips/${tripId}/days/${day.id}/activities`,
        { method: draft.id ? 'PATCH' : 'POST', body: JSON.stringify(payload) },
      );
      setDraft(null);
      setOverlap('');
      setOrderPreview(null);
      setOrderError('');
      setSelected(result.id);
      setNotice('Activity saved.');
      await load();
    } catch (e) {
      if (e instanceof ApiFailure && e.code === 'OVERLAP_CONFIRMATION_REQUIRED')
        setOverlap(e.message);
      else failure(e);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }
  async function remove(item: Activity) {
    if (
      !day ||
      savingRef.current ||
      suggesting ||
      stale ||
      !canEdit ||
      !window.confirm(`Remove “${item.title}” from this day?`)
    )
      return;
    savingRef.current = true;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await request(`/trips/${tripId}/activities/${item.id}`, {
        method: 'DELETE',
        body: JSON.stringify({ expectedVersion: day.itineraryVersion }),
      });
      setSelected(null);
      setDraft(null);
      setOverlap('');
      setOrderPreview(null);
      setOrderError('');
      setSelectedIds((prev) => prev.filter((id) => id !== item.id));
      setNotice('Activity removed.');
      await load();
    } catch (e) {
      failure(e);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }
  async function reload() {
    suggestGeneration.current++;
    setSuggesting(false);
    setError('');
    setOrderError('');
    setOverlap('');
    try {
      const latest = await load();
      const latestDay = latest.days.find((d) => d.id === dayId);
      setDraft((value) =>
        value && latestDay ? { ...value, expectedVersion: latestDay.itineraryVersion } : null,
      );
      setOrderPreview(null);
      setStale(false);
      setNotice(
        draft && latestDay
          ? 'Latest itinerary loaded. Review your draft before saving.'
          : 'Latest itinerary loaded.',
      );
    } catch (e) {
      failure(e);
    }
  }
  function changeDay(next: TripDay) {
    if (saving || suggesting) return;
    if (draft && !window.confirm('Discard the unsaved activity and switch days?')) return;
    suggestGeneration.current++;
    activeDayRef.current = next.id;
    setDayId(next.id);
    setStale(false);
    setDraft(null);
    setSelected(null);
    setSelectedIds([]);
    setOrderPreview(null);
    setOrderError('');
    setOverlap('');
    setError('');
    setNotice('');
  }
  function toggleSelection(id: string) {
    setShowExpenses(false);
    setGroupOpen(false);
    setOrderError('');
    setOrderPreview(null);
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }
  async function requestOrderPreview() {
    if (!day || !canEdit || stale || savingRef.current || suggesting || selectedIds.length < 2)
      return;
    setShowExpenses(false);
    setGroupOpen(false);
    const targetDayId = day.id;
    const orderedSelection = day.activities
      .filter((item) => selectedIds.includes(item.id))
      .map((item) => item.id);
    if (orderedSelection.length < 2) return;
    const reqId = ++suggestGeneration.current;
    setSuggesting(true);
    setOrderError('');
    setError('');
    setNotice('');
    try {
      const result = await request<OrderingPreview>(
        `/trips/${tripId}/days/${targetDayId}/ordering-suggestions`,
        {
          method: 'POST',
          body: JSON.stringify({
            selectedActivityIds: orderedSelection,
            expectedVersion: day.itineraryVersion,
            ...(transportPreference ? { transportPreference } : {}),
          }),
        },
      );
      if (reqId === suggestGeneration.current && activeDayRef.current === targetDayId) {
        setOrderPreview({
          dayId: targetDayId,
          selectedActivityIds: orderedSelection,
          result,
        });
      }
    } catch (e) {
      if (reqId !== suggestGeneration.current || activeDayRef.current !== targetDayId) return;
      if (e instanceof ApiFailure && e.code === 'STALE_ITINERARY') {
        setOrderPreview(null);
        failure(e);
      } else {
        setOrderError((e as Error).message);
      }
    } finally {
      if (reqId === suggestGeneration.current) setSuggesting(false);
    }
  }
  async function applyOrderWrite(
    targetDay: TripDay,
    selectedActivityIds: string[],
    orderedActivityIds: string[],
    expectedVersion: number,
  ) {
    if (savingRef.current || stale || !canEdit) return;
    savingRef.current = true;
    setSaving(true);
    setError('');
    setOrderError('');
    setNotice('');
    try {
      await request<ActivityOrderResult>(`/trips/${tripId}/days/${targetDay.id}/activity-order`, {
        method: 'PATCH',
        body: JSON.stringify({ selectedActivityIds, orderedActivityIds, expectedVersion }),
      });
      setOrderPreview(null);
      setSelectedIds([]);
      setNotice('Activity order updated.');
      await load();
    } catch (e) {
      if (e instanceof ApiFailure && e.code === 'STALE_ITINERARY') setOrderPreview(null);
      failure(e);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }
  async function moveActivity(index: number, delta: -1 | 1) {
    if (!day || !canEdit || savingRef.current || suggesting || stale) return;
    const neighbor = day.activities[index + delta];
    const current = day.activities[index];
    if (!current || !neighbor) return;
    const pair = delta < 0 ? [neighbor.id, current.id] : [current.id, neighbor.id];
    const reordered = delta < 0 ? [current.id, neighbor.id] : [neighbor.id, current.id];
    await applyOrderWrite(day, pair, reordered, day.itineraryVersion);
  }
  function back() {
    if (!canLeave()) return false;
    onBack();
    return true;
  }
  function change(key: keyof Draft, value: string) {
    setDraft((current) => (current ? { ...current, [key]: value } : null));
    setOverlap('');
    setError('');
  }
  const overlaps =
    day?.activities.flatMap((a, i) =>
      day.activities
        .slice(i + 1)
        .filter((b) => a.startAt < b.endAt && a.endAt > b.startAt)
        .map((b) => ({ a, b })),
    ) ?? [];

  useEffect(() => {
    if (data && day)
      onSummaryChange?.(tripId, {
        title: data.title,
        destination: data.destination,
        dayCount: data.days.length,
        timezone: data.timezone,
        activityCount: day.activities.length,
      });
  }, [data, day, tripId, onSummaryChange]);
  const schedulePanel = (
    <section
      className={`itinerary-panel ${findingPlace ? 'itinerary-panel--search' : ''}`}
      aria-label="Trip schedule"
    >
      <TripMapHeader
        summary={
          data
            ? {
                title: data.title,
                destination: data.destination,
                dayCount: data.days.length,
                timezone: data.timezone,
                activityCount: day?.activities.length ?? 0,
              }
            : (initialSummary ?? { title: 'Your itinerary', destination: 'Daily itinerary' })
        }
        activeView="itinerary"
        disabled={saving || suggesting}
        onRecommended={() => {
          if (canLeave()) onRecommended?.();
        }}
      />
      <button
        className="itinerary-find-places"
        onClick={() => setFindingPlace(!findingPlace)}
        aria-expanded={findingPlace}
      >
        {findingPlace ? 'Back to day plan' : 'Find places on map'}
      </button>
      {stale && (
        <div className="itinerary-banner itinerary-banner--stale" role="alert">
          <strong>A newer itinerary is available</strong>
          <p>
            {draft
              ? 'Your draft is still here. Reload to review the latest day before saving.'
              : 'Reload to review the latest day before making changes.'}
          </p>
          <button onClick={() => void reload()} disabled={loading}>
            Reload Latest
          </button>
        </div>
      )}
      {error && !stale && (
        <div className="itinerary-banner itinerary-banner--error" role="alert">
          <p>{error}</p>
          {!data && (
            <button onClick={() => void reload()} disabled={loading}>
              Try again
            </button>
          )}
        </div>
      )}
      {notice && (
        <p className="itinerary-notice" role="status">
          {notice}
        </p>
      )}
      {!findingPlace && (
        <>
          <div className="itinerary-timeline" aria-busy={loading}>
            {loading && !data ? (
              <div className="itinerary-empty" role="status">
                <span className="itinerary-empty-icon">◷</span>
                <h2>Loading your itinerary</h2>
                <p>Your days and saved activities will appear here.</p>
              </div>
            ) : null}
            {data && (
              <>
                <nav className="itinerary-days" aria-label="Trip days">
                  {data.days.map((d, i) => (
                    <button
                      key={d.id}
                      aria-current={d.id === dayId ? 'date' : undefined}
                      onClick={() => changeDay(d)}
                      disabled={saving || suggesting}
                    >
                      <strong>Day {i + 1}</strong>
                      <small>
                        {new Date(d.date + 'T12:00:00Z').toLocaleDateString('en', {
                          month: 'short',
                          day: 'numeric',
                          timeZone: 'UTC',
                        })}
                      </small>
                    </button>
                  ))}
                </nav>
                <div className="itinerary-day-meta">
                  <span>
                    {day ? dateLabel(day.date) : 'No days available'} ·{' '}
                    {day?.activities.length ?? 0} stops
                  </span>
                </div>
                <section className="itinerary-route" aria-label="Road distances">
                  <div aria-live="polite">
                    <span>
                      Day <strong>{routes.dayDistance}</strong>
                    </span>
                    <span>
                      Trip <strong>{routes.tripDistance}</strong>
                    </span>
                  </div>
                  <select
                    aria-label="Route vehicle"
                    value={routes.vehicle}
                    onChange={(e) => routes.setVehicle(e.target.value === 'bike' ? 'bike' : 'car')}
                  >
                    <option value="car">Car</option>
                    <option value="bike">Bicycle</option>
                  </select>
                  {routes.excluded > 0 && (
                    <small>
                      Mapped stops only · {routes.excluded} without a location in this trip
                    </small>
                  )}
                  {(routes.pins?.length ?? 0) < 2 && (
                    <small>Two mapped stops are needed for a daily route.</small>
                  )}
                  {routes.stale ? (
                    <button
                      type="button"
                      disabled={loading || saving || suggesting}
                      onClick={() => void reload()}
                    >
                      Reload updated plan
                    </button>
                  ) : (
                    routes.failed && (
                      <button type="button" onClick={routes.retry}>
                        Retry directions
                      </button>
                    )
                  )}
                </section>
                {canEdit && day && day.activities.length >= 2 && (
                  <div className="itinerary-ordering-bar" aria-label="Order selected activities">
                    <div className="itinerary-ordering-row">
                      <span>{selectedIds.length} selected for ordering</span>
                      {selectedIds.length > 0 && (
                        <button
                          type="button"
                          className="itinerary-ordering-clear"
                          onClick={() => {
                            setSelectedIds([]);
                            setOrderPreview(null);
                            setOrderError('');
                          }}
                          disabled={saving || suggesting}
                        >
                          Clear
                        </button>
                      )}
                    </div>
                    <div className="itinerary-ordering-row">
                      <label className="itinerary-ordering-pref">
                        <span>Travel mode</span>
                        <select
                          value={transportPreference}
                          onChange={(e) => {
                            setTransportPreference(e.target.value);
                            setOrderPreview(null);
                            setOrderError('');
                          }}
                          disabled={saving || suggesting || stale}
                        >
                          <option value="">Any</option>
                          <option value="Walking">Walking</option>
                          <option value="Driving">Driving</option>
                          <option value="Public transit">Public transit</option>
                        </select>
                      </label>
                      <button
                        type="button"
                        className="itinerary-ordering-suggest"
                        onClick={() => void requestOrderPreview()}
                        disabled={
                          selectedIds.length < 2 || saving || suggesting || stale || !!draft
                        }
                      >
                        {suggesting ? 'Suggesting…' : 'Suggest Order'}
                      </button>
                    </div>
                  </div>
                )}
                {orderError && (
                  <div className="itinerary-banner itinerary-banner--error" role="alert">
                    <p>{orderError}</p>
                  </div>
                )}
                {orderPreview && day && orderPreview.dayId === day.id && (
                  <section
                    className="itinerary-order-preview"
                    aria-label="Suggested activity order"
                  >
                    <div className="itinerary-order-preview-head">
                      <strong>Suggested order preview</strong>
                      <span>Preview only — nothing is saved until you confirm.</span>
                    </div>
                    <ol className="itinerary-order-preview-list">
                      {orderPreview.result.orderedActivityIds.map((id) => {
                        const item = day.activities.find((a) => a.id === id);
                        if (!item) return null;
                        return (
                          <li key={id}>
                            <strong>{item.title}</strong>
                            <span>
                              {data && shortTime(item.startAt, data.timezone)} –{' '}
                              {data && shortTime(item.endAt, data.timezone)}
                            </span>
                          </li>
                        );
                      })}
                    </ol>
                    <p className="itinerary-order-rationale">{orderPreview.result.rationale}</p>
                    {orderPreview.result.warnings.length > 0 && (
                      <ul className="itinerary-order-notes">
                        {orderPreview.result.warnings.map((warning, i) => (
                          <li key={i}>{warning}</li>
                        ))}
                      </ul>
                    )}
                    {orderPreview.result.routeHints &&
                      orderPreview.result.routeHints.length > 0 && (
                        <ul className="itinerary-order-notes itinerary-order-notes--hints">
                          {orderPreview.result.routeHints.map((hint, i) => (
                            <li key={i}>{hint}</li>
                          ))}
                        </ul>
                      )}
                    <p className="itinerary-order-preserve">
                      Times, dates, and unselected activities remain unchanged.
                    </p>
                    <div className="itinerary-form-actions">
                      <button
                        type="button"
                        className="itinerary-primary"
                        onClick={() =>
                          void applyOrderWrite(
                            day,
                            orderPreview.selectedActivityIds,
                            orderPreview.result.orderedActivityIds,
                            orderPreview.result.baseVersion,
                          )
                        }
                        disabled={saving || suggesting || stale || !!draft}
                      >
                        {saving ? 'Applying…' : 'Confirm & Apply Order'}
                      </button>
                      <button type="button" onClick={() => setOrderPreview(null)} disabled={saving}>
                        Dismiss Preview
                      </button>
                    </div>
                  </section>
                )}
              </>
            )}
            {day && !day.activities.length && (
              <div className="itinerary-empty">
                <span className="itinerary-empty-icon">＋</span>
                <h2>A day full of possibilities</h2>
                <p>
                  {canEdit
                    ? 'Add your first activity and give this day a little shape.'
                    : 'No activities have been planned for this day yet.'}
                </p>
              </div>
            )}
            {day?.activities.map((item, index) => (
              <div key={item.id} className="itinerary-stop">
                <div className="itinerary-rail">
                  <span>{index + 1}</span>
                  {index < day.activities.length - 1 && <img src={rail} alt="" />}
                </div>
                <article
                  className={`itinerary-activity ${selected === item.id ? 'is-selected' : ''}`}
                >
                  <button
                    className="itinerary-select"
                    onClick={() => {
                      if (draft && draft.id !== item.id) return;
                      setShowExpenses(false);
                      setGroupOpen(false);
                      setSelected(item.id);
                    }}
                    aria-pressed={selected === item.id}
                  >
                    <span className="itinerary-time">
                      {data && shortTime(item.startAt, data.timezone)} –{' '}
                      {data && shortTime(item.endAt, data.timezone)}{' '}
                      <span className="itinerary-chip">
                        {item.lat != null ? 'Mapped' : 'Activity'}
                      </span>
                    </span>
                    <strong>{item.title}</strong>
                    <span className="itinerary-note">
                      {item.note || 'Your own little stop along the way.'}
                    </span>
                  </button>
                  {canEdit && day && day.activities.length >= 2 && (
                    <div className="itinerary-activity-tools">
                      <label className="itinerary-order-check">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(item.id)}
                          disabled={saving || suggesting || stale || !!draft}
                          onChange={() => toggleSelection(item.id)}
                          aria-label={`Select ${item.title} for reordering`}
                        />
                        <span>Include</span>
                      </label>
                      <div className="itinerary-move-buttons">
                        <button
                          type="button"
                          onClick={() => void moveActivity(index, -1)}
                          disabled={index === 0 || saving || suggesting || stale || !!draft}
                          aria-label={`Move ${item.title} up`}
                        >
                          Move up
                        </button>
                        <button
                          type="button"
                          onClick={() => void moveActivity(index, 1)}
                          disabled={
                            index === day.activities.length - 1 ||
                            saving ||
                            suggesting ||
                            stale ||
                            !!draft
                          }
                          aria-label={`Move ${item.title} down`}
                        >
                          Move down
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              </div>
            ))}
            {overlaps.length > 0 && (
              <div className="itinerary-banner itinerary-banner--overlap">
                <strong>Overlapping activities</strong>
                {overlaps.map(({ a, b }) => (
                  <p key={a.id + b.id}>
                    {a.title} overlaps {b.title}.{' '}
                    {canEdit ? 'Edit the time to adjust your plan.' : 'These times overlap.'}
                  </p>
                ))}
              </div>
            )}
          </div>
          <footer className="itinerary-panel-footer">
            <span>
              Viewing as {data?.role.toLowerCase() ?? 'member'}
              {data?.role === 'VIEWER' ? ' · Editing locked' : ''}
            </span>
            <button
              className="itinerary-primary"
              onClick={() => openForm()}
              disabled={!canEdit || !day || loading || saving || suggesting || stale || !!draft}
            >
              + Add Activity
            </button>
            <button
              type="button"
              className="itinerary-group"
              aria-pressed={showExpenses}
              disabled={!data || saving || suggesting || !!draft}
              onClick={() => {
                setSelected(null);
                setGroupOpen(false);
                setOrderPreview(null);
                setOrderError('');
                if (!showExpenses) onCloseAssistant?.();
                setShowExpenses((prev) => !prev);
              }}
            >
              Expenses
            </button>
            <button
              type="button"
              className="itinerary-group"
              aria-expanded={groupOpen}
              onClick={() => {
                setShowExpenses(false);
                setSelected(null);
                setOrderPreview(null);
                setOrderError('');
                if (!groupOpen) onCloseAssistant?.();
                setGroupOpen((open) => !open);
              }}
              disabled={!data || saving || suggesting}
            >
              <img src={groupIcon} alt="" /> Group
            </button>
          </footer>
        </>
      )}
    </section>
  );

  return (
    <>
      {renderHeader?.(back)}
      <main className="itinerary itinerary--unified" aria-label="Daily itinerary">
        <div className="itinerary-map-region">
          <VietnamMap
            routePins={findingPlace ? undefined : routes.pins}
            routeLines={findingPlace ? undefined : routes.lines}
            routeLabel={
              !findingPlace && routes.pins && routes.pins.length > 1
                ? `${routes.vehicle === 'car' ? 'Car' : 'Bicycle'} · ${routes.dayDistance}`
                : undefined
            }
            header={schedulePanel}
            queryContext={tripId}
            initialQuery={data?.destination ?? ''}
            showSearch={findingPlace}
            leftPadding={448}
            addLabel="Add to day"
            onAddPlace={
              canEdit && day && !saving && !suggesting && !stale
                ? (place) => {
                    if (
                      draft &&
                      !window.confirm('Discard the unsaved activity and use this place?')
                    )
                      return;
                    setFindingPlace(false);
                    openForm(undefined, place.name, { lat: place.lat, lng: place.lng });
                  }
                : undefined
            }
          />
        </div>
        {draft && day && data ? (
          <aside className="itinerary-editor" aria-labelledby="activity-form-heading">
            <span className="itinerary-eyebrow">
              DAY {data.days.indexOf(day) + 1} · {dateLabel(day.date)}
            </span>
            <h2 id="activity-form-heading">
              {draft.id ? 'Edit your activity' : 'Make time for something good'}
            </h2>
            <p className="itinerary-editor-intro">
              A place to go, a meal to share, or a moment to slow down.
            </p>
            <form onSubmit={(event) => void save(event)}>
              <fieldset disabled={saving || stale}>
                <label>
                  Activity name
                  <input
                    ref={titleInput}
                    value={draft.title}
                    onChange={(e) => change('title', e.target.value)}
                    required
                    placeholder="e.g. A walk along the river"
                  />
                </label>
                <div className="itinerary-form-times">
                  <label>
                    Start time
                    <input
                      type="time"
                      step="1"
                      value={draft.start}
                      onChange={(e) => change('start', e.target.value)}
                      required
                    />
                  </label>
                  <label>
                    End time
                    <input
                      type="time"
                      step="1"
                      value={draft.end}
                      onChange={(e) => change('end', e.target.value)}
                      required
                    />
                  </label>
                </div>
                <p className="itinerary-timezone">Times are in {data.timezone}.</p>
                <label>
                  Notes <span>(optional)</span>
                  <textarea
                    value={draft.note}
                    onChange={(e) => change('note', e.target.value)}
                    rows={3}
                    placeholder="Anything you’d like to remember…"
                  />
                </label>
              </fieldset>
              {overlap && (
                <div className="itinerary-banner itinerary-banner--overlap" role="alert">
                  <strong>These plans overlap</strong>
                  <p>{overlap}</p>
                  <p>Nothing has been saved yet.</p>
                  <button
                    type="button"
                    onClick={() => void save(undefined, true)}
                    disabled={saving || stale}
                  >
                    Keep overlap &amp; save
                  </button>
                </div>
              )}
              <div className="itinerary-form-actions">
                <button
                  className="itinerary-primary"
                  type="submit"
                  disabled={saving || stale || loading}
                >
                  {saving ? 'Saving…' : draft.id ? 'Save changes' : 'Save activity'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDraft(null);
                    setOverlap('');
                    setError('');
                  }}
                  disabled={saving}
                >
                  Cancel
                </button>
              </div>
            </form>
          </aside>
        ) : activity && data ? (
          <aside className="itinerary-detail" aria-label="Selected activity">
            <span className="itinerary-chip">
              Day {data.days.findIndex((d) => d.id === dayId) + 1} · Stop{' '}
              {(day?.activities.indexOf(activity) ?? 0) + 1}
            </span>
            <p className="itinerary-time">
              {shortTime(activity.startAt, data.timezone)} –{' '}
              {shortTime(activity.endAt, data.timezone)}
            </p>
            <h2>{activity.title}</h2>
            <p>{activity.note || 'Leave a little room for the unexpected.'}</p>
            {canEdit && (
              <div className="itinerary-card-actions">
                <button onClick={() => openForm(activity)} disabled={saving || suggesting || stale}>
                  Edit activity
                </button>
                <button
                  onClick={() => void remove(activity)}
                  disabled={saving || suggesting || stale}
                >
                  Remove
                </button>
              </div>
            )}
          </aside>
        ) : showExpenses && data ? (
          <TripExpensesPanel
            key={tripId}
            tripId={tripId}
            role={data.role}
            defaultDate={day?.date ?? data.days[0]?.date ?? ''}
            onExpired={onExpired}
            onClose={() => setShowExpenses(false)}
          />
        ) : null}
        <span className="itinerary-backdrop-label">
          Goong map · {data?.destination ?? 'Your journey'}
        </span>
        {groupOpen && data && (
          <TripCollaborationPanel
            tripId={tripId}
            tripTitle={data.title}
            currentRole={data.role}
            onExpired={onExpired}
            onUpdated={async () => {
              await load();
            }}
            onClose={() => setGroupOpen(false)}
          />
        )}
        {!hideAssistant && (
          <TripAssistant
            initiallyOpen={false}
            context={day ? `Ask about Day ${data!.days.indexOf(day) + 1}` : 'Your trip'}
          >
            <NaturalDiscovery
              compactFilters
              anchor={data?.destination ?? ''}
              onExpired={onExpired}
              placeActionLabel="Add to itinerary"
              onSelectPlace={(place) => {
                if (!canEdit) {
                  setNotice('This trip is read-only. Choose an editable trip to add activities.');
                  return;
                }
                if (!day || saving || suggesting || stale) return;
                if (draft && !window.confirm('Discard the unsaved activity and use this place?'))
                  return;
                setFindingPlace(false);
                openForm(undefined, place.name, place.point);
              }}
              onOpenRecommended={
                onRecommended
                  ? () => {
                      if (canLeave()) onRecommended();
                    }
                  : undefined
              }
            />
          </TripAssistant>
        )}
      </main>
    </>
  );
}
