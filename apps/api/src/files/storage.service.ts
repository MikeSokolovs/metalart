import { Injectable, OnModuleInit } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { mkdir, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { config } from '../config';

export type FileKind = 'preview' | 'original' | 'print';

/**
 * Photos live on local disk (a Railway volume in production). Files are never
 * served publicly: every link is signed and expires.
 */
@Injectable()
export class StorageService implements OnModuleInit {
  readonly tmpDir = join(config.uploadDir, 'tmp');
  private readonly originalsDir = join(config.uploadDir, 'originals');
  private readonly previewsDir = join(config.uploadDir, 'previews');

  async onModuleInit() {
    for (const dir of [this.tmpDir, this.originalsDir, this.previewsDir]) {
      await mkdir(dir, { recursive: true });
    }
  }

  originalPath(key: string) {
    return join(this.originalsDir, key);
  }

  previewPath(key: string) {
    return join(this.previewsDir, key);
  }

  async adoptOriginal(tmpPath: string, key: string) {
    await rename(tmpPath, this.originalPath(key));
  }

  async remove(path: string) {
    await rm(path, { force: true });
  }

  private sign(orderId: string, kind: FileKind, exp: number) {
    return createHmac('sha256', config.jwtSecret)
      .update(`${orderId}:${kind}:${exp}`)
      .digest('base64url');
  }

  signedUrl(orderId: string, kind: FileKind, ttlSeconds = 3600) {
    const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
    const sig = this.sign(orderId, kind, exp);
    return `${config.publicApiUrl}/api/files/${orderId}/${kind}?exp=${exp}&sig=${sig}`;
  }

  verify(orderId: string, kind: FileKind, exp: number, sig: string) {
    if (!Number.isFinite(exp) || exp < Date.now() / 1000) return false;
    const expected = Buffer.from(this.sign(orderId, kind, exp));
    const given = Buffer.from(sig);
    return expected.length === given.length && timingSafeEqual(expected, given);
  }
}
