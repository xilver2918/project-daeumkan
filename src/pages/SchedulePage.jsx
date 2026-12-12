import React, { useState } from 'react';
import { longDate, shortDate } from '../domain/dates.js';
import { CLOSED_STATUSES } from '../domain/jobs.js';
import { eventConflicts } from '../domain/events.js';
import { navigate } from '../hooks/useRoute.js';
import { EmptyState, Panel, StatusBadge } from '../components/ui.jsx';

export default function SchedulePage({ jobs, events, today, preview = false }) {
  const [showPast, setShowPast] = useState(false);
  const jobsById = new Map(jobs.map((job) => [job.id, job]));
  const filtered = events.filter((event) => jobsById.has(event.jobId) && !CLOSED_STATUSES.has(jobsById.get(event.jobId).status) && (showPast || event.date >= today)).sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));
  const groups = [...new Set(filtered.map((event) => event.date))];
  return <Panel title="전형 일정" action={<label className="toggle-label"><input type="checkbox" checked={showPast} onChange={(event) => setShowPast(event.target.checked)} />지난 일정 포함</label>} className="calendar-panel">
    <p className="event-help">{preview ? '예시 전형 일정을 둘러보세요. 일정 추가·변경은 로그인 후 이용할 수 있어요.' : '공고 상세에서 일정을 추가·수정·삭제할 수 있어요.'} 날짜·시각은 한국 시간 기준입니다.</p>
    {groups.length ? groups.map((date) => <section className="schedule-group" key={date}><h3><span className="date-label">{shortDate(date)}</span>{longDate(date)}{date === today && <span className="badge badge--green">오늘</span>}</h3>{filtered.filter((event) => event.date === date).map((event) => <button className="agenda-row" key={`${event.jobId}/${event.id}`} onClick={() => navigate(`/jobs/${event.jobId}`)}><time>{event.time || '시간 미정'}</time><span className="agenda-row__body"><strong>{jobsById.get(event.jobId).company} · {event.title}</strong><small>{event.notes}</small>{!!eventConflicts(event, filtered, jobs, { id: event.id, jobId: event.jobId }).length && <small className="event-warning">같은 시작 시각의 다른 일정이 있어요.</small>}</span><StatusBadge status={jobsById.get(event.jobId).status} /><span aria-hidden="true">↗</span></button>)}</section>) : <EmptyState title="표시할 일정이 없어요" description="공고 상세에서 면접·시험·발표 일정을 등록해보세요." action={<button className="text-link" onClick={() => navigate('/jobs')}>{preview ? '예시 공고 보기' : '내 공고에서 일정 추가하기'}</button>} />}
  </Panel>;
}
