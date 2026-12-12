import React, { useLayoutEffect, useRef, useState } from 'react';
import { calendarEventLabel } from '../domain/scheduleCalendar.js';

export default function CalendarEventTape({ event, tone }) {
  const label = calendarEventLabel(event.company, event.title);
  const viewport = useRef(null);
  const [overflow, setOverflow] = useState(0);
  useLayoutEffect(() => {
    const element = viewport.current;
    const measure = () => {
      const style = getComputedStyle(element);
      const width = element.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      setOverflow(Math.max(0, Math.ceil(element.firstElementChild.scrollWidth - width)));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [label]);
  return <span ref={viewport} className={`calendar-event-tape tape-tone-${tone}`} data-overflow={overflow > 1} style={{ '--tape-travel': `-${overflow}px` }} title={`${event.company} · ${event.title} · ${event.time || '시간 미정'}`}>
    <span className="calendar-event-tape__text">{label}</span>
  </span>;
}
