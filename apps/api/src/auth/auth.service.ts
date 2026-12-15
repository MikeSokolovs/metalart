import { Injectable, UnauthorizedException } from '@nestjs/common';
import { OAuth2Client } from 'google-auth-library';
import jwt from 'jsonwebtoken';
import { config, isAdminEmail } from '../config';
import { PrismaService } from '../prisma.service';

export interface SessionUser {
  id: string;
  email: string;
  name: string | null;
  picture: string | null;
  isAdmin: boolean;
}

@Injectable()
export class AuthService {
  private readonly google = new OAuth2Client();

  constructor(private readonly prisma: PrismaService) {}

  async loginWithGoogle(credential: string) {
    if (!config.googleClientId) {
      throw new UnauthorizedException('Google login is not configured');
    }
    let payload;
    try {
      const ticket = await this.google.verifyIdToken({
        idToken: credential,
        audience: config.googleClientId,
      });
      payload = ticket.getPayload();
    } catch {
      throw new UnauthorizedException('Invalid Google credential');
    }
    if (!payload?.email || !payload.email_verified) {
      throw new UnauthorizedException('Google account e-mail is not verified');
    }
    return this.upsertAndSign({
      email: payload.email.toLowerCase(),
      googleSub: payload.sub,
      name: payload.name ?? null,
      picture: payload.picture ?? null,
    });
  }

  /** Local development only (guarded by config.devLogin in the controller). */
  loginDev(email: string) {
    return this.upsertAndSign({
      email: email.toLowerCase(),
      googleSub: null,
      name: email.split('@')[0],
      picture: null,
    });
  }

  private async upsertAndSign(data: {
    email: string;
    googleSub: string | null;
    name: string | null;
    picture: string | null;
  }) {
    const profile = {
      name: data.name,
      picture: data.picture,
      ...(data.googleSub ? { googleSub: data.googleSub } : {}),
    };
    const user = await this.prisma.user.upsert({
      where: { email: data.email },
      update: profile,
      create: { email: data.email, ...profile },
    });
    const token = jwt.sign({ sub: user.id }, config.jwtSecret, {
      expiresIn: '30d',
    });
    return { token, user: await this.toSession(user) };
  }

  async userFromToken(token: string): Promise<SessionUser | null> {
    try {
      const decoded = jwt.verify(token, config.jwtSecret);
      if (typeof decoded === 'string' || !decoded.sub) return null;
      const user = await this.prisma.user.findUnique({
        where: { id: decoded.sub },
      });
      return user ? await this.toSession(user) : null;
    } catch {
      return null;
    }
  }

  private async toSession(user: {
    id: string;
    email: string;
    name: string | null;
    picture: string | null;
  }): Promise<SessionUser> {
    const isAdmin =
      isAdminEmail(user.email) ||
      (await this.prisma.admin.count({ where: { email: user.email } })) > 0;
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      picture: user.picture,
      // Evaluated on every request, so removing an admin revokes access at once.
      isAdmin,
    };
  }
}
