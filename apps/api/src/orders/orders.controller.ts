import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpException,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request, Response } from 'express';
import { join } from 'node:path';
import type { SessionUser } from '../auth/auth.service';
import {
  AdminGuard,
  AuthGuard,
  CurrentUser,
  OptionalAuthGuard,
} from '../auth/guards';
import { config } from '../config';
import { MAX_PICTURES, OrdersService } from './orders.service';

/** Small in-memory limiter so nobody can fill the disk with uploads. */
const WINDOW_MS = 60 * 60 * 1000;
const MAX_PER_WINDOW = 10;
const hits = new Map<string, number[]>();

function rateLimit(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) {
    throw new HttpException(
      { code: 'RATE_LIMITED', message: 'Too many orders, try again later' },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
}

@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get(':id/invoice')
  async invoice(@Param('id') id: string, @Res() res: Response) {
    const { filename, pdf } = await this.orders.invoice(id);
    res
      .set({
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="${filename}"`,
        'Cache-Control': 'private, no-store',
      })
      .send(pdf);
  }

  @Post()
  @UseGuards(OptionalAuthGuard)
  @UseInterceptors(
    FilesInterceptor('photo', MAX_PICTURES, {
      dest: join(config.uploadDir, 'tmp'),
      limits: { fileSize: config.maxPhotoBytes, files: MAX_PICTURES },
    }),
  )
  create(
    @UploadedFiles() files: Express.Multer.File[] | undefined,
    @Body('data') data: string,
    @CurrentUser() user: SessionUser | null,
    @Req() req: Request,
  ) {
    rateLimit(req.ip ?? 'unknown');
    return this.orders.create(files, data, user);
  }

  @Get('mine')
  @UseGuards(AuthGuard)
  mine(@CurrentUser() user: SessionUser) {
    return this.orders.listForUser(user.id);
  }

  /** Public by design: the id is an unguessable cuid from the customer's own order. */
  @Get(':id/payment')
  payment(@Param('id') id: string) {
    return this.orders.paymentState(id);
  }

  @Post(':id/checkout')
  checkout(@Param('id') id: string) {
    return this.orders.checkoutFor(id);
  }
}

@Controller('stripe')
export class StripeController {
  constructor(private readonly orders: OrdersService) {}

  @Post('webhook')
  @HttpCode(200)
  webhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature: string | undefined,
  ) {
    return this.orders.stripeWebhook(req.rawBody, signature);
  }
}

@Controller('admin/orders')
@UseGuards(AdminGuard)
export class AdminOrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get()
  list(@Query() query: { status?: string; q?: string; page?: string }) {
    return this.orders.adminList(query);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.orders.adminGet(id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() body: unknown) {
    return this.orders.adminUpdate(id, body);
  }
}
