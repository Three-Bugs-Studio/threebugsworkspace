import { PrismaService } from '../prisma/prisma.service';
import { SHARED } from './rate-limit.storage';

/** True for the first call with this key in the given time. One statement, so of several at once only one is first. */
export async function isFirstIn(prisma: PrismaService, key: string, time: number): Promise<boolean> {
  const now = new Date();
  const resetAt = new Date(now.getTime() + time);
  const changed = await prisma.$executeRaw`
    INSERT INTO "tb_rate_limits" AS stored ("key", "hits", "resetAt")
    VALUES (${SHARED + key}, 1, CAST(${resetAt.toISOString()} AS timestamp))
    ON CONFLICT ("key") DO UPDATE SET "resetAt" = EXCLUDED."resetAt"
    WHERE stored."resetAt" <= CAST(${now.toISOString()} AS timestamp)`;
  return changed > 0;
}
