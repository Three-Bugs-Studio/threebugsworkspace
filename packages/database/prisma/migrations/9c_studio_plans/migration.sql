-- The plan each studio pays for. Everyone starts on the free one.
CREATE TYPE "Plan" AS ENUM ('FREE', 'STARTER', 'PRO', 'UNLIMITED');
ALTER TABLE "tb_organizations" ADD COLUMN "plan" "Plan" NOT NULL DEFAULT 'FREE';
