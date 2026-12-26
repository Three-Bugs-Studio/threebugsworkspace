import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ThrottlerModule } from '@nestjs/throttler';
import { env } from './core/env';
import { HealthController } from './core/health.controller';
import { JobsModule } from './core/jobs';
import { PrismaModule } from './core/prisma/prisma.module';
import { PrismaService } from './core/prisma/prisma.service';
import { RateLimitStorage } from './core/rate-limit';
import { RetentionService } from './core/retention';
import { EventBusService } from './core/event-bus/event-bus.service';
import { ProjectsModule } from './modules/projects/projects.module';
import { AuthModule, JwtAuthGuard, RolesGuard, CustomThrottlerGuard } from './modules/auth';
import { WorkspaceModule } from './modules/workspace';
import { StorageModule } from './modules/storage';
import { TasksModule } from './modules/tasks';
import { TicketsModule } from './modules/tickets/tickets.module';
import { IdeasModule } from './modules/ideas/ideas.module';
import { ChatModule } from './modules/chat/chat.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { PlanGuard, PlansModule } from './modules/plans';
import { BillingModule } from './modules/billing/billing.module';
import { IntegrationsModule } from './modules/integrations/integrations.module';
import { AuditModule } from './modules/audit/audit.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
    PrismaModule,
    JobsModule,
    EventEmitterModule.forRoot(),
    ThrottlerModule.forRootAsync({
      inject: [PrismaService],
      useFactory: (prisma: PrismaService) => ({
        throttlers: [{ ttl: env.THROTTLE_TTL * 1000, limit: env.THROTTLE_LIMIT }],
        storage: new RateLimitStorage(prisma),
      }),
    }),
    AuthModule,
    WorkspaceModule,
    ProjectsModule,
    StorageModule,
    TasksModule,
    TicketsModule,
    IdeasModule,
    ChatModule,
    AnalyticsModule,
    PlansModule,
    BillingModule,
    IntegrationsModule,
    AuditModule,
    DashboardModule,
  ],
  controllers: [HealthController],
  providers: [
    EventBusService,
    RetentionService,
    {
      provide: APP_GUARD,
      useClass: CustomThrottlerGuard,
    },
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
    {
      provide: APP_GUARD,
      useClass: PlanGuard,
    },
  ],
  exports: [EventBusService],
})
export class AppModule {}
