import { Logger } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { maskLog } from './log.util';

const log = new Logger('HTTP');
const QUIET = new Set(['/api/health', '/api/log', '/api/config']);

/** One line per request: method, path, status, time and the error code, if any. */
export function requestLog(req: Request, res: Response, next: NextFunction) {
  const path = req.originalUrl.split('?')[0];
  const started = Date.now();
  let code = '';
  const json = res.json.bind(res);
  res.json = (body: unknown) => {
    if (res.statusCode >= 400) {
      const b = body as { code?: string; message?: unknown; fields?: string[] } | null;
      code = [b?.code ?? b?.message, b?.fields?.join(',')].filter(Boolean).join(' ');
    }
    return json(body);
  };
  // "close" also covers visitors who left before the answer was ready.
  res.on('close', () => {
    const left = !res.writableFinished;
    const failed = left || res.statusCode >= 400;
    if (req.method === 'OPTIONS' || (!failed && QUIET.has(path))) return;
    const line = maskLog(
      `${req.method} ${decode(path)} ${left ? 'connection closed early' : res.statusCode} ${Date.now() - started}ms ${code}`,
    ).trim();
    if (failed) log.warn(line);
    else log.log(line);
  });
  next();
}

function decode(path: string) {
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
}
