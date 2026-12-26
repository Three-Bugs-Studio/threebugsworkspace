import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { UserRole } from '@threebugs/types';
import { PrismaService } from '../../core/prisma/prisma.service';

/** Refuses people, labels and tasks that do not belong together with a task. */
@Injectable()
export class TaskChecksService {
  constructor(private readonly prisma: PrismaService) {}

  /** A dependency returns the other task in full, so it must not point outside the project. */
  async assertTasksInProject(taskIds: string[], projectId: string): Promise<void> {
    const found = await this.prisma.task.count({ where: { id: { in: taskIds }, projectId } });
    if (found !== taskIds.length) {
      throw new NotFoundException('The other task is not in this project');
    }
  }

  /** Clients cannot change tasks, so nobody should wait for one to finish a task. */
  async assertAssignable(userId: string | null | undefined, organizationId: string): Promise<void> {
    if (!userId) return;
    const found = await this.prisma.user.count({
      where: { id: userId, organizationId, role: { not: UserRole.CLIENT } },
    });
    if (found === 0) {
      throw new BadRequestException('Tasks can only be assigned to people on the team');
    }
  }

  async assertOwnLabels(labelIds: string[] | undefined, organizationId: string): Promise<void> {
    if (!labelIds?.length) return;
    const found = await this.prisma.label.count({ where: { id: { in: labelIds }, organizationId } });
    if (found !== labelIds.length) {
      throw new NotFoundException('Label not found');
    }
  }
}
