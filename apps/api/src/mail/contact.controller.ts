import {
  BadRequestException,
  Body,
  Controller,
  HttpException,
  HttpStatus,
  Post,
  Req,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';
import { MailService } from './mail.service';

const schema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.email().max(200),
  message: z.string().trim().min(5).max(4000),
  locale: z.enum(['lv', 'ru', 'en']).default('lv'),
  // Honeypot: people never see this field, bots fill it in.
  website: z.string().max(200).optional(),
});

/** A few messages an hour per address is plenty for a real person. */
const WINDOW_MS = 60 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const hits = new Map<string, number[]>();

@Controller('contact')
export class ContactController {
  constructor(private readonly mail: MailService) {}

  @Post()
  async send(@Body() body: unknown, @Req() req: Request) {
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({ code: 'INVALID_DATA', message: 'Check the form fields' });
    }
    if (parsed.data.website) return { ok: true };
    if (!this.mail.enabled) {
      throw new ServiceUnavailableException({ code: 'MAIL_OFF', message: 'Mail is not configured' });
    }

    const ip = req.ip ?? 'unknown';
    const now = Date.now();
    const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
    if (recent.length >= MAX_PER_WINDOW) {
      throw new HttpException(
        { code: 'RATE_LIMITED', message: 'Too many messages, try again later' },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    recent.push(now);
    hits.set(ip, recent);
    if (hits.size > 5000) hits.clear();

    const { name, email, message, locale } = parsed.data;
    if (!(await this.mail.contact({ name, email, message, locale }))) {
      throw new ServiceUnavailableException({ code: 'MAIL_FAILED', message: 'Message was not sent' });
    }
    return { ok: true };
  }
}
