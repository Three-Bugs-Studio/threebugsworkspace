import React from 'react';
import { XIcon } from '@phosphor-icons/react/ssr';
import { Button, cn, inputStyles } from '@threebugs/ui';
import { EMPTY_FILTER, NOBODY } from '../filter-tasks';
import { useTaskFilter } from '../hooks/use-task-filter';

interface TaskFiltersProps {
  state: ReturnType<typeof useTaskFilter>;
  /** The id of the person who looks, when tasks can be assigned to them. */
  myId?: string;
  total: number;
}

/** Search, person and labels above the board and the timeline. */
export function TaskFilters({ state, myId, total }: TaskFiltersProps) {
  const { filter, setFilter, labels, people, visibleTasks, isActive } = state;
  const toggleLabel = (id: string) =>
    setFilter({
      ...filter,
      labelIds: filter.labelIds.includes(id)
        ? filter.labelIds.filter((other) => other !== id)
        : [...filter.labelIds, id],
    });

  return (
    <div role="group" aria-label="Find tasks" className="flex flex-wrap items-center gap-2">
      <input
        type="search"
        aria-label="Search tasks"
        placeholder="Search tasks"
        value={filter.text}
        onChange={(event) => setFilter({ ...filter, text: event.target.value })}
        className={cn(inputStyles, 'sm:w-56')}
      />
      <select
        aria-label="Assigned to"
        value={filter.person}
        onChange={(event) => setFilter({ ...filter, person: event.target.value })}
        className={cn(inputStyles, 'sm:w-44')}
      >
        <option value="">Everyone</option>
        {myId && <option value={myId}>Me</option>}
        {people
          .filter(({ id }) => id !== myId)
          .map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        <option value={NOBODY}>Nobody</option>
      </select>
      {labels.map((label) => {
        const isOn = filter.labelIds.includes(label.id);
        return (
          <button
            key={label.id}
            type="button"
            aria-pressed={isOn}
            onClick={() => toggleLabel(label.id)}
            className={cn(
              'inline-flex h-10 max-w-full items-center gap-2 rounded-full border border-field px-3 text-sm hover:bg-white/5 sm:h-8',
              isOn && 'border-brand-orange bg-brand-orange/15',
            )}
          >
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: label.color }} />
            <span className="truncate">{label.name}</span>
            <span
              aria-hidden
              className={cn(
                '-ml-2 flex w-0 overflow-hidden opacity-0 motion-safe:transition-all',
                isOn && 'ml-0 w-3 opacity-100',
              )}
            >
              <XIcon weight="bold" className="h-3 w-3 shrink-0" />
            </span>
          </button>
        );
      })}
      <p role="status" className="text-sm text-text-muted">
        {isActive && `${visibleTasks?.length} of ${total}`}
      </p>
      {isActive && (
        <Button type="button" variant="ghost" size="sm" className="swap" onClick={() => setFilter(EMPTY_FILTER)}>
          Clear
        </Button>
      )}
    </div>
  );
}
