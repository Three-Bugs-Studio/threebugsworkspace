import { Module } from '@nestjs/common';
import { MailService } from '../../core/mail/mail.service';
import { NotificationsModule } from '../notifications/notifications.module';
import { StorageModule } from '../storage';
import { TicketsController } from './tickets.controller';
import { TicketsService } from './tickets.service';

@Module({
  imports: [NotificationsModule, StorageModule],
  controllers: [TicketsController],
  providers: [TicketsService, MailService],
})
export class TicketsModule {}
