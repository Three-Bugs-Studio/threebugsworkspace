import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { AuditController } from './audit.controller';
import { AuditInterceptor } from './audit.interceptor';
import { AuditService } from './audit.service';
import { LoginLogService } from './login-log.service';

@Module({
  controllers: [AuditController],
  providers: [AuditService, LoginLogService, { provide: APP_INTERCEPTOR, useClass: AuditInterceptor }],
  exports: [AuditService, LoginLogService],
})
export class AuditModule {}
