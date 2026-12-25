'use client';

import React, { useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Button, buttonStyles, cn, Dialog, ErrorMessage, Field, inputStyles } from '@threebugs/ui';
import { useProjects } from '@/features/projects';
import { canCapture, captureScreen, readPicture } from '../capture-screen';
import { useCreateTicket } from '../hooks/use-tickets';
import { PictureEditor } from './picture-editor';

interface NewTicketDialogProps {
  onClose: () => void;
  onCreated: (ticket: { id: string; pictureError?: Error }) => void;
}

export function NewTicketDialog({ onClose, onCreated }: NewTicketDialogProps) {
  // shortcut: offers the 100 newest projects, add a search when a studio has more.
  const projects = useProjects({ limit: 100 });
  const create = useCreateTicket();
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [projectId, setProjectId] = useState('');
  const canvas = useRef<HTMLCanvasElement>(null);
  const picture = useMutation({ mutationFn: (file?: File) => (file ? readPicture(file) : captureScreen()) });

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const image = picture.data
      ? await new Promise<Blob | null>((resolve) => canvas.current!.toBlob(resolve, 'image/jpeg', 0.85))
      : null;
    create.mutate(
      {
        subject,
        body,
        projectId: projectId || undefined,
        viewport: `${window.innerWidth}x${window.innerHeight}`,
        picture: image ?? undefined,
      },
      { onSuccess: onCreated },
    );
  };

  return (
    <Dialog title="New ticket" isWide onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="What is it about?">
          <input
            required
            pattern=".*\S.*"
            title="Write a few words"
            maxLength={200}
            value={subject}
            onChange={(event) => setSubject(event.target.value)}
            className={inputStyles}
          />
        </Field>
        <Field label="Project">
          <select value={projectId} onChange={(event) => setProjectId(event.target.value)} className={inputStyles}>
            <option value="">No project</option>
            {projects.data?.data.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="What happened, or what do you need?">
          <textarea
            required
            rows={5}
            maxLength={5000}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            className={inputStyles}
          />
        </Field>

        {picture.data ? (
          <PictureEditor picture={picture.data} canvasRef={canvas} onRemove={picture.reset} />
        ) : (
          <div className="flex flex-wrap gap-2">
            {canCapture() && (
              <Button type="button" variant="secondary" size="sm" onClick={() => picture.mutate(undefined)}>
                Take a screenshot
              </Button>
            )}
            <label className={cn(buttonStyles('secondary', 'sm'), 'cursor-pointer focus-within:border-brand-orange focus-within:ring-1 focus-within:ring-brand-orange')}>
              Choose a picture
              <input
                type="file"
                accept="image/*"
                onChange={({ target }) => {
                  if (target.files?.[0]) picture.mutate(target.files[0]);
                  target.value = '';
                }}
                className="sr-only"
              />
            </label>
          </div>
        )}

        <ErrorMessage error={picture.error ?? create.error} />
        <p className="text-xs text-text-muted">
          The studio also sees which browser you use and the size of its window.
        </p>
        <div className="flex justify-end gap-3">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={create.isPending || !body.trim()}>
            {create.isPending ? 'Sending…' : 'Send'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
