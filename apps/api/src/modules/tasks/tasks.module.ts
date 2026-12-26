import { Module } from '@nestjs/common';
import { EventBusService } from '../../core/event-bus/event-bus.service';
import { AuthModule } from '../auth/auth.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { ApprovalsController } from './approvals.controller';
import { ApprovalsService } from './approvals.service';
import { CommentsController } from './comments.controller';
import { CommentsService } from './comments.service';
import { LabelsController } from './labels.controller';
import { LabelsService } from './labels.service';
import { RecurringTasksController } from './recurring-tasks.controller';
import { RecurringTasksService } from './recurring-tasks.service';
import { TasksController } from './tasks.controller';
import { TasksService } from './tasks.service';
import { TaskChecksService } from './task-checks.service';
import { TaskDependencyService } from './task-dependency.service';
import { TasksGateway } from './tasks.gateway';

@Module({
  imports: [AuthModule, NotificationsModule],
  controllers: [TasksController, ApprovalsController, CommentsController, LabelsController, RecurringTasksController],
  providers: [EventBusService, TasksService, TaskChecksService, TaskDependencyService, TasksGateway, ApprovalsService, CommentsService, LabelsService, RecurringTasksService],
  exports: [TasksService, TaskDependencyService, TasksGateway],
})
export class TasksModule {}
