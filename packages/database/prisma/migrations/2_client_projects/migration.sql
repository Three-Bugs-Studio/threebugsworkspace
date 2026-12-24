-- AlterTable
ALTER TABLE "tb_organization_invitations" ADD COLUMN     "projectIds" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateTable
CREATE TABLE "tb_project_clients" (
    "projectId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "tb_project_clients_pkey" PRIMARY KEY ("projectId","userId")
);

-- CreateIndex
CREATE INDEX "tb_project_clients_userId_idx" ON "tb_project_clients"("userId");

-- AddForeignKey
ALTER TABLE "tb_project_clients" ADD CONSTRAINT "tb_project_clients_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "tb_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tb_project_clients" ADD CONSTRAINT "tb_project_clients_userId_fkey" FOREIGN KEY ("userId") REFERENCES "tb_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

