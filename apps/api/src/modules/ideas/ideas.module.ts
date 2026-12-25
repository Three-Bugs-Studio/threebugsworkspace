import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { IdeasController } from './ideas.controller';
import { IdeasService } from './ideas.service';

@Module({
  imports: [NotificationsModule],
  controllers: [IdeasController],
  providers: [IdeasService],
})
export class IdeasModule {}
