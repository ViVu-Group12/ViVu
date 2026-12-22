import { Inject, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { Database } from '../database.js';
import { catalog as canonicalCatalog } from '../discovery/catalog.js';
import { isUuid } from '../discovery/discovery-validation.js';

export const PREVIEW_DISCOVERY_RECORD_IDS = [
  'dragon-bridge',
  'hoi-an',
  'ha-long',
  'ba-na',
  'my-khe',
  'marble-mountains',
] as const;

export const DEFAULT_DISCOVERY_RECORD_IDS: readonly string[] = Array.from(
  new Set([...canonicalCatalog.map((entry) => entry.id), ...PREVIEW_DISCOVERY_RECORD_IDS]),
);

@Injectable()
export class DiscoveryRecordCatalog {
  private readonly records = new Map<string, boolean>(
    DEFAULT_DISCOVERY_RECORD_IDS.map((id) => [id, true]),
  );

  constructor(@Optional() @Inject(Database) private readonly db?: Database) {}

  private normalize(recordId: string): string | null {
    if (typeof recordId !== 'string') return null;
    const normalized = recordId.trim();
    if (!normalized || normalized !== recordId || normalized.length > 1024) return null;
    return normalized;
  }

  isAvailable(recordId: string): boolean {
    const normalized = this.normalize(recordId);
    if (!normalized) return false;
    return this.records.get(normalized) === true;
  }

  async isAvailableAsync(recordId: string): Promise<boolean> {
    const normalized = this.normalize(recordId);
    if (!normalized) return false;
    if (this.records.has(normalized)) {
      return this.records.get(normalized) === true;
    }
    if (this.db && isUuid(normalized)) {
      const result = await this.db.pool.query<{ eligible: boolean }>(
        'select eligible from discovery_records where id = $1 limit 1',
        [normalized],
      );
      return result.rows[0]?.eligible === true;
    }
    return false;
  }

  setAvailability(recordId: string, available: boolean): void {
    this.records.set(recordId, available);
  }

  resetDefaults(): void {
    this.records.clear();
    for (const id of DEFAULT_DISCOVERY_RECORD_IDS) {
      this.records.set(id, true);
    }
  }

  assertAvailable(recordId: string): string {
    if (!this.isAvailable(recordId)) {
      throw new NotFoundException({
        code: 'DISCOVERY_RECORD_NOT_FOUND',
        message: 'Discovery record is not available.',
      });
    }
    return recordId;
  }

  async assertAvailableAsync(recordId: string): Promise<string> {
    if (!(await this.isAvailableAsync(recordId))) {
      throw new NotFoundException({
        code: 'DISCOVERY_RECORD_NOT_FOUND',
        message: 'Discovery record is not available.',
      });
    }
    return recordId;
  }
}
