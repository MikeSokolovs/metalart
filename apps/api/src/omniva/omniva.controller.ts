import { BadRequestException, Controller, Get, Query } from '@nestjs/common';
import { isLockerCountry } from '../settings/settings.service';

interface Locker {
  name: string;
  address: string;
  zip: string;
}

const SOURCE = 'https://www.omniva.ee/locations.json';
const TTL_MS = 12 * 60 * 60 * 1000;

/** Parcel-locker list from Omniva's public feed, cached in memory. */
@Controller('omniva')
export class OmnivaController {
  private cache: { at: number; byCountry: Record<string, Locker[]> } | null =
    null;

  @Get('lockers')
  async lockers(@Query('country') country: string) {
    if (!isLockerCountry(country)) {
      throw new BadRequestException('country must be LV, LT or EE');
    }
    try {
      const data = await this.load();
      return data[country] ?? [];
    } catch {
      // The storefront falls back to a free-text field.
      return [];
    }
  }

  private async load() {
    if (this.cache && Date.now() - this.cache.at < TTL_MS) {
      return this.cache.byCountry;
    }
    const res = await fetch(SOURCE, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`Omniva feed ${res.status}`);
    const rows = (await res.json()) as Record<string, string>[];
    const byCountry: Record<string, Locker[]> = {};
    for (const r of rows) {
      // TYPE "0" = parcel machine, "1" = post office
      if (String(r.TYPE) !== '0' || !r.NAME) continue;
      const address = [r.A5_NAME, r.A7_NAME].filter((p) => p && p !== 'NULL').join(' ');
      const city = [r.A3_NAME, r.A2_NAME, r.A1_NAME].find((p) => p && p !== 'NULL') ?? '';
      (byCountry[r.A0_NAME] ??= []).push({
        name: r.NAME,
        address: [address, city].filter(Boolean).join(', '),
        zip: r.ZIP ?? '',
      });
    }
    for (const list of Object.values(byCountry)) {
      list.sort((a, b) => a.name.localeCompare(b.name));
    }
    this.cache = { at: Date.now(), byCountry };
    return byCountry;
  }
}
