import { Module } from '@nestjs/common';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { PrismaService } from './core/prisma/prisma.service';
import { EventBusService } from './core/event-bus/event-bus.service';
import { ProjectsModule } from './modules/projects/projects.module';

@Module({
  imports: [
    EventEmitterModule.forRoot(),
    ProjectsModule,
  ],
  providers: [PrismaService, EventBusService],
  exports: [PrismaService, EventBusService],
})
export class AppModule {}
