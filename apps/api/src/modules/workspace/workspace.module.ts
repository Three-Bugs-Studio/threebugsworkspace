import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { MailService } from '../../core/mail/mail.service';
import { WorkspaceController } from './workspace.controller';
import { InvitationService } from './invitation.service';
import { CustomDomainService } from './custom-domain.service';

@Module({
  imports: [AuthModule],
  controllers: [WorkspaceController],
  providers: [InvitationService, CustomDomainService, MailService],
  exports: [InvitationService, CustomDomainService],
})
export class WorkspaceModule {}
