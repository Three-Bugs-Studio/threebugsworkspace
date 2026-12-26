import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { ThrottlerStorage, ThrottlerStorageService } from '@nestjs/throttler';
import { PrismaService } from '../prisma/prisma.service';

/** Marks a limit that all servers count together, such as the one for logins. */
export const SHARED = 'shared:';
const CLEAN_EVERY = 15 * 60_000;

type Count = Awaited<ReturnType<ThrottlerStorage['increment']>>;

/**
 * Counts requests. The strict limits live in the database, so a restart or a second server does not reset them.
 * The general one stays in memory: it only protects one server from too much work.
 */
@Injectable()
export class RateLimitStorage implements ThrottlerStorage, OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(RateLimitStorage.name);
  private readonly memory = new ThrottlerStorageService();
  private timer?: NodeJS.Timeout;

  constructor(private readonly prisma: PrismaService) {}

  onApplicationBootstrap() {
    this.timer = setInterval(() => this.clean(), CLEAN_EVERY);
    this.clean();
  }

  onModuleDestroy() {
    clearInterval(this.timer);
    this.memory.onApplicationShutdown();
  }

  increment(key: string, ttl: number, limit: number, blockDuration: number, throttlerName: string): Promise<Count> {
    return key.startsWith(SHARED)
      ? this.countTogether(key, ttl, limit, blockDuration)
      : this.memory.increment(key, ttl, limit, blockDuration, throttlerName);
  }

  /** One statement, so that two requests at the same time never read the same number. */
  private async countTogether(key: string, ttl: number, limit: number, blockDuration: number): Promise<Count> {
    const now = Date.now();
    const at = (time: number) => new Date(time).toISOString();
    const [{ hits, resetAt }] = await this.prisma.$queryRaw<{ hits: number; resetAt: Date }[]>`
      INSERT INTO "tb_rate_limits" AS stored ("key", "hits", "resetAt")
      VALUES (${key}, 1, CAST(${at(now + ttl)} AS timestamp))
      ON CONFLICT ("key") DO UPDATE SET
        "hits" = CASE WHEN stored."resetAt" <= CAST(${at(now)} AS timestamp) THEN 1 ELSE stored."hits" + 1 END,
        "resetAt" = CASE
          WHEN stored."resetAt" <= CAST(${at(now)} AS timestamp) THEN EXCLUDED."resetAt"
          -- The first one too many starts the time in which everything is refused.
          WHEN stored."hits" = ${limit} THEN CAST(${at(now + blockDuration)} AS timestamp)
          ELSE stored."resetAt"
        END
      RETURNING "hits", "resetAt"`;
    const seconds = Math.max(Math.ceil((resetAt.getTime() - now) / 1000), 0);
    const isBlocked = hits > limit;
    return { totalHits: hits, timeToExpire: seconds, isBlocked, timeToBlockExpire: isBlocked ? seconds : 0 };
  }

  private clean(): void {
    this.prisma.rateLimit
      .deleteMany({ where: { resetAt: { lt: new Date() } } })
      .catch((err) => this.logger.error(`Could not delete old limits: ${err.message}`));
  }
}
