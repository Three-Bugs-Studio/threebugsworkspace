import { PrismaService } from '../prisma/prisma.service';
import { SHARED } from './rate-limit.storage';

/** How often this was called with this key in the given time, this call included. One statement, so none is missed. */
export async function countIn(prisma: PrismaService, key: string, time: number): Promise<number> {
  const now = new Date();
  const resetAt = new Date(now.getTime() + time);
  const [{ hits }] = await prisma.$queryRaw<{ hits: number }[]>`
    INSERT INTO "tb_rate_limits" AS stored ("key", "hits", "resetAt")
    VALUES (${SHARED + key}, 1, CAST(${resetAt.toISOString()} AS timestamp))
    ON CONFLICT ("key") DO UPDATE SET
      "hits" = CASE WHEN stored."resetAt" <= CAST(${now.toISOString()} AS timestamp) THEN 1 ELSE stored."hits" + 1 END,
      "resetAt" = CASE WHEN stored."resetAt" <= CAST(${now.toISOString()} AS timestamp) THEN EXCLUDED."resetAt" ELSE stored."resetAt" END
    RETURNING "hits"`;
  return hits;
}

/** True for the first call with this key in the given time. */
export const isFirstIn = async (prisma: PrismaService, key: string, time: number): Promise<boolean> =>
  (await countIn(prisma, key, time)) === 1;

/** Starts again from zero. */
export async function forgetCount(prisma: PrismaService, key: string): Promise<void> {
  await prisma.rateLimit.deleteMany({ where: { key: SHARED + key } });
}
