import { Module } from '@nestjs/common';
import { MailService } from '../../core/mail/mail.service';
import { PlansModule } from '../plans';
import { TasksModule } from '../tasks';
import { ConnectionsController } from './connections.controller';
import { ConnectionsService } from './connections.service';
import { DeploymentsService } from './deployments.service';
import { GithubService } from './github.service';
import { HooksController } from './hooks.controller';
import { SlackController } from './slack.controller';
import { SlackService } from './slack.service';
import { TaskLogService } from './task-log.service';

@Module({
  imports: [PlansModule, TasksModule],
  controllers: [SlackController, ConnectionsController, HooksController],
  providers: [MailService, SlackService, ConnectionsService, TaskLogService, GithubService, DeploymentsService],
})
export class IntegrationsModule {}
