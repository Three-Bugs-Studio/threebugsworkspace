import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { TasksController } from './tasks.controller';
import { TasksService } from './tasks.service';
import { TaskDependencyService } from './task-dependency.service';
import { TasksGateway } from './tasks.gateway';

@Module({
  imports: [AuthModule],
  controllers: [TasksController],
  providers: [TasksService, TaskDependencyService, TasksGateway],
  exports: [TasksService, TaskDependencyService, TasksGateway],
})
export class TasksModule {}
