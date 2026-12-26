import { Module } from '@nestjs/common';
import { EventBusService } from '../../core/event-bus/event-bus.service';
import { MailService } from '../../core/mail/mail.service';
import { DueRemindersService } from './due-reminders.service';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';

@Module({
  controllers: [NotificationsController],
  providers: [NotificationsService, DueRemindersService, EventBusService, MailService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
