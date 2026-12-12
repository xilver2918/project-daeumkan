import React from 'react';
import { daysUntil, shortDate } from '../domain/dates.js';
import { deadlineLabel, isDeadlineSoon } from '../domain/jobs.js';

export default function DeadlineCells({ job, today }) {
  const days = job.deadlineKind === 'date' ? daysUntil(job.deadline, today) : null;
  const countdown = days === null ? '—' : days < 0 ? '접수 종료' : days === 0 ? 'D-day' : `D-${days}`;
  return <>
    <td>{days === null ? deadlineLabel(job, today) : <time dateTime={job.deadline} title={job.deadline}>{shortDate(job.deadline)}</time>}</td>
    <td className={`deadline-countdown ${isDeadlineSoon(job, today) ? 'deadline-soon' : ''}`}>{countdown}</td>
  </>;
}
