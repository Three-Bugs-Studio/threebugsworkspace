import { Module } from '@nestjs/common';
import { EventBusService } from '../../core/event-bus/event-bus.service';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';

@Module({
  controllers: [NotificationsController],
  providers: [NotificationsService, EventBusService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
