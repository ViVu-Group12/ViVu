import danang from '../assets/planner/danang.png';
import hoian from '../assets/planner/hoian.png';
import halong from '../assets/planner/halong.png';
import bana from '../assets/traveler/21c80.png';
import coast from '../assets/itinerary/HeaderTopBar.png';
import type { CatalogPlace } from '../explore/ExploreDiscoveryPanel';

export type CatalogContacts = {
  recordId: string;
  website: string | null;
  phone: string | null;
  evidence: { sourceId: string; url: string; observedAt: string | null }[];
};

const KIND_LABELS: Record<CatalogPlace['kind'], string> = {
  DESTINATION: 'Destination',
  FOOD: 'Local food',
  RESTAURANT: 'Restaurant',
  HOTEL: 'Hotel',
};

export function catalogKindLabel(kind: CatalogPlace['kind']): string {
  return KIND_LABELS[kind] ?? kind;
}

export function catalogRatingLabel(rating: number | null | undefined): string {
  return typeof rating === 'number' && Number.isFinite(rating) ? rating.toFixed(1) : 'Unrated';
}

export function catalogPriceLabel(indicativePrice: string | null | undefined): string {
  if (typeof indicativePrice !== 'string') return 'Price unknown';
  const trimmed = indicativePrice.trim();
  if (!/^\d+$/.test(trimmed)) return 'Price unknown';
  return `${new Intl.NumberFormat('vi-VN').format(BigInt(trimmed))} VND`;
}

export function catalogSourceDate(value: string | null | undefined): string {
  if (!value) return 'Unknown';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Unknown';
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh' }).format(date);
}

export function safeWebsiteHref(url: string | null | undefined): string | null {
  if (typeof url !== 'string') return null;
  const trimmed = url.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : null;
}

export function safePhoneHref(phone: string | null | undefined): string | null {
  if (typeof phone !== 'string') return null;
  const trimmed = phone.trim();
  return /^\+?[0-9]{7,15}$/.test(trimmed) ? trimmed : null;
}

export function catalogPlacePhoto(
  place: Pick<CatalogPlace, 'name' | 'region' | 'photoUrls'>,
  index = 0,
): string {
  const verifiedPhoto = place.photoUrls?.find(
    (url) => typeof url === 'string' && /^https:\/\//i.test(url.trim()),
  );
  if (verifiedPhoto) return verifiedPhoto;
  const text = `${place.name} ${place.region}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (/ha long|halong/.test(text)) return halong;
  if (/hoi an|hoian/.test(text)) return hoian;
  if (/ba na|bana/.test(text)) return bana;
  if (/my khe|son tra|bai bac/.test(text)) return coast;
  if (/da nang|danang/.test(text)) return danang;
  return [danang, hoian, halong][index % 3];
}
