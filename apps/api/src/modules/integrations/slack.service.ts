import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { Extra, SlackConnectionDto, TaskDto, UserRole } from '@threebugs/types';
import { env } from '../../core/env';
import { isWorthAnotherTry, JobsService } from '../../core/jobs';
import { MailService } from '../../core/mail/mail.service';
import { PrismaService } from '../../core/prisma/prisma.service';
import { decrypt, encrypt } from '../../core/secret';
import { PlansService } from '../plans';
import { PROJECT_COMPLETED } from '../projects/application/projects.service';
import { TASK_CREATED } from '../tasks/tasks.service';

const SLACK_MESSAGE = 'slack-message';
const MAX_FAILURES = 3;

/** Slack reads these three characters as commands, such as <!channel>. */
const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

interface Message {
  title: string;
  text: string;
  details?: string;
  path: string;
}

interface SlackJob {
  organizationId: string;
  message: Message;
}

/** Tells a Slack channel about new tasks and completed projects. */
@Injectable()
export class SlackService {
  private readonly logger = new Logger(SlackService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly plans: PlansService,
    private readonly jobs: JobsService,
  ) {
    jobs.define<SlackJob>(SLACK_MESSAGE, (job, { isFirst }) => this.deliver(job, isFirst));
  }

  async get(organizationId: string): Promise<{ connection: SlackConnectionDto | null }> {
    const connection = await this.prisma.slackConnection.findUnique({
      where: { organizationId },
      select: { isActive: true, lastError: true },
    });
    return { connection };
  }

  /** Saves the address only when a first message arrives. */
  async save(organizationId: string, newUrl?: string): Promise<void> {
    const stored = newUrl ? null : await this.prisma.slackConnection.findUnique({ where: { organizationId } });
    const url = newUrl ?? (stored && decrypt(stored.secretUrl));
    // Only Slack, so that nobody can make this server call an address in its own network.
    if (!url || !URL.canParse(url) || new URL(url).origin !== env.SLACK_WEBHOOK_ORIGIN) {
      throw new BadRequestException(`Enter an address that starts with ${env.SLACK_WEBHOOK_ORIGIN}/`);
    }
    const error = await this.post(url, {
      title: 'Connected',
      text: 'New tasks and completed projects will show up here.',
      path: '/projects',
    });
    if (error) {
      throw new BadRequestException(`Slack did not accept the message (${error}). Check the address.`);
    }
    const data = { secretUrl: encrypt(url), isActive: true, failures: 0, lastError: null };
    await this.prisma.slackConnection.upsert({
      where: { organizationId },
      create: { organizationId, ...data },
      update: data,
    });
  }

  async delete(organizationId: string): Promise<void> {
    await this.prisma.slackConnection.deleteMany({ where: { organizationId } });
  }

  @OnEvent(TASK_CREATED)
  async onTaskCreated({ task, creatorId }: { task: TaskDto; creatorId: string }) {
    await this.send(task.organizationId, async () => {
      const [project, creator] = await Promise.all([
        this.prisma.project.findUniqueOrThrow({ where: { id: task.projectId }, select: { name: true } }),
        this.prisma.user.findUnique({ where: { id: creatorId }, select: { name: true } }),
      ]);
      return {
        title: 'New task',
        text: `TASK-${task.number} ${task.title}`,
        details: [project.name, creator && `by ${creator.name}`, task.assignee && `for ${task.assignee.name}`]
          .filter(Boolean)
          .join(' · '),
        path: `/projects/${task.projectId}?task=${task.id}`,
      };
    });
  }

  @OnEvent(PROJECT_COMPLETED)
  async onProjectCompleted(project: { id: string; name: string; organizationId: string }) {
    await this.send(project.organizationId, async () => ({
      title: 'Project completed',
      text: project.name,
      path: `/projects/${project.id}`,
    }));
  }

  /** Saves the message as a job, if this studio wants it. */
  private async send(organizationId: string, build: () => Promise<Message>): Promise<void> {
    try {
      const connection = await this.prisma.slackConnection.findUnique({ where: { organizationId } });
      if (!connection?.isActive) return;
      // The connection stays saved, and works again with the next bigger plan.
      if (!(await this.plans.hasExtra(organizationId, Extra.SLACK))) return;
      await this.jobs.add<SlackJob>(SLACK_MESSAGE, [{ organizationId, message: await build() }]);
    } catch (err: any) {
      this.logger.error(`Slack message failed: ${err.message}`);
    }
  }

  private async deliver({ organizationId, message }: SlackJob, isFirstTry: boolean): Promise<void> {
    const connection = await this.prisma.slackConnection.findUnique({ where: { organizationId } });
    // It can be switched off since.
    if (!connection?.isActive) return;
    const error = await this.post(decrypt(connection.secretUrl), message);
    if (!error) {
      if (connection.failures > 0) {
        await this.prisma.slackConnection.updateMany({ where: { organizationId }, data: { failures: 0, lastError: null } });
      }
      return;
    }
    // Counts messages, not the tries of each.
    if (isFirstTry) await this.countFailure(organizationId, error);
    if (isWorthAnotherTry(error)) throw new Error(error);
  }

  private async countFailure(organizationId: string, error: string): Promise<void> {
    await this.prisma.slackConnection.updateMany({
      where: { organizationId },
      data: { failures: { increment: 1 }, lastError: error },
    });
    // Of several failures at the same time, only one switches it off and sends the email.
    const { count } = await this.prisma.slackConnection.updateMany({
      where: { organizationId, isActive: true, failures: { gte: MAX_FAILURES } },
      data: { isActive: false },
    });
    if (count > 0) await this.warn(organizationId, error);
  }

  /** Returns what went wrong, if anything. */
  private async post(url: string, { title, text, details, path }: Message): Promise<string | undefined> {
    const blocks = [
      { type: 'section', text: { type: 'mrkdwn', text: `*${title}*\n${escape(text)}` } },
      ...(details ? [{ type: 'context', elements: [{ type: 'mrkdwn', text: escape(details) }] }] : []),
      {
        type: 'actions',
        elements: [
          { type: 'button', text: { type: 'plain_text', text: 'Open' }, url: `${env.FRONTEND_URL}${path}` },
        ],
      },
    ];
    try {
      const response = await fetch(url, {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(10_000),
        headers: { 'content-type': 'application/json' },
        // The text is what a phone shows in its notification.
        body: JSON.stringify({ text: `${title}: ${escape(text)}`, blocks }),
      });
      return response.ok ? undefined : `error ${response.status}`;
    } catch {
      return 'no answer';
    }
  }

  private async warn(organizationId: string, error: string) {
    const people = await this.prisma.user.findMany({
      where: { organizationId, role: { in: [UserRole.OWNER, UserRole.ADMIN] } },
      select: { email: true },
    });
    const text = `Slack did not accept ${MAX_FAILURES} messages in a row (${error}), so the messages were switched off.\n\nConnect it again here:\n${env.FRONTEND_URL}/settings?tab=connections\n`;
    await this.mail.sendLater(people.map(({ email }) => email), 'Slack messages were switched off', text);
  }
}
