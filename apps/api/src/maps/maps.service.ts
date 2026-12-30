import { curatedDetail, curatedSearch } from './curated.js';
import { HttpException, Injectable, Logger } from '@nestjs/common';
import { setTimeout as delay } from 'node:timers/promises';

const keywords: Record<string, string> = {
  restaurants: 'nhà hàng',
  cafes: 'cà phê',
  'local-food': 'đặc sản',
  hotels: 'khách sạn',
  attractions: 'điểm tham quan',
};
function failure(status: number, code: string, message: string): never {
  throw new HttpException({ code, message }, status);
}
function object(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
function text(value: unknown) {
  return typeof value === 'string' ? value.trim().slice(0, 2000) : '';
}
function validId(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= 1024 &&
    /^[\x21-\x7e]+$/.test(value)
  );
}
function category(value: unknown) {
  return Array.isArray(value) && typeof value[0] === 'string' ? text(value[0]) : 'place';
}

type Point = { lat: number; lng: number };

// Goong uses encoded latitude/longitude deltas at 1e-5 degree precision.
// MapLibre consumes GeoJSON positions in the opposite order.
function decodeRoad(points: unknown) {
  if (typeof points !== 'string' || points.length > 500_000) return null;
  let index = 0,
    lat = 0,
    lng = 0;
  const coordinates: [number, number][] = [];
  const delta = () => {
    let value = 0;
    for (let shift = 0; shift <= 25 && index < points.length; shift += 5) {
      const chunk = points.charCodeAt(index++) - 63;
      if (chunk < 0 || chunk > 63) return NaN;
      value |= (chunk & 31) << shift;
      if (chunk < 32) return value & 1 ? ~(value >> 1) : value >> 1;
    }
    return NaN;
  };
  while (index < points.length) {
    lat += delta();
    lng += delta();
    if (!(Math.abs(lat) <= 9_000_000 && Math.abs(lng) <= 18_000_000)) return null;
    coordinates.push([lng / 1e5, lat / 1e5]);
  }
  return coordinates.length >= 2 ? coordinates : null;
}

@Injectable()
export class MapsService {
  private readonly logger = new Logger(MapsService.name);
  private warnedMissingKey = false;
  private nextRequestAt = 0;
  private pending = 0;

  async search(input: Record<string, unknown>, liveOnly = false) {
    const invalid = () =>
      failure(
        400,
        'INVALID_MAP_QUERY',
        'Use a search of 2–120 characters or a supported category and valid map coordinates.',
      );
    if (Object.keys(input).some((key) => !['q', 'lat', 'lng', 'category'].includes(key))) invalid();
    if (input.q !== undefined && typeof input.q !== 'string') invalid();
    const q = typeof input.q === 'string' ? input.q.trim() : '';
    const selected = input.category ?? 'all';
    if (typeof selected !== 'string' || (selected !== 'all' && !Object.hasOwn(keywords, selected)))
      invalid();
    if (
      q.length > 120 ||
      [...q].some((character) => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127) ||
      (selected === 'all' && q.length < 2)
    )
      invalid();
    for (const [key, bound] of [
      ['lat', 90],
      ['lng', 180],
    ] as const) {
      if (
        typeof input[key] !== 'string' ||
        !String(input[key]).trim() ||
        !Number.isFinite(Number(input[key])) ||
        Math.abs(Number(input[key])) > bound
      )
        invalid();
    }
    if (liveOnly) return this.liveSearch(q, String(selected), input);
    const merge = (items: Parameters<typeof curatedSearch>[4]) =>
      curatedSearch(q, String(selected), Number(input.lat), Number(input.lng), items);
    const local = merge([]);
    if (local.items.length === 5) return local;
    try {
      const live = await this.liveSearch(q, String(selected), input);
      return merge(live.items);
    } catch (error) {
      if (local.items.length && error instanceof HttpException) return local;
      throw error;
    }
  }

  private async liveSearch(q: string, selected: string, input: Record<string, unknown>) {
    const location = `${Number(input.lat)},${Number(input.lng)}`;
    const result = await this.request('autocomplete', {
      input: [selected === 'all' ? '' : keywords[String(selected)], q].filter(Boolean).join(' '),
      location,
      origin: location,
      radius: selected === 'all' ? '2000' : '10',
      limit: '5',
    });
    if (result.status === 'ZERO_RESULTS') return { items: [], source: 'Goong' };
    if (!Array.isArray(result.predictions)) this.badResponse();
    const seen = new Set<string>();
    const items = (result.predictions as unknown[]).slice(0, 5).flatMap((value) => {
      const row = object(value),
        formatting = object(row.structured_formatting);
      const name = text(formatting.main_text) || text(row.description);
      if (!validId(row.place_id) || !name || seen.has(row.place_id)) return [];
      seen.add(row.place_id);
      return [
        {
          id: row.place_id,
          name,
          address: text(formatting.secondary_text) || text(row.description),
          category: category(row.types),
        },
      ];
    });
    return { items, source: 'Goong' };
  }

  async detail(id: string, liveOnly = false) {
    if (!validId(id)) failure(400, 'INVALID_PLACE_ID', 'Use a valid Goong place identifier.');
    const curated = !liveOnly && curatedDetail(id);
    if (curated) return curated;
    if (id.startsWith('vivu:'))
      failure(404, 'PLACE_NOT_FOUND', 'This place is no longer available.');
    const data = await this.request('detail', { place_id: id });
    if (data.status === 'ZERO_RESULTS')
      failure(404, 'PLACE_NOT_FOUND', 'This place is no longer available.');
    const row = object(data.result),
      location = object(object(row.geometry).location);
    const lat = location.lat,
      lng = location.lng,
      name = text(row.name);
    if (
      row.place_id !== id ||
      !name ||
      typeof lat !== 'number' ||
      typeof lng !== 'number' ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      Math.abs(lat) > 90 ||
      Math.abs(lng) > 180
    )
      this.badResponse();
    return {
      id,
      name,
      address: text(row.formatted_address),
      category: category(row.types),
      lat,
      lng,
      source: 'Goong',
    };
  }

  async directions(origin: Point, destination: Point, vehicle: 'car' | 'bike') {
    if (origin.lat === destination.lat && origin.lng === destination.lng)
      return { distanceMeters: 0, coordinates: [] };
    const data = await this.request('direction', {
      origin: `${origin.lat},${origin.lng}`,
      destination: `${destination.lat},${destination.lng}`,
      vehicle,
    });
    const route = object(Array.isArray(data.routes) ? data.routes[0] : null);
    const leg = Array.isArray(route.legs) && route.legs.length === 1 ? object(route.legs[0]) : {};
    const distanceMeters = object(leg.distance).value;
    const coordinates = decodeRoad(object(route.overview_polyline).points);
    if (
      data.status === 'ZERO_RESULTS' ||
      typeof distanceMeters !== 'number' ||
      !Number.isSafeInteger(distanceMeters) ||
      distanceMeters < 0 ||
      !coordinates
    )
      return failure(502, 'GOONG_UNAVAILABLE', 'Road directions are unavailable.');
    return { distanceMeters, coordinates };
  }

  private badResponse(): never {
    return failure(502, 'GOONG_UNAVAILABLE', 'Place search is unavailable. Please try again.');
  }

  private async request(
    endpoint: 'autocomplete' | 'detail' | 'direction',
    params: Record<string, string>,
  ) {
    const key = process.env.GOONG_API_KEY?.trim();
    if (!key) {
      if (!this.warnedMissingKey) {
        this.logger.warn('GOONG_API_KEY is not configured.');
        this.warnedMissingKey = true;
      }
      failure(
        503,
        'GOONG_NOT_CONFIGURED',
        'Place search is temporarily unavailable. Please try again later.',
      );
    }
    this.warnedMissingKey = false;
    // Bound the queue and pace paid upstream calls across all clients in this API process.
    if (this.pending >= 16)
      failure(429, 'GOONG_BUSY', 'Place search is busy. Please try again shortly.');
    const wait = Math.max(0, this.nextRequestAt - Date.now());
    this.nextRequestAt = Date.now() + wait + 275;
    this.pending++;
    try {
      if (wait) await delay(wait);
      const path = endpoint === 'direction' ? 'direction' : `place/${endpoint}`;
      const url = new URL(`https://rsapi.goong.io/v2/${path}`);
      for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value);
      url.searchParams.set('api_key', key);
      const response = await fetch(url, { signal: AbortSignal.timeout(8000), redirect: 'error' });
      if (response.status === 429)
        failure(429, 'GOONG_RATE_LIMIT', 'Goong search limit reached. Please try again later.');
      if (!response.ok) this.badResponse();
      const data = object(await response.json());
      if (data.status === 'OVER_QUERY_LIMIT')
        failure(429, 'GOONG_RATE_LIMIT', 'Goong search limit reached. Please try again later.');
      // Directions V2 also returns successful results without a top-level status.
      if (endpoint === 'direction' && data.status === undefined) return data;
      if (data.status !== 'OK' && data.status !== 'ZERO_RESULTS') this.badResponse();
      return data;
    } catch (error) {
      if (error instanceof HttpException) throw error;
      return this.badResponse();
    } finally {
      this.pending--;
    }
  }
}
