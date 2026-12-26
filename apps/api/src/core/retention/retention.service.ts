import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { Prisma } from '@threebugs/database';
import { PrismaService } from '../prisma/prisma.service';

const EVERY = 24 * 60 * 60 * 1000;
/** Small, so that a big table does not block the app. */
const PORTION = 1000;
/** All dates are saved in UTC. */
const NOW = Prisma.sql`(now() AT TIME ZONE 'UTC')`;

/** What is deleted by age. The privacy page names the same times. The database protects the log for 12 months itself. */
const RULES = [
  { table: 'tb_audit_logs', isOld: Prisma.sql`"createdAt" < ${NOW} - interval '12 months'` },
  { table: 'tb_notifications', isOld: Prisma.sql`"createdAt" < ${NOW} - interval '90 days'` },
  {
    table: 'tb_organization_invitations',
    isOld: Prisma.sql`"expiresAt" < ${NOW} - interval '30 days'
      OR ("status" <> 'PENDING' AND "updatedAt" < ${NOW} - interval '30 days')`,
  },
  { table: 'tb_refresh_tokens', isOld: Prisma.sql`"expiresAt" < ${NOW}` },
  { table: 'tb_account_tokens', isOld: Prisma.sql`"expiresAt" < ${NOW}` },
];

/** Deletes old personal data once a day. Work, such as tasks and chat, is never deleted by age. */
@Injectable()
export class RetentionService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(RetentionService.name);
  private timer?: NodeJS.Timeout;

  constructor(private readonly prisma: PrismaService) {}

  onApplicationBootstrap() {
    this.timer = setInterval(() => this.cleanAll(), EVERY);
    void this.cleanAll();
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  private async cleanAll(): Promise<void> {
    for (const { table, isOld } of RULES) {
      try {
        const count = await this.clean(Prisma.raw(`"${table}"`), isOld);
        if (count > 0) this.logger.log(`Deleted ${count} old rows of ${table}`);
      } catch (err: any) {
        // The other tables still get their turn, and this one again tomorrow.
        this.logger.error(`Could not delete old rows of ${table}: ${err.message}`);
      }
    }
  }

  private async clean(table: Prisma.Sql, isOld: Prisma.Sql): Promise<number> {
    let total = 0;
    let count: number;
    do {
      count = await this.prisma.$executeRaw`
        DELETE FROM ${table} WHERE "id" IN (SELECT "id" FROM ${table} WHERE ${isOld} LIMIT ${PORTION})`;
      total += count;
    } while (count === PORTION);
    return total;
  }
}
