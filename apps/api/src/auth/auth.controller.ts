import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Post,
  UseGuards,
} from '@nestjs/common';
import { z } from 'zod';
import { config } from '../config';
import { AuthService } from './auth.service';
import type { SessionUser } from './auth.service';
import { AuthGuard, CurrentUser } from './guards';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('google')
  google(@Body() body: unknown) {
    const parsed = z.object({ credential: z.string().min(10) }).safeParse(body);
    if (!parsed.success) throw new BadRequestException('credential is required');
    return this.auth.loginWithGoogle(parsed.data.credential);
  }

  @Post('dev')
  dev(@Body() body: unknown) {
    if (!config.devLogin) throw new NotFoundException();
    const parsed = z.object({ email: z.email() }).safeParse(body);
    if (!parsed.success) throw new BadRequestException('email is required');
    return this.auth.loginDev(parsed.data.email);
  }

  @Get('me')
  @UseGuards(AuthGuard)
  me(@CurrentUser() user: SessionUser) {
    return user;
  }
}
