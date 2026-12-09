import React, { useState } from 'react';
import { longDate, shortDate } from '../domain/dates.js';
import { CLOSED_STATUSES } from '../domain/jobs.js';
import { navigate } from '../hooks/useRoute.js';
import { EmptyState, Panel, StatusBadge } from '../components/ui.jsx';

export default function SchedulePage({ jobs, events, today }) {
  const [showPast, setShowPast] = useState(false);
  const jobsById = new Map(jobs.map((job) => [job.id, job]));
  const filtered = events.filter((event) => jobsById.has(event.jobId) && !CLOSED_STATUSES.has(jobsById.get(event.jobId).status) && (showPast || event.date >= today)).sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));
  const groups = [...new Set(filtered.map((event) => event.date))];
  return <Panel title="전형 일정" action={<label className="toggle-label"><input type="checkbox" checked={showPast} onChange={(event) => setShowPast(event.target.checked)} />지난 일정 포함</label>} className="calendar-panel">
    {groups.length ? groups.map((date) => <section className="schedule-group" key={date}><h3><span className="date-label">{shortDate(date)}</span>{longDate(date)}{date === today && <span className="badge badge--green">오늘</span>}</h3>{filtered.filter((event) => event.date === date).map((event) => <button className="agenda-row" key={event.id} onClick={() => navigate(`/jobs/${event.jobId}`)}><time>{event.time || '시간 미정'}</time><span className="agenda-row__body"><strong>{jobsById.get(event.jobId).company} · {event.title}</strong><small>{event.notes}</small></span><StatusBadge status={jobsById.get(event.jobId).status} /><span aria-hidden="true">↗</span></button>)}</section>) : <EmptyState title="표시할 일정이 없어요" description="진행 중인 지원의 전형 일정을 이곳에서 확인할 수 있어요." />}
  </Panel>;
}
