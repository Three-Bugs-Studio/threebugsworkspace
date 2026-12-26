import { Injectable } from '@nestjs/common';
import { Request } from 'express';
import { PrismaService } from '../../core/prisma/prisma.service';
import { isFirstIn } from '../../core/rate-limit';
import { AuditService } from './audit.service';

const HOUR = 60 * 60 * 1000;

export type LoginWay = 'password' | 'Google' | 'GitHub' | 'company login';
/** Where a login came from. */
export type Visit = Pick<Request, 'ip' | 'method' | 'originalUrl'>;

interface Person {
  id: string;
  email: string;
  organizationId?: string | null;
}

/** Writes who logged in to a studio, and who tried. */
@Injectable()
export class LoginLogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async succeeded(person: Person, way: LoginWay, visit: Visit): Promise<void> {
    await this.audit.attempt(() => this.write(person, 'login', { way: { to: way } }, visit));
  }

  /** Once an hour for each account, so that somebody who guesses cannot fill the log. */
  async failed(person: Person, visit: Visit): Promise<void> {
    await this.audit.attempt(async () => {
      if (!person.organizationId || !(await isFirstIn(this.prisma, `failed-login:${person.id}`, HOUR))) return;
      await this.write(person, 'failedLogin', {}, visit);
    });
  }

  private async write({ id, email, organizationId }: Person, action: string, changes: object, visit: Visit) {
    if (!organizationId) return;
    await this.audit.record({
      organizationId,
      actorId: id,
      actorEmail: email,
      ip: visit.ip,
      method: visit.method,
      // What follows the question mark can hold a code of Google or GitHub.
      path: visit.originalUrl.split('?')[0],
      action,
      changes,
    });
  }
}
