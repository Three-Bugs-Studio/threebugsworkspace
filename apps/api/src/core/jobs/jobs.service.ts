import { Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { createHash } from 'crypto';
import { setTimeout as wait } from 'timers/promises';
import { Job, Prisma } from '@threebugs/database';
import { env } from '../env';
import { PrismaService } from '../prisma/prisma.service';
import { decrypt, encrypt } from '../secret';
import { KEPT_FOR, nextTry, TAKEN_FOR, TRY_LIMIT } from './job-times';

/** Jobs that one server works on at the same time. */
const BATCH = 5;
/** Finds work that another server left behind. Rare, because each look keeps the database awake. */
const LOOK_EVERY = 15 * 60_000;
/** Says which secret locked a job, without giving it away. */
const KEY_ID = createHash('sha256').update(`job key ${env.JWT_SECRET}`).digest('hex').slice(0, 16);

type Work<T> = (content: T, tries: { isFirst: boolean; isLast: boolean }) => Promise<void>;

/** The time as the database stores it. One clock for saving and for looking. */
const toSql = (date: Date) => Prisma.sql`CAST(${date.toISOString()} AS timestamp)`;

/** Does work that must not get lost: saved first, tried several times, and never by two servers at once. */
@Injectable()
export class JobsService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(JobsService.name);
  private readonly works = new Map<string, Work<any>>();
  private lookTimer?: NodeJS.Timeout;
  private retryTimer?: NodeJS.Timeout;
  private working?: Promise<void>;
  private hasNews = false;
  private isStopping = false;

  constructor(private readonly prisma: PrismaService) {}

  onApplicationBootstrap() {
    this.lookTimer = setInterval(() => this.lookAround(), LOOK_EVERY);
    this.lookAround();
  }

  /** Runs after the last request is answered, and lets the current work finish. */
  async onApplicationShutdown() {
    this.isStopping = true;
    clearInterval(this.lookTimer);
    clearTimeout(this.retryTimer);
    await this.working;
  }

  /** Says how a kind of job is done. When the work throws, the job is tried again later. */
  define<T>(kind: string, work: Work<T>): void {
    this.works.set(kind, work);
  }

  /** Saves the jobs and starts at once. The change they belong to is already saved, so it must not look like it failed. */
  async add<T>(kind: string, contents: T[]): Promise<void> {
    try {
      await this.save(this.prisma, kind, contents);
    } catch (err: any) {
      this.logger.error(`Could not save ${contents.length} jobs (${kind}): ${err.message}`);
    }
    this.start();
  }

  /** Saves the jobs in the same step as a change. Call start() after that step. */
  async save<T>(db: Prisma.TransactionClient, kind: string, contents: T[]): Promise<void> {
    const nextTryAt = new Date();
    await db.job.createMany({
      data: contents.map((content) => ({ kind, content: encrypt(JSON.stringify(content)), keyId: KEY_ID, nextTryAt })),
    });
  }

  /** Does all jobs that are due, without keeping the caller waiting. */
  start(): void {
    this.hasNews = true;
    if (this.working || this.isStopping) return;
    this.working = this.workOff()
      .catch((err) => this.logger.error(`Jobs stopped, the next look starts them again: ${err.message}`))
      .then(() => {
        this.working = undefined;
        // Something can arrive between the last look and this line.
        if (this.hasNews) this.start();
      });
  }

  private lookAround(): void {
    this.prisma.job
      .deleteMany({ where: { createdAt: { lt: new Date(Date.now() - KEPT_FOR) } } })
      .catch((err) => this.logger.error(`Could not delete old jobs: ${err.message}`));
    this.start();
  }

  private async workOff(): Promise<void> {
    this.hasNews = false;
    let jobs: Job[];
    while (!this.isStopping && (jobs = await this.take()).length > 0) {
      await Promise.all(jobs.map((job) => this.run(job)));
    }
    await this.setRetryTimer();
  }

  /** Moving the date is what takes a job. If this server dies, the job is due again after that time. */
  private take(): Promise<Job[]> {
    const now = new Date();
    return this.prisma.$queryRaw<Job[]>`
      UPDATE "tb_jobs" SET "tries" = "tries" + 1, "nextTryAt" = ${toSql(new Date(now.getTime() + TAKEN_FOR))}
      WHERE "id" IN (
        SELECT "id" FROM "tb_jobs"
        WHERE "failedAt" IS NULL AND "keyId" = ${KEY_ID} AND "nextTryAt" <= ${toSql(now)}
        ORDER BY "nextTryAt" LIMIT ${BATCH} FOR UPDATE SKIP LOCKED
      )
      RETURNING *`;
  }

  private async run({ id, kind, content, tries }: Job): Promise<void> {
    const retryAt = nextTry(tries, new Date());
    try {
      const work = this.works.get(kind);
      if (!work) throw new Error('This server does not know this kind of job');
      await Promise.race([
        work(JSON.parse(decrypt(content)), { isFirst: tries === 1, isLast: !retryAt }),
        wait(TRY_LIMIT, undefined, { ref: false }).then(() => {
          throw new Error('It took too long');
        }),
      ]);
      await this.prisma.job.deleteMany({ where: { id } });
    } catch (err: any) {
      // The reason can name a mailbox, so it stays in the database and out of the log.
      const lastError = String(err.message).slice(0, 300);
      await this.prisma.job.updateMany({
        where: { id },
        data: retryAt ? { nextTryAt: nextTry(tries, new Date())!, lastError } : { failedAt: new Date(), lastError },
      });
      const reason = err.code ?? err.name;
      if (retryAt) this.logger.warn(`Job ${id} (${kind}) failed, try ${tries}: ${reason}`);
      else this.logger.error(`Job ${id} (${kind}) failed for good: ${reason}`);
    }
  }

  /** Only while a job waits. Without one, nothing keeps the database awake. */
  private async setRetryTimer(): Promise<void> {
    clearTimeout(this.retryTimer);
    if (this.isStopping) return;
    const next = await this.prisma.job.findFirst({
      where: { failedAt: null, keyId: KEY_ID },
      orderBy: { nextTryAt: 'asc' },
      select: { nextTryAt: true },
    });
    if (!next) return;
    const delay = Math.max(next.nextTryAt.getTime() - Date.now(), 0);
    // The regular look finds the ones further away.
    if (delay < LOOK_EVERY) this.retryTimer = setTimeout(() => this.start(), delay);
  }
}
