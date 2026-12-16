import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { z } from 'zod';
import { config, isAdminEmail, isNotifyEmail } from '../config';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma.service';
import { SettingsService } from '../settings/settings.service';
import type { SessionUser } from './auth.service';
import { AdminGuard, CurrentUser } from './guards';

/** Admin panel: who has signed in, and who may open the admin panel. */
@Controller('admin')
@UseGuards(AdminGuard)
export class UsersController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly settings: SettingsService,
  ) {}

  @Get('users')
  async users(@Query('q') q?: string) {
    const term = q?.trim();
    const [users, total, admins] = await Promise.all([
      this.prisma.user.findMany({
        where: term
          ? {
              OR: [
                { email: { contains: term, mode: 'insensitive' } },
                { name: { contains: term, mode: 'insensitive' } },
              ],
            }
          : undefined,
        orderBy: { createdAt: 'desc' },
        take: 200,
        include: { _count: { select: { orders: true } } },
      }),
      this.prisma.user.count(),
      this.prisma.admin.findMany({ select: { email: true } }),
    ]);
    const added = new Set(admins.map((a) => a.email));
    return {
      total,
      items: users.map((u) => ({
        id: u.id,
        email: u.email,
        name: u.name,
        picture: u.picture,
        createdAt: u.createdAt,
        orders: u._count.orders,
        isAdmin: isAdminEmail(u.email) || added.has(u.email),
      })),
    };
  }

  @Get('admins')
  async admins() {
    const added = await this.prisma.admin.findMany({ orderBy: { createdAt: 'asc' } });
    const emails = [...new Set([...config.adminEmails, ...added.map((a) => a.email)])];
    const users = await this.prisma.user.findMany({
      where: { email: { in: emails } },
      select: { email: true, name: true },
    });
    const notify = await this.settings.getOrderNotify();
    const nameOf = new Map(users.map((u) => [u.email, u.name]));
    return emails.map((email) => {
      const row = added.find((a) => a.email === email);
      return {
        email,
        name: nameOf.get(email) ?? null,
        // An admin who has never signed in has no user record yet.
        signedIn: nameOf.has(email),
        // Admins from the ADMIN_EMAILS variable cannot be removed here.
        fixed: isAdminEmail(email),
        notifyOrders: notify.includes(email) || isNotifyEmail(email),
        // Addresses from ORDER_NOTIFY_EMAILS always get the letters.
        notifyFixed: isNotifyEmail(email),
        addedBy: row?.addedBy ?? null,
        createdAt: row?.createdAt ?? null,
      };
    });
  }

  @Post('admins')
  async add(@Body() body: unknown, @CurrentUser() me: SessionUser) {
    const parsed = z.object({ email: z.email().max(200) }).safeParse(body);
    if (!parsed.success) throw new BadRequestException('Проверь email');
    const email = parsed.data.email.trim().toLowerCase();
    const known =
      isAdminEmail(email) || (await this.prisma.admin.count({ where: { email } })) > 0;
    await this.prisma.admin.upsert({
      where: { email },
      update: {},
      create: { email, addedBy: me.email },
    });
    // The invitation goes out once, when the access is first granted.
    if (!known) void this.mail.adminInvited(email, me.email);
    return this.admins();
  }

  /** Addresses that get order letters by server settings, whatever is ticked here. */
  @Get('order-notify')
  orderNotify() {
    return { always: config.notifyEmails };
  }

  @Patch('admins/:email')
  async update(@Param('email') raw: string, @Body() body: unknown) {
    const parsed = z.object({ notifyOrders: z.boolean() }).safeParse(body);
    if (!parsed.success) throw new BadRequestException('Неверные данные');
    const email = raw.trim().toLowerCase();
    if (!isAdminEmail(email) && !(await this.prisma.admin.count({ where: { email } }))) {
      throw new NotFoundException('Такого администратора нет');
    }
    await this.settings.setOrderNotify(email, parsed.data.notifyOrders);
    return this.admins();
  }

  @Delete('admins/:email')
  async remove(@Param('email') raw: string, @CurrentUser() me: SessionUser) {
    const email = raw.trim().toLowerCase();
    if (isAdminEmail(email)) {
      throw new BadRequestException('Этот админ задан в настройках сервера и здесь не удаляется');
    }
    if (email === me.email) throw new BadRequestException('Нельзя снять доступ у себя');
    await this.prisma.admin.deleteMany({ where: { email } });
    await this.settings.setOrderNotify(email, false);
    return this.admins();
  }
}
