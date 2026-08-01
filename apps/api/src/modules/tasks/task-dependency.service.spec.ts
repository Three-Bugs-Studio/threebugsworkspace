import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { TaskDependencyService } from './task-dependency.service';
import { PrismaService } from '../../core/prisma/prisma.service';
import { TaskStatus } from '@threebugs/types';

describe('TaskDependencyService - DAG Engine & Cycle Detection', () => {
  let dependencyService: TaskDependencyService;
  let prismaService: any;

  beforeEach(async () => {
    prismaService = {
      taskDependency: {
        findMany: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TaskDependencyService,
        { provide: PrismaService, useValue: prismaService },
      ],
    }).compile();

    dependencyService = module.get<TaskDependencyService>(TaskDependencyService);
  });

  it('should be defined', () => {
    expect(dependencyService).toBeDefined();
  });

  describe('assertNoCircularDependency', () => {
    it('should throw BadRequestException if task depends on itself', async () => {
      await expect(
        dependencyService.assertNoCircularDependency('task-1', 'task-1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when a circular dependency is detected (A -> B -> A)', async () => {
      // task-2 depends on task-1
      prismaService.taskDependency.findMany.mockImplementation((args: any) => {
        if (args.where.taskId === 'task-2') {
          return Promise.resolve([{ taskId: 'task-2', dependsOnTaskId: 'task-1' }]);
        }
        return Promise.resolve([]);
      });

      // Trying to make task-1 depend on task-2 (creates cycle task-1 -> task-2 -> task-1)
      await expect(
        dependencyService.assertNoCircularDependency('task-1', 'task-2'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should allow valid linear dependency graph (A -> B -> C)', async () => {
      prismaService.taskDependency.findMany.mockResolvedValue([]);

      await expect(
        dependencyService.assertNoCircularDependency('task-3', 'task-2'),
      ).resolves.not.toThrow();
    });
  });

  describe('assertDependenciesCompleted', () => {
    it('should reject moving task to DONE if antecedent task is not DONE', async () => {
      prismaService.taskDependency.findMany.mockResolvedValue([
        {
          taskId: 'task-2',
          dependsOnTaskId: 'task-1',
          dependsOnTask: { id: 'task-1', title: 'Setup DB Schema', status: TaskStatus.IN_PROGRESS },
        },
      ]);

      await expect(
        dependencyService.assertDependenciesCompleted('task-2', TaskStatus.DONE),
      ).rejects.toThrow(BadRequestException);
    });

    it('should allow moving task to DONE if all antecedent tasks are DONE', async () => {
      prismaService.taskDependency.findMany.mockResolvedValue([
        {
          taskId: 'task-2',
          dependsOnTaskId: 'task-1',
          dependsOnTask: { id: 'task-1', title: 'Setup DB Schema', status: TaskStatus.DONE },
        },
      ]);

      await expect(
        dependencyService.assertDependenciesCompleted('task-2', TaskStatus.DONE),
      ).resolves.not.toThrow();
    });
  });
});
