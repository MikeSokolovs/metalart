import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
  createParamDecorator,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthService, SessionUser } from './auth.service';

type AuthedRequest = Request & { user?: SessionUser | null };

async function resolveUser(auth: AuthService, req: AuthedRequest) {
  if (req.user !== undefined) return req.user;
  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  req.user = token ? await auth.userFromToken(token) : null;
  return req.user;
}

/** Attaches the user when a valid token is sent, lets guests through. */
@Injectable()
export class OptionalAuthGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  async canActivate(ctx: ExecutionContext) {
    await resolveUser(this.auth, ctx.switchToHttp().getRequest());
    return true;
  }
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  async canActivate(ctx: ExecutionContext) {
    const user = await resolveUser(this.auth, ctx.switchToHttp().getRequest());
    if (!user) throw new UnauthorizedException();
    return true;
  }
}

@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  async canActivate(ctx: ExecutionContext) {
    const user = await resolveUser(this.auth, ctx.switchToHttp().getRequest());
    if (!user) throw new UnauthorizedException();
    if (!user.isAdmin) {
      throw new ForbiddenException('This account has no admin access');
    }
    return true;
  }
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext) =>
    (ctx.switchToHttp().getRequest() as AuthedRequest).user ?? null,
);
