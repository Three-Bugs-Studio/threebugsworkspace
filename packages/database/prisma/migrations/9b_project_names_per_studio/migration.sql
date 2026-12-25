-- A project name is unique within its studio, no longer across all studios.
DROP INDEX "tb_projects_slug_key";
CREATE UNIQUE INDEX "tb_projects_organizationId_slug_key" ON "tb_projects"("organizationId", "slug");
