import { Module, NestModule, MiddlewareConsumer } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ThrottlerModule } from '@nestjs/throttler';
import { PrismaService } from './core/prisma/prisma.service';
import { EventBusService } from './core/event-bus/event-bus.service';
import { ProjectsModule } from './modules/projects/projects.module';
import { AuthModule, JwtAuthGuard, RolesGuard, CustomThrottlerGuard } from './modules/auth';
import { WorkspaceModule, TenantIsolationMiddleware } from './modules/workspace';
import { StorageModule } from './modules/storage';
import { TasksModule } from './modules/tasks';

@Module({
  imports: [
    EventEmitterModule.forRoot(),
    ThrottlerModule.forRoot([
      {
        ttl: Number(process.env.THROTTLE_TTL || 60) * 1000,
        limit: Number(process.env.THROTTLE_LIMIT || 100),
      },
    ]),
    AuthModule,
    WorkspaceModule,
    ProjectsModule,
    StorageModule,
    TasksModule,
  ],
  providers: [
    PrismaService,
    EventBusService,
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
  ],
  exports: [PrismaService, EventBusService],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(TenantIsolationMiddleware).forRoutes('*');
  }
}
