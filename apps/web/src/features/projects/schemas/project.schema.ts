import { z } from 'zod';

export const createProjectSchema = z.object({
  name: z.string().min(2, 'Project name must be at least 2 characters').max(100),
  description: z.string().optional(),
  organizationId: z.string().uuid('Invalid Organization ID'),
  workspaceId: z.string().uuid('Invalid Workspace ID'),
});

export type CreateProjectSchemaInput = z.infer<typeof createProjectSchema>;
