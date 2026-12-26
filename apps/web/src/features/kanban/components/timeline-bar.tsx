import React from 'react';
import { TaskDto, TaskStatus } from '@threebugs/types';
import { cn } from '@threebugs/ui';
import { useFormats } from '@/features/auth';
import { COLUMNS } from '../columns';
import { useBarDrag } from '../hooks/use-bar-drag';
import { TimelineRow, toDate } from '../timeline-days';

interface TimelineBarProps {
  row: TimelineRow;
  /** The first day of the timeline. */
  first: number;
  /** Width of one day in pixels. */
  width: number;
  top: number;
  canEdit: boolean;
  drag: ReturnType<typeof useBarDrag>;
  onOpen: (task: TaskDto) => void;
}

/** One task as a bar from its first to its last day. */
export function TimelineBar({ row, first, width, top, canEdit, drag, onOpen }: TimelineBarProps) {
  const formats = useFormats();
  const { task, start, end } = drag.place(row);
  const waiting = task.dependencies?.filter(({ dependsOnTask }) => dependsOnTask?.status !== TaskStatus.DONE);

  return (
    <button
      type="button"
      title={`${task.title}: ${formats.day(toDate(start))} – ${formats.day(toDate(end))}`}
      aria-label={`${task.title}, ${formats.day(toDate(start))} to ${formats.day(toDate(end))}${
        waiting?.length ? `, waits for ${waiting.map(({ dependsOnTask }) => dependsOnTask?.title).join(', ')}` : ''
      }`}
      onPointerDown={(event) => drag.handleDown(event, task.id)}
      onPointerMove={(event) => drag.handleMove(event, task.id)}
      onPointerUp={() => drag.handleUp(row)}
      onPointerCancel={drag.cancel}
      onClick={() => !drag.wasDragged.current && onOpen(task)}
      className={cn(
        'absolute h-6 rounded-md',
        COLUMNS.find(({ id }) => id === task.status)?.color,
        canEdit && 'cursor-grab touch-none active:cursor-grabbing',
      )}
      style={{ left: (start - first) * width + 1, width: (end - start + 1) * width - 2, top }}
    >
      {canEdit && width * (end - start + 1) >= 24 && (
        <>
          <span data-edge="start" className="absolute inset-y-0 left-0 w-2 cursor-ew-resize" />
          <span data-edge="end" className="absolute inset-y-0 right-0 w-2 cursor-ew-resize" />
        </>
      )}
    </button>
  );
}
