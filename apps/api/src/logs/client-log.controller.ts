import { Body, Controller, HttpCode, Logger, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';
import { maskLog } from './log.util';

const schema = z.object({
  /** Random, made on every page load and stored nowhere: ties the lines of one visit. */
  visit: z.string().regex(/^[a-z0-9]{4,12}$/),
  event: z.string().regex(/^[a-z_]{2,40}$/),
  data: z
    .record(z.string().max(30), z.union([z.string().max(1000), z.number(), z.boolean()]))
    .refine((d) => Object.keys(d).length <= 12)
    .default({}),
});

const WINDOW_MS = 60 * 60 * 1000;
const MAX_PER_WINDOW = 200;
const hits = new Map<string, { since: number; count: number }>();

function allowed(ip: string) {
  const now = Date.now();
  if (hits.size > 5000) hits.clear();
  const hit = hits.get(ip);
  if (!hit || now - hit.since > WINDOW_MS) {
    hits.set(ip, { since: now, count: 1 });
    return true;
  }
  return ++hit.count <= MAX_PER_WINDOW;
}

/** What happens in the visitor's browser, written to the same log as the server's events. */
@Controller('log')
export class ClientLogController {
  private readonly log = new Logger('Site');

  @Post()
  @HttpCode(204)
  write(@Body() body: unknown, @Req() req: Request) {
    const parsed = schema.safeParse(body);
    if (!parsed.success || !allowed(req.ip ?? 'unknown')) return;
    const { visit, event, data } = parsed.data;
    const line = maskLog(
      `[${visit}] ${event} ${Object.entries(data)
        .map(([k, v]) => `${k}=${typeof v === 'string' ? JSON.stringify(v.slice(0, 300)) : v}`)
        .join(' ')}`,
    ).trim();
    if (/error|failed|rejected/.test(event)) this.log.warn(line);
    else this.log.log(line);
  }
}
