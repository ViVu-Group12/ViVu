import { api, ApiFailure } from '../api';
import { listPlaceReviews } from '../reviews/api';
import type { PublicReviewPage } from '../sprint3/types';
import danang from '../assets/planner/danang.png';
import halong from '../assets/planner/halong.png';
import hoian from '../assets/planner/hoian.png';

export type CatalogKind = 'DESTINATION' | 'FOOD' | 'RESTAURANT' | 'HOTEL';

export type CatalogEvidence = {
  sourceId: string;
  url: string;
  observedAt: string | null;
};

export type CatalogRecord = {
  id: string;
  kind: CatalogKind;
  name: string;
  region: string;
  address: string;
  lat: number;
  lng: number;
  indicativePrice: string | null;
  rating: number | null;
  updatedAt: string | null;
  fetchedAt?: string | null;
  websiteUrl: string | null;
  phone: string | null;
  evidence: CatalogEvidence[];
  photoUrls?: string[];
  menuItems?: { name: string; priceVnd: number }[];
};

export type CatalogContacts = {
  recordId: string;
  website: string | null;
  phone: string | null;
  evidence: CatalogEvidence[];
};

const KIND_LABELS: Record<CatalogKind, string> = {
  DESTINATION: 'Destination',
  FOOD: 'Local food',
  RESTAURANT: 'Restaurant',
  HOTEL: 'Hotel',
};

const FALLBACK_PHOTOS = [danang, halong, hoian];

export function catalogKindLabel(kind: CatalogKind): string {
  return KIND_LABELS[kind] ?? 'Destination';
}

export function safeWebsiteUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? value : null;
  } catch {
    return null;
  }
}

export function safePhoneHref(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!/^\+?[\d\s().-]{5,30}$/.test(trimmed)) return null;
  return `tel:${trimmed.replace(/[\s().-]+/g, '')}`;
}

export function catalogPhoto(
  place: Pick<CatalogRecord, 'region' | 'photoUrls'>,
  index = 0,
): string {
  const custom = place.photoUrls?.find((url) => safeWebsiteUrl(url)?.startsWith('https://'));
  if (custom) return custom;
  const normalized = place.region
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (normalized.includes('da nang') || normalized.includes('danang')) return danang;
  if (normalized.includes('hoi an')) return hoian;
  if (normalized.includes('ha long') || normalized.includes('halong')) return halong;
  return FALLBACK_PHOTOS[index % FALLBACK_PHOTOS.length];
}

export function catalogPriceLabel(indicativePrice: string | null): string {
  if (indicativePrice === null || !/^\d+$/.test(indicativePrice)) return 'Price unavailable';
  return `${new Intl.NumberFormat('en-VN').format(Number(indicativePrice))} VND`;
}

export function catalogDateLabel(value: string | null | undefined): string {
  if (!value) return 'Unknown';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return 'Unknown';
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh' }).format(parsed);
}

export function formatCatalogRating(
  averageRating: number | null | undefined,
  count?: number,
): string | null {
  if (typeof averageRating !== 'number' || Number.isNaN(averageRating)) return null;
  const score = Number.isInteger(averageRating)
    ? averageRating.toFixed(1)
    : averageRating.toFixed(1);
  if (typeof count === 'number' && count > 0) {
    return `${score} (${count} ${count === 1 ? 'review' : 'reviews'})`;
  }
  return score;
}

async function callCatalogApi<T>(
  path: string,
  signal?: AbortSignal,
  onExpired?: () => void,
): Promise<T> {
  try {
    return await api<T>(path, { signal });
  } catch (error) {
    if (error instanceof ApiFailure && error.status === 401) onExpired?.();
    throw error;
  }
}

export async function fetchCatalogRecords(
  options: { q?: string; region?: string; page?: number; pageSize?: number },
  signal?: AbortSignal,
  onExpired?: () => void,
): Promise<{ items: CatalogRecord[]; total: number; page: number; pageSize: number }> {
  const params = new URLSearchParams();
  if (options.q) params.set('q', options.q);
  if (options.region) params.set('region', options.region);
  if (options.page) params.set('page', String(options.page));
  if (options.pageSize) params.set('pageSize', String(options.pageSize));
  const query = params.toString();
  const data = await callCatalogApi<{
    items?: CatalogRecord[];
    total?: number;
    page?: number;
    pageSize?: number;
  }>(`/v1/discovery/records${query ? `?${query}` : ''}`, signal, onExpired);
  const items = Array.isArray(data.items)
    ? data.items.filter(
        (item): item is CatalogRecord =>
          Boolean(item) && typeof item.id === 'string' && typeof item.name === 'string',
      )
    : [];
  return {
    items,
    total: typeof data.total === 'number' ? data.total : items.length,
    page: typeof data.page === 'number' ? data.page : (options.page ?? 1),
    pageSize: typeof data.pageSize === 'number' ? data.pageSize : (options.pageSize ?? 12),
  };
}

export async function fetchCatalogRegions(
  signal?: AbortSignal,
  onExpired?: () => void,
): Promise<string[]> {
  const data = await callCatalogApi<{ items?: string[] }>(
    '/v1/discovery/regions',
    signal,
    onExpired,
  );
  return Array.isArray(data.items) ? data.items.filter((item) => typeof item === 'string') : [];
}

export async function fetchCatalogDetail(
  recordId: string,
  signal?: AbortSignal,
  onExpired?: () => void,
): Promise<CatalogRecord> {
  return callCatalogApi<CatalogRecord>(
    `/v1/discovery/${encodeURIComponent(recordId)}`,
    signal,
    onExpired,
  );
}

export async function fetchCatalogContacts(
  recordId: string,
  signal?: AbortSignal,
  onExpired?: () => void,
): Promise<CatalogContacts> {
  return callCatalogApi<CatalogContacts>(
    `/v1/discovery/${encodeURIComponent(recordId)}/contacts`,
    signal,
    onExpired,
  );
}

export async function fetchReviewSummariesMap(
  records: Pick<CatalogRecord, 'id'>[],
  signal?: AbortSignal,
): Promise<Record<string, PublicReviewPage>> {
  const entries = await Promise.allSettled(
    records.map(async (record) => [record.id, await listPlaceReviews(record.id, signal)] as const),
  );
  const result: Record<string, PublicReviewPage> = {};
  for (const entry of entries) {
    if (entry.status === 'fulfilled') {
      const [id, page] = entry.value;
      result[id] = page;
    }
  }
  return result;
}
