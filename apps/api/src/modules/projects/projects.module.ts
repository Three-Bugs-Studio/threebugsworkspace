import { Module } from '@nestjs/common';
import { ProjectsController } from './presentation/projects.controller';
import { ProjectsService } from './application/projects.service';
import { PrismaProjectRepository } from './infrastructure/prisma-project.repository';
import { PROJECT_REPOSITORY_TOKEN } from './infrastructure/project.repository.interface';
import { PrismaService } from '../../core/prisma/prisma.service';
import { EventBusService } from '../../core/event-bus/event-bus.service';

@Module({
  controllers: [ProjectsController],
  providers: [
    ProjectsService,
    PrismaService,
    EventBusService,
    {
      provide: PROJECT_REPOSITORY_TOKEN,
      useClass: PrismaProjectRepository,
    },
  ],
  exports: [ProjectsService],
})
export class ProjectsModule {}
