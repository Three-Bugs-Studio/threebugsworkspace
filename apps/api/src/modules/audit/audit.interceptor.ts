import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { from, mergeMap, Observable, switchMap } from 'rxjs';
import { JwtPayload } from '@threebugs/types';
import { PrismaService } from '../../core/prisma/prisma.service';
import { auditChanges } from './audit-changes';
import { AuditService } from './audit.service';
import { SKIP_AUDIT_KEY } from './skip-audit.decorator';

type Actor = Pick<JwtPayload, 'email' | 'organizationId'> & { id: string };

/** Addresses that end like this are about the own studio, so they need no id. */
const OF_STUDIO = ['settings', 'policies', 'sso'] as const;

/** Writes every successful change to the audit log. */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly reflector: Reflector,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<Request & { user?: JwtPayload }>();
    const isSkipped = this.reflector.get<boolean>(SKIP_AUDIT_KEY, context.getHandler());
    if (request.method === 'GET' || isSkipped) {
      return next.handle();
    }

    const target = this.findTarget(request);
    // shortcut: the record is read before and after the request, so two edits of the same record in the same
    // instant can show up in one entry. Log inside each transaction when that matters.
    return from(this.load(target)).pipe(
      switchMap((before) =>
        next.handle().pipe(
          mergeMap(async (result) => {
            await this.audit.attempt(async () => {
              // Logging in and accepting an invitation start without a user.
              const actor: Actor | undefined =
                request.user?.organizationId ? { ...request.user, id: request.user.sub } : result?.user;
              if (!actor?.organizationId) return;
              const after = await this.load(target && { ...target, id: target.id ?? result?.id });
              await this.audit.record({
                organizationId: actor.organizationId,
                actorId: actor.id,
                actorEmail: actor.email,
                ip: request.ip,
                method: request.method,
                path: request.originalUrl.split('?')[0],
                action: context.getHandler().name,
                changes: auditChanges(before, before || after ? after : request.body),
              });
            });
            return result;
          }),
        ),
      ),
    );
  }

  /** The record that the URL is about, such as the comment in /projects/:projectId/tasks/:taskId/comments/:id. */
  private findTarget(request: Request & { user?: JwtPayload }) {
    const route = (request.route.path as string).split('/');
    const path = request.path.split('/');
    // The own profile has no id in its URL. With the old name in the log, deleting the account finds it everywhere.
    if (route.at(-1) === 'me') return { loader: 'me' as const, id: request.user?.sub };
    const ofStudio = OF_STUDIO.find((word) => word === route.at(-1));
    if (ofStudio) return { loader: ofStudio, id: request.user?.organizationId ?? undefined };
    for (let i = route.length - 1; i >= 0; i--) {
      if (route[i] in this.loaders) {
        return {
          loader: route[i] as keyof typeof this.loaders,
          id: route[i + 1]?.startsWith(':') ? decodeURIComponent(path[i + 1]) : undefined,
        };
      }
    }
    return undefined;
  }

  private async load(target?: { loader: keyof AuditInterceptor['loaders']; id?: string }): Promise<object | null> {
    return target?.id ? this.loaders[target.loader](target.id) : null;
  }

  private readonly loaders = {
    me: (id: string) =>
      this.prisma.user.findUnique({
        where: { id },
        select: { name: true, timezone: true, mutedNotifications: true, emailNotifications: true, dueReminders: true },
      }),
    settings: (id: string) =>
      this.prisma.organization.findUnique({
        where: { id },
        select: { name: true, locale: true, currency: true, timezone: true, weekStartsOn: true },
      }),
    policies: (id: string) =>
      this.prisma.organization.findUnique({ where: { id }, select: { sessionDays: true, emailDomains: true, requireTwoFactor: true } }),
    sso: (id: string) => this.prisma.ssoConnection.findUnique({ where: { organizationId: id } }),
    projects: (id: string) => this.prisma.project.findUnique({ where: { id } }),
    tasks: (id: string) =>
      this.prisma.task.findUnique({
        where: { id },
        include: {
          labels: { select: { name: true }, orderBy: { name: 'asc' } },
          dependencies: { select: { dependsOnTaskId: true }, orderBy: { createdAt: 'asc' } },
        },
      }),
    comments: (id: string) => this.prisma.taskComment.findUnique({ where: { id } }),
    'recurring-tasks': (id: string) => this.prisma.recurringTask.findUnique({ where: { id } }),
    tickets: (id: string) => this.prisma.ticket.findUnique({ where: { id } }),
    ideas: (id: string) => this.prisma.idea.findUnique({ where: { id } }),
    labels: (id: string) => this.prisma.label.findUnique({ where: { id } }),
    members: (id: string) =>
      this.prisma.user.findUnique({
        where: { id },
        select: {
          email: true,
          role: true,
          organizationId: true,
          clientProjects: { select: { projectId: true }, orderBy: { projectId: 'asc' } },
        },
      }),
    invitations: (id: string) => this.prisma.organizationInvitation.findUnique({ where: { id } }),
  };
}
