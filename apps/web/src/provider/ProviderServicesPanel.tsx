import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { api, ApiFailure } from '../api';
import './provider-services.css';

export type ListingMenuItem = {
  name: string;
  priceVnd: number;
};

export type ProviderServiceListing = {
  id: string;
  providerProfileId: string;
  discoveryRecordId: string | null;
  name: string;
  kind: 'RESTAURANT' | 'HOTEL';
  region: string;
  address: string;
  description: string;
  websiteUrl: string | null;
  phone: string | null;
  status: 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'ARCHIVED';
  visibility: 'VISIBLE' | 'HIDDEN';
  version: number;
  lastDecisionReason: string | null;
  goongMatchChoice?: 'UNDECIDED' | 'LINK_GOONG' | 'NEW_PLACE';
  linkedGoongPlaceId?: string | null;
  updatedAt: string;
  menuItems?: ListingMenuItem[];
  indicativeNightlyPriceVnd?: number;
  photoUrls?: string[];
};

export type PlaceCandidate = {
  placeId: string;
  name: string;
  address: string;
  lat: number | null;
  lng: number | null;
};

type CandidatesResponse = {
  candidates: PlaceCandidate[];
  currentChoice: 'UNDECIDED' | 'LINK_GOONG' | 'NEW_PLACE';
  linkedGoongPlaceId: string | null;
};

function formatVnd(amount: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(amount)} VND`;
}

export function ProviderServicesPanel({ onExpired }: { onExpired?: () => void }) {
  const PAGE_SIZE = 20;
  const [items, setItems] = useState<ProviderServiceListing[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const loadGenRef = useRef(0);
  const lookupGenRef = useRef(0);

  // Draft / Edit form state
  const [editing, setEditing] = useState<ProviderServiceListing | null>(null);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<'RESTAURANT' | 'HOTEL'>('RESTAURANT');
  const [region, setRegion] = useState('Da Nang');
  const [address, setAddress] = useState('');
  const [description, setDescription] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [phone, setPhone] = useState('');
  const [nightlyPrice, setNightlyPrice] = useState('');
  const [menuItems, setMenuItems] = useState<Array<{ name: string; priceVnd: string }>>([
    { name: '', priceVnd: '' },
  ]);
  const [photosText, setPhotosText] = useState('');

  // Goong candidate matching state per service
  const [matchTargetId, setMatchTargetId] = useState<string | null>(null);
  const [candidatesState, setCandidatesState] = useState<CandidatesResponse | null>(null);
  const [lookupError, setLookupError] = useState('');
  const [lookingUp, setLookingUp] = useState(false);

  const handleFailure = useCallback(
    (err: unknown) => {
      if (err instanceof ApiFailure && err.status === 401) {
        onExpired?.();
        return;
      }
      setError(err instanceof Error ? err.message : 'Unable to save service listing.');
    },
    [onExpired],
  );

  const loadListings = useCallback(async () => {
    const gen = ++loadGenRef.current;
    setLoading(true);
    setError('');
    try {
      const res = await api<{ items: ProviderServiceListing[]; page: number; total: number }>(
        `/providers/services?page=${page}&pageSize=${PAGE_SIZE}`,
      );
      if (gen !== loadGenRef.current) return;
      setItems(res.items);
      setTotal(res.total);
    } catch (err) {
      if (gen !== loadGenRef.current) return;
      if (err instanceof ApiFailure && err.status === 401) {
        onExpired?.();
        return;
      }
      setError(err instanceof Error ? err.message : 'Could not load service listings.');
    } finally {
      if (gen === loadGenRef.current) setLoading(false);
    }
  }, [page, onExpired]);

  useEffect(() => {
    void loadListings();
  }, [loadListings]);

  function resetForm() {
    setEditing(null);
    setName('');
    setKind('RESTAURANT');
    setRegion('Da Nang');
    setAddress('');
    setDescription('');
    setWebsiteUrl('');
    setPhone('');
    setNightlyPrice('');
    setMenuItems([{ name: '', priceVnd: '' }]);
    setPhotosText('');
  }

  function startEdit(item: ProviderServiceListing) {
    setEditing(item);
    setName(item.name);
    setKind(item.kind);
    setRegion(item.region);
    setAddress(item.address);
    setDescription(item.description);
    setWebsiteUrl(item.websiteUrl ?? '');
    setPhone(item.phone ?? '');
    setNightlyPrice(
      item.indicativeNightlyPriceVnd !== undefined ? String(item.indicativeNightlyPriceVnd) : '',
    );
    setMenuItems(
      item.menuItems && item.menuItems.length > 0
        ? item.menuItems.map((m) => ({ name: m.name, priceVnd: String(m.priceVnd) }))
        : [{ name: '', priceVnd: '' }],
    );
    setPhotosText((item.photoUrls ?? []).join('\n'));
    setError('');
    setStatus('');
  }

  async function saveDraft(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError('');
    setStatus('');

    const photoUrls = photosText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    const parsedMenu: ListingMenuItem[] = [];
    if (kind === 'RESTAURANT') {
      for (const row of menuItems) {
        const itemName = row.name.trim();
        const priceRaw = row.priceVnd.trim();
        if (!itemName && !priceRaw) continue;
        if (!itemName || !/^\d+$/.test(priceRaw)) {
          setError('Each menu item needs a name and non-negative integer VND price.');
          return;
        }
        parsedMenu.push({ name: itemName, priceVnd: Number(priceRaw) });
      }
    }

    let parsedNightly: number | null = null;
    if (kind === 'HOTEL' && nightlyPrice.trim() !== '') {
      if (!/^\d+$/.test(nightlyPrice.trim())) {
        setError('Hotel nightly rate must be a non-negative integer VND value.');
        return;
      }
      parsedNightly = Number(nightlyPrice.trim());
    }

    const payload = {
      name: name.trim(),
      kind,
      region: region.trim(),
      address: address.trim(),
      description: description.trim(),
      websiteUrl: websiteUrl.trim() || null,
      phone: phone.trim() || null,
      ...(kind === 'RESTAURANT'
        ? { menuItems: parsedMenu }
        : parsedNightly !== null
          ? { indicativeNightlyPriceVnd: parsedNightly }
          : {}),
      ...(photoUrls.length > 0 ? { photoUrls } : {}),
    };

    setBusy(true);
    try {
      if (editing) {
        await api<ProviderServiceListing>(`/providers/services/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ ...payload, expectedVersion: editing.version }),
        });
        setStatus('Listing saved as draft for review.');
      } else {
        await api<ProviderServiceListing>('/providers/services', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setStatus('Draft service listing created.');
      }
      resetForm();
      await loadListings();
    } catch (err) {
      if (err instanceof ApiFailure && err.status === 409) {
        await loadListings();
      }
      handleFailure(err);
    } finally {
      setBusy(false);
    }
  }

  async function submitListing(item: ProviderServiceListing) {
    if (busy) return;
    setBusy(true);
    setError('');
    setStatus('');
    try {
      await api<ProviderServiceListing>(`/providers/services/${item.id}/submission`, {
        method: 'POST',
        body: JSON.stringify({ expectedVersion: item.version }),
      });
      setStatus(`Submitted "${item.name}" for Admin review.`);
      await loadListings();
    } catch (err) {
      if (err instanceof ApiFailure && err.status === 409) await loadListings();
      handleFailure(err);
    } finally {
      setBusy(false);
    }
  }

  async function archiveListing(item: ProviderServiceListing) {
    if (busy) return;
    if (
      !window.confirm(
        `Archive "${item.name}"? Archived listings cannot be edited or republished.`,
      )
    ) {
      return;
    }
    setBusy(true);
    setError('');
    setStatus('');
    try {
      await api<ProviderServiceListing>(`/providers/services/${item.id}/archive`, {
        method: 'POST',
        body: JSON.stringify({ expectedVersion: item.version }),
      });
      if (editing?.id === item.id) resetForm();
      setStatus(`Archived "${item.name}".`);
      await loadListings();
    } catch (err) {
      if (err instanceof ApiFailure && err.status === 409) await loadListings();
      handleFailure(err);
    } finally {
      setBusy(false);
    }
  }

  async function lookupGoongCandidates(item: ProviderServiceListing) {
    const gen = ++lookupGenRef.current;
    setMatchTargetId(item.id);
    setLookingUp(true);
    setLookupError('');
    setCandidatesState(null);
    try {
      const res = await api<CandidatesResponse>(`/providers/services/${item.id}/place-candidates`);
      if (gen !== lookupGenRef.current) return;
      setCandidatesState(res);
    } catch (err) {
      if (gen !== lookupGenRef.current) return;
      if (err instanceof ApiFailure && err.status === 401) {
        onExpired?.();
        return;
      }
      setLookupError(
        err instanceof Error ? err.message : 'Goong place lookup failed. Please retry.',
      );
    } finally {
      if (gen === lookupGenRef.current) setLookingUp(false);
    }
  }

  async function confirmMatch(
    item: ProviderServiceListing,
    choice: 'LINK_GOONG' | 'NEW_PLACE',
    goongPlaceId?: string,
  ) {
    if (busy) return;
    setBusy(true);
    setError('');
    setStatus('');
    try {
      await api(`/providers/services/${item.id}/place-match`, {
        method: 'PATCH',
        body: JSON.stringify({
          expectedVersion: item.version,
          choice,
          ...(choice === 'LINK_GOONG' && goongPlaceId ? { goongPlaceId } : {}),
        }),
      });
      setMatchTargetId(null);
      setCandidatesState(null);
      setStatus(
        choice === 'LINK_GOONG'
          ? `Linked "${item.name}" to Goong place ${goongPlaceId}.`
          : `Marked "${item.name}" as a separate new listing.`,
      );
      await loadListings();
    } catch (err) {
      if (err instanceof ApiFailure && err.status === 409) await loadListings();
      handleFailure(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="provider-services" aria-label="Provider service listings">
      <div className="provider-services-head">
        <div>
          <h2>Service Listings ({total})</h2>
          <p>
            Manage your restaurant menus, hotel indicative VND nightly rates, optional photos, and
            Goong place links. Edits to approved listings return to draft for re-approval.
          </p>
        </div>
      </div>

      {error && (
        <p className="provider-alert provider-alert--error" role="alert">
          {error}
        </p>
      )}
      {status && (
        <p className="provider-alert provider-alert--status" role="status">
          {status}
        </p>
      )}

      <form className="provider-form" onSubmit={(e) => void saveDraft(e)}>
        <h3>{editing ? `Edit listing: ${editing.name}` : 'Create service listing draft'}</h3>
        <div className="provider-grid-2">
          <label>
            Listing name
            <input value={name} onChange={(e) => setName(e.target.value)} required disabled={busy} />
          </label>
          <label>
            Category
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as 'RESTAURANT' | 'HOTEL')}
              disabled={busy}
            >
              <option value="RESTAURANT">Restaurant</option>
              <option value="HOTEL">Hotel</option>
            </select>
          </label>
          <label>
            Region
            <input
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              required
              disabled={busy}
            />
          </label>
          <label>
            Service address
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              required
              disabled={busy}
            />
          </label>
          <label>
            Website (optional HTTPS/HTTP)
            <input
              value={websiteUrl}
              onChange={(e) => setWebsiteUrl(e.target.value)}
              placeholder="https://example.com"
              disabled={busy}
            />
          </label>
          <label>
            Phone (optional)
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+842363888999"
              disabled={busy}
            />
          </label>
        </div>

        <label>
          Description
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
            disabled={busy}
          />
        </label>

        {kind === 'RESTAURANT' ? (
          <fieldset className="provider-menu-box" disabled={busy}>
            <legend>Restaurant menu items (VND — at least one required to submit)</legend>
            {menuItems.map((row, idx) => (
              <div key={idx} className="provider-menu-row">
                <input
                  aria-label={`Menu item ${idx + 1} name`}
                  placeholder="Dish name"
                  value={row.name}
                  onChange={(e) =>
                    setMenuItems((prev) =>
                      prev.map((m, i) => (i === idx ? { ...m, name: e.target.value } : m)),
                    )
                  }
                />
                <input
                  aria-label={`Menu item ${idx + 1} price VND`}
                  placeholder="Price VND"
                  inputMode="numeric"
                  value={row.priceVnd}
                  onChange={(e) =>
                    setMenuItems((prev) =>
                      prev.map((m, i) => (i === idx ? { ...m, priceVnd: e.target.value } : m)),
                    )
                  }
                />
                {menuItems.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setMenuItems((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
            <button
              type="button"
              onClick={() => setMenuItems((prev) => [...prev, { name: '', priceVnd: '' }])}
            >
              + Add menu item
            </button>
          </fieldset>
        ) : (
          <label>
            Indicative nightly price (VND per night — indicative rate)
            <input
              type="text"
              inputMode="numeric"
              placeholder="e.g. 950000"
              value={nightlyPrice}
              onChange={(e) => setNightlyPrice(e.target.value)}
              disabled={busy}
            />
          </label>
        )}

        <label>
          Optional HTTPS photo links (one per line)
          <textarea
            rows={2}
            value={photosText}
            onChange={(e) => setPhotosText(e.target.value)}
            placeholder="https://cdn.example.com/photo.jpg"
            disabled={busy}
          />
        </label>

        <div className="provider-actions">
          <button type="submit" className="planner-primary" disabled={busy}>
            {busy ? 'Saving…' : editing ? 'Save changes as draft' : 'Save listing draft'}
          </button>
          {editing && (
            <button type="button" onClick={resetForm} disabled={busy}>
              Cancel edit
            </button>
          )}
        </div>
      </form>

      {loading ? (
        <p role="status">Loading your service listings…</p>
      ) : items.length === 0 ? (
        <p className="provider-muted">No service listings yet.</p>
      ) : (
        <ul className="provider-list">
          {items.map((item) => (
            <li key={item.id} className="provider-card">
              <div className="provider-card-top">
                <div>
                  <strong>{item.name}</strong> · <span>{item.kind}</span>
                </div>
                <span className="planner-chip">
                  {item.status} · {item.visibility} · v{item.version}
                </span>
              </div>
              <p className="provider-muted">
                {item.region} · {item.address}
                {item.goongMatchChoice === 'LINK_GOONG' && item.linkedGoongPlaceId
                  ? ` · Linked Goong: ${item.linkedGoongPlaceId}`
                  : item.goongMatchChoice === 'NEW_PLACE'
                    ? ' · Independent new listing'
                    : item.goongMatchChoice === 'UNDECIDED'
                      ? ' · Goong place match pending confirmation'
                      : ''}
              </p>
              <p>{item.description}</p>
              {item.kind === 'RESTAURANT' && item.menuItems && item.menuItems.length > 0 && (
                <p>
                  <strong>Menu:</strong>{' '}
                  {item.menuItems.map((m) => `${m.name} (${formatVnd(m.priceVnd)})`).join(', ')}
                </p>
              )}
              {item.kind === 'HOTEL' && item.indicativeNightlyPriceVnd !== undefined && (
                <p>
                  <strong>Indicative rate:</strong> {formatVnd(item.indicativeNightlyPriceVnd)} per
                  night
                </p>
              )}
              {item.lastDecisionReason && (
                <p className="provider-reason">
                  <strong>Decision reason:</strong> {item.lastDecisionReason}
                </p>
              )}
              {item.photoUrls && item.photoUrls.length > 0 && (
                <div className="provider-photos">
                  {item.photoUrls
                    .filter((u) => u.startsWith('https://'))
                    .map((url) => (
                      <img key={url} src={url} alt={item.name} />
                    ))}
                </div>
              )}

              {item.status !== 'ARCHIVED' && (
                <div className="provider-actions">
                  <button type="button" onClick={() => startEdit(item)} disabled={busy}>
                    Edit
                  </button>
                  {item.status === 'DRAFT' && (
                    <button
                      type="button"
                      className="planner-primary"
                      onClick={() => void submitListing(item)}
                      disabled={busy}
                    >
                      Submit for review
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void lookupGoongCandidates(item)}
                    disabled={busy || lookingUp}
                  >
                    Check matching Goong places
                  </button>
                  <button
                    type="button"
                    aria-label={`Archive ${item.name}`}
                    onClick={() => void archiveListing(item)}
                    disabled={busy}
                  >
                    Archive
                  </button>
                </div>
              )}

              {matchTargetId === item.id && (
                <div className="provider-match-box" role="region" aria-label="Goong place match">
                  {lookingUp && <p role="status">Looking up matching Goong places…</p>}
                  {lookupError && (
                    <div role="alert">
                      <p>{lookupError}</p>
                      <button
                        type="button"
                        onClick={() => void lookupGoongCandidates(item)}
                        disabled={lookingUp}
                      >
                        Retry lookup
                      </button>
                    </div>
                  )}
                  {candidatesState && (
                    <>
                      <p>
                        <strong>Place match check</strong> ({candidatesState.currentChoice})
                      </p>
                      {candidatesState.candidates.length === 0 ? (
                        <p>No matching Goong places found for this address.</p>
                      ) : (
                        <ul>
                          {candidatesState.candidates.map((cand) => (
                            <li key={cand.placeId}>
                              <span>
                                <strong>{cand.name}</strong> — {cand.address}
                                {cand.lat !== null && cand.lng !== null
                                  ? ` (${cand.lat.toFixed(4)}, ${cand.lng.toFixed(4)})`
                                  : ''}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  void confirmMatch(item, 'LINK_GOONG', cand.placeId)
                                }
                                disabled={busy}
                              >
                                Confirm same place
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                      <button
                        type="button"
                        onClick={() => void confirmMatch(item, 'NEW_PLACE')}
                        disabled={busy}
                      >
                        None of these (save as new place)
                      </button>
                    </>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {total > PAGE_SIZE && (
        <div className="provider-actions" aria-label="Service listings pagination">
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={busy || page <= 1}
          >
            Previous listings
          </button>
          <span>
            Page {page} of {Math.ceil(total / PAGE_SIZE)}
          </span>
          <button
            type="button"
            onClick={() => setPage((p) => Math.min(Math.ceil(total / PAGE_SIZE), p + 1))}
            disabled={busy || page >= Math.ceil(total / PAGE_SIZE)}
          >
            Next listings
          </button>
        </div>
      )}
    </section>
  );
}
