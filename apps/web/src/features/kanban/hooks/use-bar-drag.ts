import React, { useRef, useState } from 'react';
import { TaskDates, TimelineRow, toDate } from '../timeline-days';

const toText = (day: number) => toDate(day).toISOString().slice(0, 10);

type Edge = 'move' | 'start' | 'end';
interface Drag {
  id: string;
  edge: Edge;
  fromX: number;
  days: number;
}

interface BarDragOptions {
  /** Width of one day in pixels. */
  width: number;
  canEdit: boolean;
  /** Resolves when the new dates are loaded, or the change failed. */
  onChange: (id: string, dates: TaskDates) => Promise<unknown>;
}

/** Moves a bar of the timeline with the mouse, or changes one of its ends. */
export function useBarDrag({ width, canEdit, onChange }: BarDragOptions) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const wasDragged = useRef(false);

  /** Where a bar is right now, also while it is dragged. */
  const place = (row: TimelineRow): TimelineRow => {
    const days = drag?.id === row.task.id ? drag.days : 0;
    if (!drag || days === 0) return row;
    return {
      ...row,
      start: drag.edge === 'end' ? row.start : drag.edge === 'move' ? row.start + days : Math.min(row.start + days, row.end),
      end: drag.edge === 'start' ? row.end : drag.edge === 'move' ? row.end + days : Math.max(row.end + days, row.start),
    };
  };

  const handleDown = (event: React.PointerEvent, id: string) => {
    wasDragged.current = false;
    if (!canEdit || drag || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const edge = ((event.target as HTMLElement).dataset.edge ?? 'move') as Edge;
    setDrag({ id, edge, fromX: event.clientX, days: 0 });
  };
  const handleMove = (event: React.PointerEvent, id: string) => {
    if (drag?.id !== id || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const days = Math.round((event.clientX - drag.fromX) / width);
    if (days !== 0) wasDragged.current = true;
    if (days !== drag.days) setDrag({ ...drag, days });
  };
  const handleUp = async (row: TimelineRow) => {
    if (drag?.id !== row.task.id) return;
    const { start, end } = place(row);
    if (start !== row.start || end !== row.end) {
      const { startDate, dueDate } = row.task;
      await onChange(row.task.id, {
        // Moving a task with one date must not give it a second one.
        startDate: drag.edge !== 'move' || startDate ? toText(start) : undefined,
        dueDate: drag.edge !== 'move' || dueDate ? toText(end) : undefined,
      }).catch(() => undefined);
    }
    setDrag(null);
  };

  return { place, wasDragged, handleDown, handleMove, handleUp, cancel: () => setDrag(null) };
}
