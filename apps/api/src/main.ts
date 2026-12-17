import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import sharp from 'sharp';
import { AppModule } from './app.module';
import { config } from './config';
import { requestLog } from './logs/request-log';

// Keep image processing frugal: the service runs on a small instance.
sharp.cache(false);
sharp.concurrency(1);

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    // Stripe signs the exact bytes of the webhook body.
    rawBody: true,
  });
  app.setGlobalPrefix('api');
  // Behind Railway's proxy: needed for the real client IP in the rate limiter.
  app.set('trust proxy', 1);
  app.use(requestLog);
  app.enableCors({
    origin: config.corsOrigins.length ? config.corsOrigins : !config.isProd,
    allowedHeaders: ['Content-Type', 'Authorization'],
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  });
  app.enableShutdownHooks();
  await app.listen(config.port, '::');
  Logger.log(`API listening on port ${config.port}`);
}

bootstrap();
