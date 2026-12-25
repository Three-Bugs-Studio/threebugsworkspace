'use client';

import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ProjectDto, ProjectStatus } from '@threebugs/types';
import { Button, Dialog, ErrorMessage, Field, inputStyles, toast } from '@threebugs/ui';
import { projectSchema, ProjectSchemaInput } from '../schemas/project.schema';
import { useSaveProject } from '../hooks/use-projects';
import { STATUS_LABELS } from './status-badge';

interface ProjectDialogProps {
  /** The project to edit. Leave out to create one. */
  project?: ProjectDto;
  onClose: () => void;
  onSaved?: (project: ProjectDto) => void;
}

export function ProjectDialog({ project, onClose, onSaved }: ProjectDialogProps) {
  const save = useSaveProject(project?.id);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ProjectSchemaInput>({
    resolver: zodResolver(projectSchema),
    defaultValues: {
      name: project?.name ?? '',
      description: project?.description ?? '',
      status: project?.status,
    },
  });

  const onSubmit = (data: ProjectSchemaInput) => {
    save.mutate(data, {
      onSuccess: (saved) => {
        onClose();
        toast(project ? 'Project saved' : 'Project created');
        onSaved?.(saved);
      },
    });
  };

  return (
    <Dialog title={project ? 'Edit project' : 'New project'} onClose={onClose}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <Field label="Name" error={errors.name?.message}>
          <input {...register('name')} className={inputStyles} placeholder="Website redesign" />
        </Field>
        <Field label="Description" error={errors.description?.message}>
          <textarea {...register('description')} className={inputStyles} rows={3} />
        </Field>
        {project && (
          <Field label="Status">
            <select {...register('status')} className={inputStyles}>
              {Object.values(ProjectStatus).map((status) => (
                <option key={status} value={status}>
                  {STATUS_LABELS[status]}
                </option>
              ))}
            </select>
          </Field>
        )}
        <ErrorMessage error={save.error} />
        <div className="flex justify-end gap-3">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={save.isPending}>
            Save
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
