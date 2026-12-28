import {
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Query,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import sharp from 'sharp';
import { PrismaService } from '../prisma.service';
import { cropPixels, orderCode } from '../orders/order.util';
import { StorageService } from './storage.service';
import type { FileKind } from './storage.service';

const KINDS: FileKind[] = ['preview', 'original', 'print'];
const EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

@Controller('files')
export class FilesController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  @Get(':orderId/:kind')
  async file(
    @Param('orderId') orderId: string,
    @Param('kind') kind: string,
    @Query('exp') exp: string,
    @Query('sig') sig: string,
    @Res() res: Response,
  ) {
    if (!KINDS.includes(kind as FileKind)) throw new NotFoundException();
    const fileKind = kind as FileKind;
    if (!this.storage.verify(orderId, fileKind, Number(exp), sig ?? '')) {
      throw new ForbiddenException('Link expired');
    }
    // The id is the order's for its first picture and the item's for the others.
    const first = await this.prisma.order.findUnique({ where: { id: orderId } });
    const item = first
      ? null
      : await this.prisma.orderItem.findUnique({ where: { id: orderId }, include: { order: true } });
    if (!first && !item) throw new NotFoundException();
    const order = first ?? item!;
    const number = first ? first.number : item!.order.number;

    res.setHeader('Cache-Control', 'private, max-age=600');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const code = orderCode(number) + (item ? `-${item.position}` : '');

    if (fileKind === 'preview') {
      res.type('image/jpeg');
      res.sendFile(this.storage.previewPath(order.previewKey));
      return;
    }

    if (fileKind === 'original') {
      res.type(order.photoMime);
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${code}-original.${EXT[order.photoMime] ?? 'img'}"`,
      );
      res.sendFile(this.storage.originalPath(order.photoKey));
      return;
    }

    // Print file: the customer's crop at full resolution, ready for the printer.
    const buffer = await sharp(this.storage.originalPath(order.photoKey))
      .rotate()
      .extract(cropPixels(order))
      .jpeg({ quality: 95, chromaSubsampling: '4:4:4' })
      .withIccProfile('srgb')
      .toBuffer();
    res.type('image/jpeg');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${code}-print-${order.orientation === 'PORTRAIT' ? '30x40' : '40x30'}.jpg"`,
    );
    res.send(buffer);
  }
}
