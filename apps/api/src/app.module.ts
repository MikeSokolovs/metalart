import { Controller, Get, Module } from '@nestjs/common';
import { AuthController } from './auth/auth.controller';
import { AuthService } from './auth/auth.service';
import { AdminGuard, AuthGuard, OptionalAuthGuard } from './auth/guards';
import { UsersController } from './auth/users.controller';
import { FilesController } from './files/files.controller';
import { StorageService } from './files/storage.service';
import { InvoiceService } from './invoice/invoice.service';
import { ClientLogController } from './logs/client-log.controller';
import { ContactController } from './mail/contact.controller';
import { MailService } from './mail/mail.service';
import { OmnivaController } from './omniva/omniva.controller';
import {
  AdminOrdersController,
  OrdersController,
  StripeController,
} from './orders/orders.controller';
import { OrdersService } from './orders/orders.service';
import { PrismaService } from './prisma.service';
import { SettingsController } from './settings/settings.controller';
import { SettingsService } from './settings/settings.service';

@Controller()
class HealthController {
  @Get('health')
  health() {
    return { ok: true };
  }
}

@Module({
  controllers: [
    HealthController,
    AuthController,
    SettingsController,
    OrdersController,
    AdminOrdersController,
    StripeController,
    ContactController,
    ClientLogController,
    UsersController,
    FilesController,
    OmnivaController,
  ],
  providers: [
    InvoiceService,
    PrismaService,
    AuthService,
    AuthGuard,
    OptionalAuthGuard,
    AdminGuard,
    StorageService,
    SettingsService,
    MailService,
    OrdersService,
  ],
})
export class AppModule {}
