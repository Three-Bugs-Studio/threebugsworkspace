'use client';

import React, { useEffect, useState } from 'react';
import { DragDropContext, Draggable, Droppable, DropResult } from '@hello-pangea/dnd';
import { TaskDto, TaskStatus } from '@threebugs/types';
import { cn } from '@threebugs/ui';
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

  useEffect(() => {
    setTasks(initialTasks);
  }, [initialTasks]);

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
      <div className="-m-1 flex gap-4 overflow-x-auto p-1 pb-4">
        {COLUMNS.map((column) => {
          const columnTasks = getColumnTasks(column.id);

          return (
            <section
              key={column.id}
              aria-label={column.label}
              className="flex min-h-[60vh] min-w-64 flex-1 flex-col rounded-sm border border-line bg-bg-dark p-3"
            >
              <div className="mb-3 flex items-center gap-2 border-b border-line pb-2">
                <span className={cn('h-2 w-2 rounded-full', column.color)} />
                <h2 className="text-sm font-semibold">{column.label}</h2>
                <span className="font-mono text-xs text-text-muted">{columnTasks.length}</span>
                {canEdit && (
                  <button
                    type="button"
                    aria-label={`Add task to ${column.label}`}
                    onClick={() => onCreateTaskClick(column.id)}
                    className="ml-auto px-2 py-1 font-mono text-xs text-text-muted hover:text-brand-orange"
                  >
                    + Add
                  </button>
                )}
              </div>

              <Droppable droppableId={column.id}>
                {(provided, snapshot) => (
                  <div
                    ref={provided.innerRef}
                    {...provided.droppableProps}
                    className={cn('min-h-16 flex-1', snapshot.isDraggingOver && 'bg-brand-orange/5')}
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
                            className="mb-3 cursor-pointer"
                          >
                            <TaskCard task={task} />
                          </div>
                        )}
                      </Draggable>
                    ))}
                    {provided.placeholder}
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
