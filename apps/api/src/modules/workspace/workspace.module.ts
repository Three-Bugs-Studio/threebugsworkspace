import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { EventBusService } from '../../core/event-bus/event-bus.service';
import { MailService } from '../../core/mail/mail.service';
import { BillingModule } from '../billing/billing.module';
import { StorageModule } from '../storage';
import { DeleteStudioService } from './delete-studio.service';
import { WorkspaceController } from './workspace.controller';
import { InvitationService } from './invitation.service';
import { MembersService } from './members.service';
import { PoliciesService } from './policies.service';

@Module({
  imports: [AuthModule, BillingModule, StorageModule],
  controllers: [WorkspaceController],
  providers: [InvitationService, MembersService, PoliciesService, DeleteStudioService, MailService, EventBusService],
  exports: [InvitationService],
})
export class WorkspaceModule {}
