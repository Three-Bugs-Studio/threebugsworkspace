import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { CommentsController } from './comments.controller';
import { CommentsService } from './comments.service';
import { LabelsController } from './labels.controller';
import { LabelsService } from './labels.service';
import { TasksController } from './tasks.controller';
import { TasksService } from './tasks.service';
import { TaskDependencyService } from './task-dependency.service';
import { TasksGateway } from './tasks.gateway';

@Module({
  imports: [AuthModule, NotificationsModule],
  controllers: [TasksController, CommentsController, LabelsController],
  providers: [TasksService, TaskDependencyService, TasksGateway, CommentsService, LabelsService],
  exports: [TasksService, TaskDependencyService, TasksGateway],
})
export class TasksModule {}
