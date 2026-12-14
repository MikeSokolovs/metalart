import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { PrismaService } from '../prisma.service';

const cents = z.number().int().min(0).max(1_000_000);

export const pricingSchema = z.object({
  printCents: cents,
  /** Full price of the print with the battery LED backlight. */
  ledPrintCents: cents.default(7500),
  shipping: z.object({
    LV: cents,
    LT: cents,
    EE: cents,
    OTHER: cents,
  }),
});

export type Pricing = z.infer<typeof pricingSchema>;

export const DEFAULT_PRICING: Pricing = {
  printCents: 4500,
  ledPrintCents: 7500,
  shipping: { LV: 500, LT: 800, EE: 800, OTHER: 1000 },
};

export const LOCKER_COUNTRIES = ['LV', 'LT', 'EE'] as const;
export const isLockerCountry = (c: string): c is 'LV' | 'LT' | 'EE' =>
  (LOCKER_COUNTRIES as readonly string[]).includes(c);

@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async getPricing(): Promise<Pricing> {
    const row = await this.prisma.setting.findUnique({
      where: { key: 'pricing' },
    });
    const parsed = pricingSchema.safeParse(row?.value);
    return parsed.success ? parsed.data : DEFAULT_PRICING;
  }

  async setPricing(pricing: Pricing) {
    await this.prisma.setting.upsert({
      where: { key: 'pricing' },
      update: { value: pricing },
      create: { key: 'pricing', value: pricing },
    });
    return pricing;
  }

  shippingFor(pricing: Pricing, country: string) {
    return isLockerCountry(country)
      ? pricing.shipping[country]
      : pricing.shipping.OTHER;
  }
}
