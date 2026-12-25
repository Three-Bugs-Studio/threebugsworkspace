'use client';

import React, { useEffect, useState } from 'react';
import { DragDropContext, Draggable, Droppable, DropResult } from '@hello-pangea/dnd';
import { PlusIcon } from '@phosphor-icons/react/ssr';
import { TaskDto, TaskStatus } from '@threebugs/types';
import { buttonStyles, cn } from '@threebugs/ui';
import { COLUMNS } from '../columns';
import { TaskCard } from './task-card';

interface KanbanBoardProps {
  initialTasks: TaskDto[];
  canEdit: boolean;
  onMoveTask: (taskId: string, targetStatus: TaskStatus, targetPosition: number) => Promise<unknown>;
  onTaskClick: (task: TaskDto) => void;
  onCreateTaskClick: (status: TaskStatus) => void;
}

export const KanbanBoard: React.FC<KanbanBoardProps> = ({
  initialTasks,
  canEdit,
  onMoveTask,
  onTaskClick,
  onCreateTaskClick,
}) => {
  // Local copy, so a dropped card stays where it was dropped while the server saves it.
  const [tasks, setTasks] = useState<TaskDto[]>(initialTasks);

  // Only a task that was not here before comes in with a motion, not one that moves.
  const [known] = useState(() => new Set(initialTasks.map(({ id }) => id)));

  useEffect(() => {
    setTasks(initialTasks);
  }, [initialTasks]);

  useEffect(() => {
    tasks.forEach(({ id }) => known.add(id));
  }, [tasks, known]);

  const getColumnTasks = (status: TaskStatus) => {
    return tasks
      .filter((t) => t.status === status)
      .sort((a, b) => a.position - b.position);
  };

  const handleDragEnd = async (result: DropResult) => {
    const { destination, source, draggableId } = result;

    if (!destination) return;

    if (destination.droppableId === source.droppableId && destination.index === source.index) {
      return;
    }

    const targetStatus = destination.droppableId as TaskStatus;
    const destTasks = getColumnTasks(targetStatus).filter((t) => t.id !== draggableId);

    let newPosition = 1024;
    if (destTasks.length === 0) {
      newPosition = 1024;
    } else if (destination.index === 0) {
      newPosition = destTasks[0].position / 2;
    } else if (destination.index >= destTasks.length) {
      newPosition = destTasks[destTasks.length - 1].position + 1024;
    } else {
      const prev = destTasks[destination.index - 1].position;
      const next = destTasks[destination.index].position;
      newPosition = (prev + next) / 2;
    }

    setTasks((prev) =>
      prev.map((t) => (t.id === draggableId ? { ...t, status: targetStatus, position: newPosition } : t)),
    );

    try {
      await onMoveTask(draggableId, targetStatus, newPosition);
    } catch {
      // The page shows the reason, for example an unfinished dependency.
      setTasks(initialTasks);
    }
  };

  return (
    <DragDropContext onDragEnd={handleDragEnd}>
      {/* Always side by side: a column that grows during a drag must not push another one away. */}
      <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-4 sm:-mx-1 sm:gap-4 sm:px-1">
        {COLUMNS.map((column) => {
          const columnTasks = getColumnTasks(column.id);

          return (
            <section
              key={column.id}
              aria-label={column.label}
              className="flex min-h-[60vh] w-[82vw] shrink-0 flex-col rounded-lg border border-line bg-white/[0.03] p-2 sm:w-auto sm:min-w-56 sm:flex-1 sm:shrink"
            >
              <div className="mb-2 flex h-10 items-center gap-2 pl-2">
                <span className={cn('h-2 w-2 rounded-full', column.color)} />
                <h2 className="text-sm font-semibold">{column.label}</h2>
                <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs font-medium text-text-muted">{columnTasks.length}</span>
                {canEdit && (
                  <button
                    type="button"
                    aria-label={`Add task to ${column.label}`}
                    onClick={() => onCreateTaskClick(column.id)}
                    className={cn(buttonStyles('ghost', 'sm'), 'ml-auto w-10 px-0 sm:w-9')}
                  >
                    <PlusIcon weight="bold" aria-hidden className="h-4 w-4" />
                  </button>
                )}
              </div>

              <Droppable droppableId={column.id}>
                {(provided, snapshot) => (
                  <div
                    ref={provided.innerRef}
                    {...provided.droppableProps}
                    className={cn('min-h-16 flex-1 rounded-md', snapshot.isDraggingOver && 'bg-brand-orange/10')}
                  >
                    {columnTasks.map((task, index) => (
                      <Draggable key={task.id} draggableId={task.id} index={index} isDragDisabled={!canEdit}>
                        {(draggable) => (
                          <div
                            ref={draggable.innerRef}
                            {...draggable.draggableProps}
                            {...(draggable.dragHandleProps ?? { role: 'button', tabIndex: 0 })}
                            onClick={() => onTaskClick(task)}
                            onKeyDown={(event) => event.key === 'Enter' && onTaskClick(task)}
                            className="mb-2 cursor-pointer rounded-md"
                          >
                            <div className={known.has(task.id) ? undefined : 'rise'}>
                              <TaskCard task={task} />
                            </div>
                          </div>
                        )}
                      </Draggable>
                    ))}
                    {provided.placeholder}
                    {columnTasks.length === 0 && !snapshot.isDraggingOver && (
                      <p className="px-2 py-6 text-center text-sm text-text-muted">No tasks</p>
                    )}
                  </div>
                )}
              </Droppable>
            </section>
          );
        })}
      </div>
    </DragDropContext>
  );
};
