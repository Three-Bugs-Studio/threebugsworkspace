import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { TaskStatus } from '@threebugs/types';
import { env } from '../../core/env';
import { isWorthAnotherTry, JobsService } from '../../core/jobs';
import { PrismaService } from '../../core/prisma/prisma.service';
import { decrypt } from '../../core/secret';
import { COMMENT_CREATED } from '../tasks/comments.service';
import { TasksGateway } from '../tasks/tasks.gateway';
import { TasksService } from '../tasks/tasks.service';
import { findClosed, findMentioned } from './references';
import { ConnectedProject, TaskLogService } from './task-log.service';

/** Invisible on GitHub. Marks our own comments, so that they do not come back as new ones. */
const MARKER = '<!-- three-bugs-workspace -->';

const GITHUB_COMMENT = 'github-comment';

interface CommentJob {
  projectId: string;
  taskId: string;
  number: number;
  body: string;
}

interface GithubItem {
  number: number;
  title: string;
  body: string | null;
  html_url: string;
}

@Injectable()
export class GithubService {
  private readonly logger = new Logger(GithubService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly tasks: TasksService,
    private readonly log: TaskLogService,
    private readonly gateway: TasksGateway,
    private readonly jobs: JobsService,
  ) {
    jobs.define<CommentJob>(GITHUB_COMMENT, (job, { isLast }) => this.sendComment(job, isLast));
  }

  async receive(
    { repository, createdById, project }: { repository: string | null; createdById: string; project: ConnectedProject },
    event: string,
    payload: any,
  ): Promise<void> {
    if (payload.repository?.full_name?.toLowerCase() !== repository?.toLowerCase()) return;
    const key = payload.action ? `${event}.${payload.action}` : event;
    switch (key) {
      case 'push':
        return this.onPush(project, payload);
      case 'issues.opened':
        return this.onIssueOpened(project, createdById, payload.issue);
      case 'issues.closed':
        return this.moveLinked(project, payload.issue.number, TaskStatus.DONE);
      case 'issues.reopened':
        return this.moveLinked(project, payload.issue.number, TaskStatus.TODO);
      case 'pull_request.opened':
      case 'pull_request.edited':
      case 'pull_request.reopened':
      case 'pull_request.closed':
        return this.onPullRequest(project, payload);
      case 'issue_comment.created':
      case 'pull_request_review_comment.created':
        return this.onComment(project, event, (payload.issue ?? payload.pull_request).number, payload.comment);
    }
  }

  private async onPush(project: ConnectedProject, payload: any) {
    const isMain = payload.ref === `refs/heads/${payload.repository.default_branch}`;
    for (const { id, message, url } of payload.commits ?? []) {
      const closed = isMain ? findClosed(message) : [];
      for (const task of await this.log.findByNumbers(project, findMentioned(message))) {
        const isNew = await this.log.add(project, task.id, 'commit', `${id.slice(0, 7)} ${message.split('\n')[0]}`, url);
        if (closed.includes(task.number)) {
          await this.log.setStatus(project, task, TaskStatus.DONE);
        } else if (isNew && task.status === TaskStatus.TODO) {
          await this.log.setStatus(project, task, TaskStatus.IN_PROGRESS);
        }
      }
    }
  }

  private async onIssueOpened(project: ConnectedProject, createdById: string, issue: GithubItem) {
    if ((await this.findLinked(project, issue.number)).length > 0) return;
    const task = await this.tasks.createTask(project.organizationId, project.id, createdById, {
      title: issue.title.slice(0, 200),
      description: issue.body?.slice(0, 10_000) || undefined,
      // Anyone can open an issue in a public repository. The team decides what clients see.
      isInternal: true,
    });
    await this.link(project, task.id, issue.number);
    await this.log.add(project, task.id, 'issue', `#${issue.number} ${issue.title}`, issue.html_url);
  }

  private async onPullRequest(project: ConnectedProject, payload: any) {
    const { number, title, body, html_url, head, base, merged }: any = payload.pull_request;
    const text = `${title}\n${body ?? ''}`;
    const isMerged = merged && base.ref === payload.repository.default_branch;
    const closed = isMerged ? findClosed(text) : [];
    for (const task of await this.log.findByNumbers(project, findMentioned(`${text}\n${head.ref}`))) {
      await this.link(project, task.id, number);
      await this.log.add(project, task.id, 'pull request', `#${number}${merged ? ' merged' : ''}`, html_url);
      if (closed.includes(task.number)) await this.log.setStatus(project, task, TaskStatus.DONE);
    }
  }

  private async onComment(project: ConnectedProject, event: string, number: number, comment: any) {
    if (comment.user?.type === 'Bot' || comment.body.includes(MARKER)) return;
    const links = await this.findLinked(project, number);
    if (links.length === 0) return;
    await this.prisma.taskComment.createMany({
      data: links.map(({ taskId }) => ({
        taskId,
        githubAuthor: comment.user?.login ?? 'someone',
        // Comments on the code have their own numbers.
        githubId: `${event}:${comment.id}`,
        body: comment.body,
      })),
      skipDuplicates: true,
    });
    this.gateway.emitTasksChanged(project.id);
  }

  private async moveLinked(project: ConnectedProject, number: number, status: TaskStatus) {
    for (const { task } of await this.findLinked(project, number)) await this.log.setStatus(project, task, status);
  }

  private findLinked(project: ConnectedProject, number: number) {
    return this.prisma.githubLink.findMany({
      where: { projectId: project.id, number },
      include: { task: { select: { id: true, status: true } } },
    });
  }

  private async link(project: ConnectedProject, taskId: string, number: number) {
    await this.prisma.githubLink.createMany({
      data: { projectId: project.id, taskId, number },
      skipDuplicates: true,
    });
  }

  /** Comments of the team also go to the issues and pull requests of the task. */
  @OnEvent(COMMENT_CREATED)
  async onTeamComment({ taskId, author, body }: { taskId: string; author?: string; body: string }) {
    try {
      const links = await this.prisma.githubLink.findMany({ where: { taskId } });
      const text = `**${author}** in Three Bugs Workspace:\n\n${body}\n\n${MARKER}`;
      const jobs = links.map(({ projectId, number }) => ({ projectId, taskId, number, body: text }));
      if (jobs.length > 0) await this.jobs.add<CommentJob>(GITHUB_COMMENT, jobs);
    } catch (err: any) {
      this.logger.error(`Comment for GitHub failed: ${err.message}`);
    }
  }

  private async sendComment({ projectId, taskId, number, body }: CommentJob, isLastTry: boolean): Promise<void> {
    const connection = await this.prisma.projectConnection.findUnique({
      where: { projectId_provider: { projectId, provider: 'GITHUB' } },
      include: { project: { select: { id: true, organizationId: true } } },
    });
    if (!connection?.token) return;
    const error = await this.post(`/repos/${connection.repository}/issues/${number}/comments`, decrypt(connection.token), { body });
    if (!error) return;
    if (isWorthAnotherTry(error) && !isLastTry) throw new Error(error);
    // The team sees it in the history of the task.
    await this.log.add(connection.project, taskId, 'note', `A comment did not reach GitHub #${number} (${error})`);
  }

  /** Returns what went wrong, if anything. */
  private async post(path: string, token: string, body: object): Promise<string | undefined> {
    try {
      const response = await fetch(`${env.GITHUB_API_URL}${path}`, {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(10_000),
        headers: {
          authorization: `Bearer ${token}`,
          accept: 'application/vnd.github+json',
          'content-type': 'application/json',
          'user-agent': 'three-bugs-workspace',
        },
        body: JSON.stringify(body),
      });
      return response.ok ? undefined : `error ${response.status}`;
    } catch {
      return 'no answer';
    }
  }
}
