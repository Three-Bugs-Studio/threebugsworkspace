import { z } from 'zod';
import { ProjectStatus } from '@threebugs/types';

export const projectSchema = z.object({
  name: z.string().trim().min(2, 'Project name must be at least 2 characters').max(100),
  description: z.string().trim(),
  status: z.nativeEnum(ProjectStatus).optional(),
});

export type ProjectSchemaInput = z.infer<typeof projectSchema>;
