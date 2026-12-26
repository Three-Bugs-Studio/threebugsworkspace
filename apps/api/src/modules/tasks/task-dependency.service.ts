import { Injectable, BadRequestException, ConflictException, Logger } from '@nestjs/common';
import { PrismaService } from '../../core/prisma/prisma.service';
import { TaskStatus } from '@threebugs/types';

/** Which task waits for which other one. */
@Injectable()
export class TaskDependencyService {
  private readonly logger = new Logger(TaskDependencyService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Lets a task wait for another one of the same project. */
  async link(taskId: string, dependsOnTaskId: string): Promise<void> {
    await this.assertNoCircularDependency(taskId, dependsOnTaskId);
    try {
      await this.prisma.taskDependency.create({ data: { taskId, dependsOnTaskId } });
    } catch (err: any) {
      if (err?.code === 'P2002') {
        throw new ConflictException('This task already waits for that one');
      }
      throw err;
    }
  }

  /** A link that is already gone is fine. */
  async unlink(taskId: string, dependsOnTaskId: string): Promise<void> {
    await this.prisma.taskDependency.deleteMany({ where: { taskId, dependsOnTaskId } });
  }

  /**
   * Validates if adding a dependency (taskId -> dependsOnTaskId) creates a cycle in the DAG.
   */
  async assertNoCircularDependency(taskId: string, dependsOnTaskId: string): Promise<void> {
    if (taskId === dependsOnTaskId) {
      throw new BadRequestException('A task cannot depend on itself.');
    }

    // DFS graph traversal starting from dependsOnTaskId to check if taskId is reachable
    const visited = new Set<string>();
    const stack = [dependsOnTaskId];

    while (stack.length > 0) {
      const currentId = stack.pop()!;

      if (currentId === taskId) {
        this.logger.warn(`Circular dependency detected: Task ${taskId} -> Task ${dependsOnTaskId} -> ... -> Task ${taskId}`);
        throw new BadRequestException(
          'These tasks would wait for each other. Remove the other link first.',
        );
      }

      if (!visited.has(currentId)) {
        visited.add(currentId);

        // Fetch all tasks that currentId depends on
        const dependencies = await this.prisma.taskDependency.findMany({
          where: { taskId: currentId },
          select: { dependsOnTaskId: true },
        });

        for (const dep of dependencies) {
          if (!visited.has(dep.dependsOnTaskId)) {
            stack.push(dep.dependsOnTaskId);
          }
        }
      }
    }
  }

  /**
   * Verifies if a task can be transitioned to DONE.
   * Rejects transition if any antecedent dependency is not yet marked DONE.
   */
  async assertDependenciesCompleted(taskId: string, targetStatus: TaskStatus): Promise<void> {
    if (targetStatus !== TaskStatus.DONE) {
      return;
    }

    const dependencies = await this.prisma.taskDependency.findMany({
      where: { taskId },
      include: {
        dependsOnTask: {
          select: { id: true, title: true, status: true },
        },
      },
    });

    const uncompletedDependencies = dependencies.filter(
      (dep) => dep.dependsOnTask.status !== TaskStatus.DONE,
    );

    if (uncompletedDependencies.length > 0) {
      const blockingTitles = uncompletedDependencies.map((dep) => `"${dep.dependsOnTask.title}"`).join(', ');
      this.logger.warn(`Task ${taskId} blocked from completion by unresolved dependencies: ${blockingTitles}`);
      throw new BadRequestException(
        `This task still waits for ${blockingTitles}. Finish that first.`,
      );
    }
  }
}
