'use client';

import React, { useEffect, useState } from 'react';

const format = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Ho_Chi_Minh',
});

/** Starts empty, because the page is built long before somebody opens it. */
export function StudioClock() {
  const [time, setTime] = useState('');

  useEffect(() => {
    const update = () => setTime(format.format(new Date()));
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <p className="flex w-fit items-center gap-3 rounded-sm border border-line bg-bg-card px-4 py-2.5 font-mono text-xs uppercase tracking-widest text-text-muted">
      <span aria-hidden className="h-1.5 w-1.5 bg-brand-orange" />
      Studio time: <span className="min-w-20 text-text-light">{time}</span>
    </p>
  );
}
