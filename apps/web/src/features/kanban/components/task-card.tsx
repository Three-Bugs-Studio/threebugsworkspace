'use client';

import React from 'react';
import { TaskDto, TaskPriority, TaskStatus } from '@threebugs/types';

interface TaskCardProps {
  task: TaskDto;
  onClick?: () => void;
}

const PRIORITY_STYLES: Record<TaskPriority, { bg: string; text: string }> = {
  [TaskPriority.URGENT]: { bg: 'bg-red-500/10 border-red-500/30', text: 'text-red-400' },
  [TaskPriority.HIGH]: { bg: 'bg-orange-500/10 border-orange-500/30', text: 'text-orange-400' },
  [TaskPriority.MEDIUM]: { bg: 'bg-blue-500/10 border-blue-500/30', text: 'text-blue-400' },
  [TaskPriority.LOW]: { bg: 'bg-zinc-500/10 border-zinc-500/30', text: 'text-zinc-400' },
};

export const TaskCard: React.FC<TaskCardProps> = ({ task, onClick }) => {
  const priorityStyle = PRIORITY_STYLES[task.priority] || PRIORITY_STYLES[TaskPriority.MEDIUM];

  const uncompletedDepsCount = task.dependencies?.filter(
    (dep) => dep.dependsOnTask && dep.dependsOnTask.status !== TaskStatus.DONE,
  ).length || 0;

  const isBlocked = uncompletedDepsCount > 0 && task.status !== TaskStatus.DONE;

  return (
    <div
      onClick={onClick}
      className={`group relative p-4 rounded-xl bg-[#121212] border ${
        isBlocked ? 'border-amber-500/40 hover:border-amber-500/70' : 'border-zinc-800 hover:border-zinc-700'
      } transition-all duration-200 cursor-pointer shadow-sm hover:shadow-md select-none`}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className={`px-2 py-0.5 text-[11px] font-mono font-medium rounded-full border ${priorityStyle.bg} ${priorityStyle.text}`}>
          {task.priority}
        </span>
        {isBlocked && (
          <span className="px-2 py-0.5 text-[10px] font-mono rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
            Blocked ({uncompletedDepsCount})
          </span>
        )}
      </div>

      <h4 className="text-sm font-medium text-[#F5F5F3] group-hover:text-white line-clamp-2 leading-snug mb-1">
        {task.title}
      </h4>

      {task.description && (
        <p className="text-xs text-[#C0C0C5] line-clamp-2 mb-3">
          {task.description}
        </p>
      )}

      <div className="flex items-center justify-between pt-2 border-t border-zinc-800/60 text-[11px] text-zinc-400">
        <div className="flex items-center gap-2">
          {task.dueDate && (
            <span className="font-mono text-zinc-400">
              📅 {new Date(task.dueDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
            </span>
          )}
        </div>

        {task.assigneeId && (
          <div className="w-6 h-6 rounded-full bg-orange-600/20 border border-orange-500/40 text-orange-300 font-mono text-[10px] flex items-center justify-center font-bold">
            {task.assigneeId.substring(0, 2).toUpperCase()}
          </div>
        )}
      </div>
    </div>
  );
};
