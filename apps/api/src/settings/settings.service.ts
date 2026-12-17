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

const line = z.string().trim().max(200);

/** Who sells: printed on invoices. */
export const sellerSchema = z.object({
  name: line.min(1),
  regNo: line.default(''),
  address: line.default(''),
  /** Empty when the seller is not registered for VAT. */
  vatNo: line.default(''),
  iban: line.default(''),
});

export type Seller = z.infer<typeof sellerSchema>;

export const DEFAULT_SELLER: Seller = {
  name: 'Andrejs Volkovs',
  regNo: '',
  address: '',
  vatNo: '',
  iban: '',
};

/** Where and when orders are collected, in the admin's own words. Empty until filled in. */
export const pickupSchema = z.object({ address: z.string().trim().max(300) });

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

  async getSeller(): Promise<Seller> {
    const row = await this.prisma.setting.findUnique({ where: { key: 'seller' } });
    const parsed = sellerSchema.safeParse(row?.value);
    return parsed.success ? parsed.data : DEFAULT_SELLER;
  }

  async setSeller(seller: Seller) {
    await this.prisma.setting.upsert({
      where: { key: 'seller' },
      update: { value: seller },
      create: { key: 'seller', value: seller },
    });
    return seller;
  }

  /** Admins who ticked "letters about orders". Being listed here grants no access. */
  async getOrderNotify(): Promise<string[]> {
    const row = await this.prisma.setting.findUnique({ where: { key: 'orderNotify' } });
    const parsed = z.array(z.string()).safeParse(row?.value);
    return parsed.success ? parsed.data : [];
  }

  async setOrderNotify(email: string, on: boolean) {
    const rest = (await this.getOrderNotify()).filter((e) => e !== email);
    const value = on ? [...rest, email] : rest;
    await this.prisma.setting.upsert({
      where: { key: 'orderNotify' },
      update: { value },
      create: { key: 'orderNotify', value },
    });
  }

  async getPickupAddress(): Promise<string> {
    const row = await this.prisma.setting.findUnique({ where: { key: 'pickup' } });
    const parsed = pickupSchema.safeParse(row?.value);
    return parsed.success ? parsed.data.address : '';
  }

  async setPickupAddress(address: string) {
    await this.prisma.setting.upsert({
      where: { key: 'pickup' },
      update: { value: { address } },
      create: { key: 'pickup', value: { address } },
    });
    return { address };
  }

  shippingFor(pricing: Pricing, country: string) {
    return isLockerCountry(country)
      ? pricing.shipping[country]
      : pricing.shipping.OTHER;
  }
}
