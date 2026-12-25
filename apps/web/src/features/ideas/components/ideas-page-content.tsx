'use client';

import React, { useDeferredValue, useState } from 'react';
import { CaretUpIcon } from '@phosphor-icons/react/ssr';
import { IdeaDto, IdeaStatus } from '@threebugs/types';
import { Button, cn, confirm, EmptyState, ErrorMessage, inputStyles, listMotion, Loading } from '@threebugs/ui';
import { useCanManagePeople } from '@/features/auth';
import { PageHeader } from '@/features/shell';
import { useDeleteIdea, useIdeas, useSetIdeaStatus, useToggleVote } from '../hooks/use-ideas';
import { NewIdeaDialog } from './new-idea-dialog';

const STATUS: Record<IdeaStatus, { label: string; color: string }> = {
  [IdeaStatus.IN_PROGRESS]: { label: 'In progress', color: 'bg-orange-400' },
  [IdeaStatus.PLANNED]: { label: 'Planned', color: 'bg-blue-400' },
  [IdeaStatus.NEW]: { label: 'New', color: 'bg-zinc-500' },
  [IdeaStatus.RELEASED]: { label: 'Released', color: 'bg-emerald-400' },
  [IdeaStatus.DECLINED]: { label: 'Not planned', color: 'bg-zinc-600' },
};
const STATUSES = Object.keys(STATUS) as IdeaStatus[];

export function IdeasPageContent() {
  const canManage = useCanManagePeople();
  const [search, setSearch] = useState('');
  const { data: ideas, error, isPending, refetch } = useIdeas(useDeferredValue(search.trim()));
  const vote = useToggleVote();
  const setStatus = useSetIdeaStatus();
  const remove = useDeleteIdea();
  const [isCreating, setIsCreating] = useState(false);

  const handleDelete = async (idea: IdeaDto) => {
    if (await confirm({ title: `Delete "${idea.title}"?`, text: 'Its votes are deleted too. This cannot be undone.', action: 'Delete' })) {
      remove.mutate(idea.id);
    }
  };

  return (
    <>
      <PageHeader label="Roadmap" title="Ideas" description="Vote for what you need most, and see what comes next.">
        <Button type="button" onClick={() => setIsCreating(true)}>
          New idea
        </Button>
      </PageHeader>
      <input
        type="search"
        aria-label="Search ideas"
        placeholder="Search ideas"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        className={`${inputStyles} mb-6 sm:max-w-sm`}
      />
      <div className="space-y-4">
        <ErrorMessage error={error} onRetry={() => refetch()} />
        <ErrorMessage error={vote.error ?? setStatus.error ?? remove.error} />
      </div>
      {isPending && <Loading />}
      {ideas?.length === 0 && (
        <EmptyState title={search ? 'Nothing found' : 'No ideas yet'} text={search ? 'Try another word, or add it as a new idea.' : 'Add the first one, so others can vote for it.'} />
      )}

      {STATUSES.map((status) => {
        const group = ideas?.filter((idea) => idea.status === status) ?? [];
        if (group.length === 0) return null;
        return (
          <section key={status} aria-label={STATUS[status].label} className="mb-8">
            <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold">
              <span className={cn('h-2 w-2 rounded-full', STATUS[status].color)} />
              {STATUS[status].label}
              <span className="text-sm font-normal text-text-muted">{group.length}</span>
            </h2>
            <ul ref={listMotion} className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-bg-card">
              {group.map((idea) => (
                <li key={idea.id} className="flex items-start gap-4 p-4 sm:p-6">
                  <button
                    type="button"
                    aria-pressed={idea.hasVoted}
                    aria-label={`Vote for ${idea.title}, ${idea.votes} ${idea.votes === 1 ? 'vote' : 'votes'}`}
                    disabled={vote.isPending}
                    onClick={() => vote.mutate(idea)}
                    className={cn(
                      'flex h-14 w-12 shrink-0 flex-col items-center justify-center rounded-md border border-field text-sm font-semibold hover:border-brand-orange',
                      idea.hasVoted && 'border-brand-orange bg-brand-orange/10 text-brand-orange',
                    )}
                  >
                    <CaretUpIcon weight="bold" aria-hidden className="h-4 w-4" />
                    <span key={idea.votes} className="tick">{idea.votes}</span>
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm font-medium">{idea.title}</p>
                    {idea.description && (
                      <p className="mt-1 whitespace-pre-line break-words text-sm text-text-muted">{idea.description}</p>
                    )}
                    {idea.author && <p className="mt-2 text-xs text-text-muted">From {idea.author.name}</p>}
                    {canManage && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        <select
                          aria-label={`Status of ${idea.title}`}
                          value={idea.status}
                          disabled={setStatus.isPending}
                          onChange={(event) =>
                            setStatus.mutate({ id: idea.id, status: event.target.value as IdeaStatus })
                          }
                          className={cn(inputStyles, 'w-auto')}
                        >
                          {STATUSES.map((each) => (
                            <option key={each} value={each}>
                              {STATUS[each].label}
                            </option>
                          ))}
                        </select>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          aria-label={`Delete ${idea.title}`}
                          disabled={remove.isPending}
                          onClick={() => handleDelete(idea)}
                        >
                          Delete
                        </Button>
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      {isCreating && <NewIdeaDialog onClose={() => setIsCreating(false)} />}
    </>
  );
}
