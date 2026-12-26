-- Turns the only studio of the database into a big one: 100 projects and 5,000 tasks.
-- The first project has 500 of them, the other 99 share the rest.
UPDATE "tb_organizations" SET "plan" = 'UNLIMITED';

INSERT INTO "tb_projects" ("id", "name", "slug", "organizationId", "workspaceId", "lastTaskNumber", "createdAt", "updatedAt")
SELECT 'project-' || n, 'Project ' || n, 'project-' || n, "organizationId", "workspaceId", 500, now() - n * interval '1 day', now()
FROM "tb_users", generate_series(1, 100) n;

INSERT INTO "tb_tasks" ("id", "number", "title", "description", "status", "position", "organizationId", "workspaceId", "projectId",
  "creatorId", "assigneeId", "dueDate", "completedAt", "createdAt", "updatedAt")
SELECT 'task-' || n, n, 'Task ' || n || ' with a title of usual length', repeat('What to do, and why. ', 8),
  (ARRAY['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE'])[n % 4 + 1]::"TaskStatus", n, "organizationId", "workspaceId",
  'project-' || CASE WHEN n <= 500 THEN 1 ELSE n % 99 + 2 END,
  "id", "id", now() + (n % 60 - 30) * interval '1 day', CASE WHEN n % 4 = 3 THEN now() - n % 60 * interval '1 day' END,
  now() - interval '60 days', now()
FROM "tb_users", generate_series(1, 5000) n;

ANALYZE;
