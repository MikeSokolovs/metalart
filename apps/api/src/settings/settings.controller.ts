import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Put,
  UseGuards,
} from '@nestjs/common';
import { AdminGuard } from '../auth/guards';
import { config } from '../config';
import { SettingsService, pickupSchema, pricingSchema, sellerSchema } from './settings.service';

@Controller()
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  /** Everything the storefront needs to render prices and the Google button. */
  @Get('config')
  async publicConfig() {
    const { name, regNo, address, vatNo } = await this.settings.getSeller();
    return {
      // Shown on the site as the seller's legal details; the bank account is not public.
      seller: { name, regNo, address, vatNo },
      googleClientId: config.googleClientId,
      devLogin: config.devLogin,
      pricing: await this.settings.getPricing(),
      pickupAddress: await this.settings.getPickupAddress(),
      minPhotoBytes: config.minPhotoBytes,
      maxPhotoBytes: config.maxPhotoBytes,
      recommendedShortSide: config.recommendedShortSide,
      recommendedLongSide: config.recommendedLongSide,
    };
  }

  @Put('admin/settings/pricing')
  @UseGuards(AdminGuard)
  updatePricing(@Body() body: unknown) {
    const parsed = pricingSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException('Invalid pricing');
    return this.settings.setPricing(parsed.data);
  }

  @Put('admin/settings/pickup')
  @UseGuards(AdminGuard)
  updatePickup(@Body() body: unknown) {
    const parsed = pickupSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException('Invalid pickup address');
    return this.settings.setPickupAddress(parsed.data.address);
  }

  @Get('admin/settings/seller')
  @UseGuards(AdminGuard)
  seller() {
    return this.settings.getSeller();
  }

  @Put('admin/settings/seller')
  @UseGuards(AdminGuard)
  updateSeller(@Body() body: unknown) {
    const parsed = sellerSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException('Invalid seller details');
    return this.settings.setSeller(parsed.data);
  }
}
