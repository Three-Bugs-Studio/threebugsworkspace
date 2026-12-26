import { z } from 'zod';
import { ProjectStatus } from '@threebugs/types';

export const projectSchema = z.object({
  name: z.string().trim().min(2, 'Project name must be at least 2 characters').max(200, 'Project name can have at most 200 characters'),
  description: z.string().trim().max(10_000, 'Description can have at most 10,000 characters'),
  status: z.nativeEnum(ProjectStatus).optional(),
});

export type ProjectSchemaInput = z.infer<typeof projectSchema>;
