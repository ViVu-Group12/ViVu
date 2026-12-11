import { Injectable, NotFoundException } from '@nestjs/common';

export const DEFAULT_DISCOVERY_RECORD_IDS = [
  'dragon-bridge',
  'hoi-an',
  'ha-long',
  'ba-na',
  'my-khe',
  'marble-mountains',
] as const;

@Injectable()
export class DiscoveryRecordCatalog {
  private readonly records = new Map<string, boolean>(
    DEFAULT_DISCOVERY_RECORD_IDS.map((id) => [id, true]),
  );

  isAvailable(recordId: string): boolean {
    if (typeof recordId !== 'string') return false;
    const normalized = recordId.trim();
    if (!normalized || normalized !== recordId || normalized.length > 1024) return false;
    return this.records.get(normalized) === true;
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
}
