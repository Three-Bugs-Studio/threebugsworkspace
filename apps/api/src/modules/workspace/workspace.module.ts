import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { EventBusService } from '../../core/event-bus/event-bus.service';
import { MailService } from '../../core/mail/mail.service';
import { WorkspaceController } from './workspace.controller';
import { InvitationService } from './invitation.service';
import { MembersService } from './members.service';
import { CustomDomainService } from './custom-domain.service';

@Module({
  imports: [AuthModule],
  controllers: [WorkspaceController],
  providers: [InvitationService, MembersService, CustomDomainService, MailService, EventBusService],
  exports: [InvitationService, CustomDomainService],
})
export class WorkspaceModule {}
