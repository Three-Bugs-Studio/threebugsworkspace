import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { PrismaService } from '../../core/prisma/prisma.service';
import { TenantContext } from '@threebugs/types';

declare global {
  namespace Express {
    interface Request {
      tenant?: TenantContext;
    }
  }
}

@Injectable()
export class TenantIsolationMiddleware implements NestMiddleware {
  constructor(private prisma: PrismaService) {}

  async use(req: Request, res: Response, next: NextFunction) {
    const orgIdHeader = req.headers['x-organization-id'] as string;
    const wsIdHeader = req.headers['x-workspace-id'] as string;
    const host = req.headers.host?.split(':')[0];

    let organizationId: string | undefined = orgIdHeader;
    let workspaceId: string | undefined = wsIdHeader;

    if (!organizationId && host && host !== 'localhost') {
      const customDomain = await this.prisma.customDomain.findFirst({
        where: { domain: host.toLowerCase(), isVerified: true },
      });
      if (customDomain) {
        organizationId = customDomain.organizationId;
      }
    }

    if (organizationId) {
      const org = await this.prisma.organization.findUnique({
        where: { id: organizationId },
        include: { workspaces: true },
      });

      if (org) {
        const resolvedWs = workspaceId
          ? org.workspaces.find((w) => w.id === workspaceId)
          : org.workspaces[0];

        req.tenant = {
          organizationId: org.id,
          workspaceId: resolvedWs?.id || null,
          organizationName: org.name,
          workspaceName: resolvedWs?.name,
        };
      }
    }

    next();
  }
}
