'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Button } from '@threebugs/ui';

type Point = [x: number, y: number];

interface PictureEditorProps {
  picture: HTMLCanvasElement;
  /** Gives the canvas with everything drawn on it, ready to save. */
  canvasRef: React.RefObject<HTMLCanvasElement>;
  onRemove: () => void;
}

/** Drag to draw a line, click to put down a numbered pin. */
export function PictureEditor({ picture, canvasRef, onRemove }: PictureEditorProps) {
  const [marks, setMarks] = useState<Point[][]>([]);
  const isDrawing = useRef(false);

  useEffect(() => {
    const context = canvasRef.current?.getContext('2d');
    if (!context) return;
    const unit = picture.width / 200;
    context.fillStyle = '#fff';
    context.fillRect(0, 0, picture.width, picture.height);
    context.drawImage(picture, 0, 0);
    context.strokeStyle = '#ff6a00';
    context.lineWidth = unit;
    context.lineCap = context.lineJoin = 'round';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.font = `bold ${unit * 6}px sans-serif`;
    let pins = 0;
    for (const [first, ...rest] of marks) {
      context.beginPath();
      if (rest.length === 0) {
        context.arc(...first, unit * 5, 0, 2 * Math.PI);
        context.fillStyle = '#ff6a00';
        context.fill();
        context.fillStyle = '#000';
        context.fillText(String(++pins), ...first);
      } else {
        context.moveTo(...first);
        rest.forEach((point) => context.lineTo(...point));
        context.stroke();
      }
    }
  }, [picture, marks, canvasRef]);

  const pointAt = (event: React.PointerEvent<HTMLCanvasElement>): Point => {
    const box = event.currentTarget.getBoundingClientRect();
    const scale = picture.width / box.width;
    return [(event.clientX - box.left) * scale, (event.clientY - box.top) * scale];
  };
  const handleDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    isDrawing.current = true;
    const point = pointAt(event);
    setMarks((current) => [...current, [point]]);
  };
  const handleMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing.current) return;
    const point = pointAt(event);
    setMarks((current) => {
      const mark = current[current.length - 1];
      const [x, y] = mark[mark.length - 1];
      // A hand is never perfectly still, so a click also moves a little.
      const isTooClose = Math.hypot(point[0] - x, point[1] - y) < picture.width / 100;
      return isTooClose ? current : [...current.slice(0, -1), [...mark, point]];
    });
  };
  const stop = () => {
    isDrawing.current = false;
  };

  return (
    <div className="space-y-2">
      <canvas
        ref={canvasRef}
        width={picture.width}
        height={picture.height}
        role="img"
        aria-label="Your picture. Drag to draw, click to add a numbered pin."
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={stop}
        onPointerCancel={stop}
        className="w-full cursor-crosshair touch-none border border-line"
      />
      <div className="flex flex-wrap items-center gap-2">
        <p className="mr-auto text-xs text-text-muted">Drag to draw. Click to add a numbered pin.</p>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={marks.length === 0}
          onClick={() => setMarks((current) => current.slice(0, -1))}
        >
          Undo
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={onRemove}>
          Remove picture
        </Button>
      </div>
    </div>
  );
}
