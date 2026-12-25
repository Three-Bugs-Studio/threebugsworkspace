'use client';

import React, { useState } from 'react';
import { ProjectPersonDto } from '@threebugs/types';
import { Button, confirm, ErrorMessage, listMotion } from '@threebugs/ui';
import { useCanManagePeople, useMe, useFormats } from '@/features/auth';
import { useDeleteComment, useTaskComments } from '../hooks/use-tasks';
import { CommentForm } from './comment-form';
import { Markdown } from './markdown';

interface TaskCommentsProps {
  projectId: string;
  taskId: string;
  people: ProjectPersonDto[];
}

export function TaskComments({ projectId, taskId, people }: TaskCommentsProps) {
  const formats = useFormats();
  const { data: me } = useMe();
  const isAdmin = useCanManagePeople();
  const { data: comments, error, refetch } = useTaskComments(projectId, taskId);
  const remove = useDeleteComment(projectId, taskId);
  const [editingId, setEditingId] = useState<string | null>(null);

  const handleDelete = async (id: string) => {
    if (await confirm({ title: 'Delete this comment?', text: 'This cannot be undone.', action: 'Delete' })) {
      remove.mutate(id);
    }
  };

  return (
    <section aria-label="Comments" className="space-y-4">
      <h3 className="font-semibold">Comments</h3>
      <ErrorMessage error={error} onRetry={() => refetch()} />
      <ErrorMessage error={remove.error} />
      {comments?.length === 0 && <p className="text-sm text-text-muted">No comments yet.</p>}
      <ul ref={listMotion} className="space-y-4">
        {comments?.map((comment) => (
          <li key={comment.id} className="rounded-lg bg-white/5 px-4 py-3">
            <p className="mb-1 text-xs text-text-muted">
              <span className="font-medium text-text-light">{comment.author?.name ?? `${comment.githubAuthor} on GitHub`}</span>{' '}
              {formats.dateTime(comment.createdAt)}
              {comment.editedAt && !comment.deletedAt && ' (edited)'}
            </p>
            {comment.deletedAt ? (
              <p className="text-sm italic text-text-muted">This comment was deleted.</p>
            ) : editingId === comment.id ? (
              <CommentForm
                projectId={projectId}
                taskId={taskId}
                comment={comment}
                people={people}
                onDone={() => setEditingId(null)}
              />
            ) : (
              <>
                <Markdown>{comment.body}</Markdown>
                <div className="-ml-3 mt-1 flex gap-1">
                  {comment.author && comment.author.id === me?.id && (
                    <Button type="button" variant="ghost" size="sm" onClick={() => setEditingId(comment.id)}>
                      Edit
                    </Button>
                  )}
                  {(comment.author?.id === me?.id || isAdmin) && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={remove.isPending}
                      onClick={() => handleDelete(comment.id)}
                    >
                      Delete
                    </Button>
                  )}
                </div>
              </>
            )}
          </li>
        ))}
      </ul>
      <CommentForm projectId={projectId} taskId={taskId} people={people} />
    </section>
  );
}
