-- Work that must survive a restart, and the login limit for all servers together.
-- CreateTable
CREATE TABLE "tb_jobs" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "keyId" TEXT NOT NULL,
    "tries" INTEGER NOT NULL DEFAULT 0,
    "nextTryAt" TIMESTAMP(3) NOT NULL,
    "failedAt" TIMESTAMP(3),
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tb_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tb_rate_limits" (
    "key" TEXT NOT NULL,
    "hits" INTEGER NOT NULL,
    "resetAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tb_rate_limits_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE INDEX "tb_jobs_nextTryAt_idx" ON "tb_jobs"("nextTryAt");

-- CreateIndex
CREATE INDEX "tb_rate_limits_resetAt_idx" ON "tb_rate_limits"("resetAt");

