'use client';

import React, { useState } from 'react';
import { ApprovalStatus, TaskDto } from '@threebugs/types';
import { Badge, Button, confirm, ErrorMessage, Field, inputStyles, toast } from '@threebugs/ui';
import { useFormats } from '@/features/auth';
import { useAnswerApproval, useRequestApproval, useTaskActivity, useWithdrawApproval } from '../hooks/use-tasks';
import { APPROVAL_LABELS } from './task-card';

const TONES = {
  [ApprovalStatus.REQUESTED]: 'amber',
  [ApprovalStatus.APPROVED]: 'green',
  [ApprovalStatus.CHANGES_REQUESTED]: 'purple',
} as const;

const VERBS: Record<ApprovalStatus, string> = {
  [ApprovalStatus.REQUESTED]: 'Asked by',
  [ApprovalStatus.APPROVED]: 'Approved by',
  [ApprovalStatus.CHANGES_REQUESTED]: 'Requested by',
};

/** The studio asks here, and the client answers. */
export function TaskApproval({ projectId, task, isClient }: { projectId: string; task: TaskDto; isClient: boolean }) {
  const formats = useFormats();
  const request = useRequestApproval(projectId, task.id);
  const withdraw = useWithdrawApproval(projectId, task.id);
  const answer = useAnswerApproval(projectId, task.id);
  const { data: activity } = useTaskActivity(projectId, task.id);
  const [isAskingChanges, setIsAskingChanges] = useState(false);
  const [comment, setComment] = useState('');
  const { approval } = task;
  const last = approval && activity?.find(({ field, to }) => field === 'approval' && to === approval);
  const isWaiting = approval === ApprovalStatus.REQUESTED;
  const isBusy = request.isPending || withdraw.isPending || answer.isPending;
  const updatedAt = String(task.updatedAt);

  if (!approval && (isClient || task.isInternal)) return null;

  const handleApprove = async () => {
    if (await confirm({ title: `Approve "${task.title}"?`, text: 'The studio will be told.', action: 'Approve', variant: 'primary' })) {
      answer.mutate({ approved: true, updatedAt }, { onSuccess: () => toast('Approved') });
    }
  };
  const handleAskChanges = (event: React.FormEvent) => {
    event.preventDefault();
    answer.mutate(
      { approved: false, comment, updatedAt },
      {
        onSuccess: () => {
          setIsAskingChanges(false);
          setComment('');
        },
      },
    );
  };

  return (
    <section aria-label="Client approval" className="mb-6 space-y-4 rounded-lg border border-line bg-bg-dark p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h3 className="flex flex-wrap items-center gap-2 font-semibold">
            Client approval
            {approval && <Badge tone={TONES[approval]}>{APPROVAL_LABELS[approval]}</Badge>}
          </h3>
          <p className="break-words text-sm text-text-muted">
            {!approval && 'Ask your client to confirm that this task is right.'}
            {isWaiting && isClient && 'Please check this task, then approve it or ask for changes. '}
            {approval && last && `${VERBS[approval]} ${last.actor?.name ?? 'someone who left'}, ${formats.dateTime(last.createdAt)}.`}
            {approval === ApprovalStatus.CHANGES_REQUESTED && ' The reason is in the comments below.'}
          </p>
          {approval === ApprovalStatus.APPROVED && !isClient && (
            <p className="text-sm text-text-muted">Changing the title or description removes the approval.</p>
          )}
        </div>
        {!isClient && !task.isInternal && approval !== ApprovalStatus.APPROVED && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            isLoading={request.isPending || withdraw.isPending}
            disabled={isBusy}
            onClick={() => (isWaiting ? withdraw : request).mutate()}
          >
            {isWaiting ? 'Take back' : approval ? 'Ask again' : 'Ask for approval'}
          </Button>
        )}
      </div>
      {isClient && isWaiting && !isAskingChanges && (
        <div className="flex flex-wrap gap-3">
          <Button type="button" isLoading={answer.isPending} disabled={isBusy} onClick={handleApprove}>
            Approve
          </Button>
          <Button type="button" variant="secondary" disabled={isBusy} onClick={() => setIsAskingChanges(true)}>
            Ask for changes
          </Button>
        </div>
      )}
      {isClient && isWaiting && isAskingChanges && (
        <form onSubmit={handleAskChanges} className="space-y-4">
          <Field label="What should change?">
            <textarea
              required
              autoFocus
              rows={3}
              maxLength={5000}
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              className={inputStyles}
            />
          </Field>
          <div className="flex flex-wrap justify-end gap-3">
            <Button type="button" variant="secondary" onClick={() => setIsAskingChanges(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={answer.isPending} disabled={isBusy || !comment.trim()}>
              Send
            </Button>
          </div>
        </form>
      )}
      <ErrorMessage error={request.error ?? withdraw.error ?? answer.error} />
    </section>
  );
}
