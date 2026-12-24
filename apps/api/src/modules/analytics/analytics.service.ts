import { BadRequestException, Injectable } from '@nestjs/common';
import { AnalyticsDto } from '@threebugs/types';
import { dayIn } from '@threebugs/utils';
import { PrismaService } from '../../core/prisma/prisma.service';
import { AnalyticsFilterDto } from './dto/analytics-filter.dto';
import { summarize } from './summarize';

const DAY = 24 * 60 * 60 * 1000;

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async getAnalytics(organizationId: string, filter: AnalyticsFilterDto): Promise<AnalyticsDto> {
    const { projectId, memberId, from, to } = filter;
    const length = (Date.parse(to) - Date.parse(from)) / DAY;
    if (length < 0 || length > 366) {
      throw new BadRequestException('Choose a range of one day to one year');
    }
    const { timezone } = await this.prisma.organization.findUniqueOrThrow({ where: { id: organizationId } });
    const toDay = (moment: Date) => dayIn(moment, timezone ?? undefined);
    const tasks = await this.prisma.task.findMany({
      where: {
        organizationId,
        projectId,
        assigneeId: memberId,
        // One day more on both sides, because the days of the studio are not those of UTC.
        createdAt: { lt: new Date(Date.parse(to) + 2 * DAY) },
        OR: [{ completedAt: null }, { completedAt: { gte: new Date(Date.parse(from) - DAY) } }],
      },
      select: { createdAt: true, startedAt: true, completedAt: true, dueDate: true },
    });
    return summarize(tasks, { from, to, today: toDay(new Date()), toDay });
  }
}
