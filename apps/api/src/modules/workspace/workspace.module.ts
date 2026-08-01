import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { WorkspaceController } from './workspace.controller';
import { InvitationService } from './invitation.service';
import { CustomDomainService } from './custom-domain.service';
import { TenantIsolationMiddleware } from './tenant-isolation.middleware';
import { PrismaService } from '../../core/prisma/prisma.service';

@Module({
  imports: [
    JwtModule.register({
      secret: process.env.JWT_SECRET || 'super-secret-key-change-in-production',
      signOptions: { expiresIn: '15m' },
    }),
  ],
  controllers: [WorkspaceController],
  providers: [
    InvitationService,
    CustomDomainService,
    TenantIsolationMiddleware,
    PrismaService,
  ],
  exports: [InvitationService, CustomDomainService, TenantIsolationMiddleware],
})
export class WorkspaceModule {}
