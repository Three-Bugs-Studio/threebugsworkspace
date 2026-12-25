'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus } from 'lucide-react';
import { Button } from '@threebugs/ui';
import { useCanEdit } from '@/features/auth';
import { ProjectDialog } from './project-dialog';

export function NewProjectButton() {
  const router = useRouter();
  const canEdit = useCanEdit();
  const [isOpen, setIsOpen] = useState(false);

  if (!canEdit) return null;

  return (
    <>
      <Button type="button" onClick={() => setIsOpen(true)}>
        <Plus aria-hidden className="h-4 w-4" />
        New project
      </Button>
      {isOpen && (
        <ProjectDialog
          onClose={() => setIsOpen(false)}
          onSaved={(project) => router.push(`/projects/${project.id}`)}
        />
      )}
    </>
  );
}
