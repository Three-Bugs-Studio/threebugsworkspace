'use client';

import React, { useState, useEffect } from 'react';
import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd';
import { TaskDto, TaskStatus } from '@threebugs/types';
import { TaskCard } from './task-card';
import { useKanbanSocket } from '../hooks/use-kanban-socket';

interface KanbanBoardProps {
  projectId: string;
  initialTasks: TaskDto[];
  currentUser?: { id: string; name: string; email: string; avatarUrl?: string };
  onMoveTask: (taskId: string, targetStatus: TaskStatus, targetPosition: number) => Promise<void>;
  onTaskClick?: (task: TaskDto) => void;
  onCreateTaskClick?: (status: TaskStatus) => void;
}

const COLUMNS: { id: TaskStatus; label: string; color: string }[] = [
  { id: TaskStatus.TODO, label: 'To Do', color: 'border-zinc-700' },
  { id: TaskStatus.IN_PROGRESS, label: 'In Progress', color: 'border-blue-500/50' },
  { id: TaskStatus.IN_REVIEW, label: 'In Review', color: 'border-purple-500/50' },
  { id: TaskStatus.DONE, label: 'Done', color: 'border-emerald-500/50' },
];

export const KanbanBoard: React.FC<KanbanBoardProps> = ({
  projectId,
  initialTasks,
  currentUser,
  onMoveTask,
  onTaskClick,
  onCreateTaskClick,
}) => {
  const [tasks, setTasks] = useState<TaskDto[]>(initialTasks);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { onlineUsers } = useKanbanSocket({
    projectId,
    user: currentUser,
    onTaskCreated: (newTask) => {
      setTasks((prev) => [...prev.filter((t) => t.id !== newTask.id), newTask]);
    },
    onTaskMoved: ({ taskId, status, position }) => {
      setTasks((prev) =>
        prev.map((t) => (t.id === taskId ? { ...t, status, position } : t)),
      );
    },
    onTaskUpdated: (updatedTask) => {
      setTasks((prev) => prev.map((t) => (t.id === updatedTask.id ? updatedTask : t)));
    },
    onTaskDeleted: (taskId) => {
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
    },
  });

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

    // Optimistic Update
    const prevTasks = [...tasks];
    setTasks((prev) =>
      prev.map((t) => (t.id === draggableId ? { ...t, status: targetStatus, position: newPosition } : t)),
    );
    setErrorMsg(null);

    try {
      await onMoveTask(draggableId, targetStatus, newPosition);
    } catch (err: any) {
      // Revert optimistic update on failure (e.g. unresolved dependency blocking)
      setTasks(prevTasks);
      setErrorMsg(err.message || 'Failed to move task');
    }
  };

  return (
    <div className="w-full flex flex-col h-full">
      {/* Header bar with presence indicators */}
      <div className="flex items-center justify-between pb-4 border-b border-zinc-800 mb-6">
        <div>
          <h2 className="text-xl font-bold text-[#F5F5F3] font-sans tracking-tight">Kanban Workspace</h2>
          <p className="text-xs text-[#C0C0C5]">Real-time drag and drop task management with DAG dependency graph</p>
        </div>

        {/* Live presence avatars */}
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono text-zinc-400">Live Team ({onlineUsers.length}):</span>
          <div className="flex -space-x-2">
            {onlineUsers.slice(0, 5).map((user) => (
              <div
                key={user.userId}
                title={`${user.name} (${user.email})`}
                className="w-8 h-8 rounded-full bg-orange-600 border-2 border-[#090909] text-white text-xs font-bold font-mono flex items-center justify-center shadow-sm"
              >
                {user.name.substring(0, 2).toUpperCase()}
              </div>
            ))}
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center justify-between">
          <span>⚠️ {errorMsg}</span>
          <button onClick={() => setErrorMsg(null)} className="text-red-300 font-bold hover:text-white">✕</button>
        </div>
      )}

      {/* Drag & Drop Board */}
      <DragDropContext onDragEnd={handleDragEnd}>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 flex-1 items-start min-h-[500px]">
          {COLUMNS.map((col) => {
            const columnTasks = getColumnTasks(col.id);

            return (
              <div key={col.id} className="flex flex-col bg-[#0D0D0D] border border-zinc-800/80 rounded-2xl p-4 h-full min-h-[450px]">
                <div className="flex items-center justify-between mb-3 pb-2 border-b border-zinc-800">
                  <div className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full border ${col.color}`} />
                    <h3 className="text-sm font-semibold text-[#F5F5F3] font-sans">{col.label}</h3>
                    <span className="text-xs font-mono text-zinc-500 px-2 py-0.5 rounded-full bg-zinc-800/60">
                      {columnTasks.length}
                    </span>
                  </div>
                  <button
                    onClick={() => onCreateTaskClick?.(col.id)}
                    className="p-1 rounded-md text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors text-xs font-bold"
                  >
                    + Add
                  </button>
                </div>

                <Droppable droppableId={col.id}>
                  {(provided, snapshot) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      className={`flex-1 flex flex-col gap-3 transition-colors duration-150 rounded-xl p-1 ${
                        snapshot.isDraggingOver ? 'bg-orange-500/5 border border-dashed border-orange-500/30' : ''
                      }`}
                    >
                      {columnTasks.map((task, index) => (
                        <Draggable key={task.id} draggableId={task.id} index={index}>
                          {(draggableProvided, draggableSnapshot) => (
                            <div
                              ref={draggableProvided.innerRef}
                              {...draggableProvided.draggableProps}
                              {...draggableProvided.dragHandleProps}
                              style={{
                                ...draggableProvided.draggableProps.style,
                                opacity: draggableSnapshot.isDragging ? 0.8 : 1,
                              }}
                            >
                              <TaskCard task={task} onClick={() => onTaskClick?.(task)} />
                            </div>
                          )}
                        </Draggable>
                      ))}
                      {provided.placeholder}
                    </div>
                  )}
                </Droppable>
              </div>
            );
          })}
        </div>
      </DragDropContext>
    </div>
  );
};
