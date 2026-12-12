import React, { useId, useState } from 'react';
import { longDate, shortDate, weekDates } from '../domain/dates.js';
import { scheduleDateCounts, selectScheduleEvents } from '../domain/scheduleCalendar.js';
import { navigate } from '../hooks/useRoute.js';
import { EmptyState, Panel } from './ui.jsx';

const WEEKDAYS = ['월', '화', '수', '목', '금', '토', '일'];

export default function UpcomingSchedule({ jobs, events, today }) {
  const [selectedDate, setSelectedDate] = useState(null);
  const resultsId = useId();
  const jobsById = new Map(jobs.map((job) => [job.id, job]));
  const counts = scheduleDateCounts(events, jobs);
  const matching = selectScheduleEvents(events, jobs, today, selectedDate);
  const shown = selectedDate ? matching : matching.slice(0, 2);
  return <Panel title="다가오는 일정" className="schedule-panel" action={<span className="subtle-label">{Number(today.slice(5, 7))}월</span>}>
    <div className="schedule-calendar">
      <div className="week-strip" role="group" aria-label="일정 날짜 선택">{weekDates(today).map((date, index) => <button type="button" key={date}
        className={`week-day ${date === today ? 'is-today' : ''} ${date === selectedDate ? 'is-selected' : ''}`}
        aria-current={date === today ? 'date' : undefined} aria-pressed={date === selectedDate} aria-controls={resultsId}
        aria-label={`${longDate(date)}, 일정 ${counts.get(date) ?? 0}개`} onClick={() => setSelectedDate(date)}>
        <span>{WEEKDAYS[index]}</span><strong>{Number(date.slice(8))}</strong><i className={`calendar-dot ${counts.has(date) ? 'has-events' : ''}`} aria-hidden="true" />
      </button>)}</div>
    </div>
    <div className="schedule-results" id={resultsId}>
      {selectedDate && <div className="schedule-selection"><p role="status">{longDate(selectedDate)} · {matching.length}개</p><button type="button" className="text-link" onClick={() => setSelectedDate(null)}>선택 해제</button></div>}
      <div className="upcoming-list" role="region" aria-label={selectedDate ? `${longDate(selectedDate)} 전형 일정` : '다가오는 전형 일정'}>
        {shown.length ? shown.map((event) => <button type="button" className="schedule-row" key={`${event.jobId}/${event.id}`} onClick={() => navigate(`/jobs/${event.jobId}`)}>
          <span className="date-chip"><small>{Number(event.date.slice(5, 7))}월</small><strong>{Number(event.date.slice(8))}</strong></span>
          <span className="schedule-row__body"><strong>{jobsById.get(event.jobId).company} · {event.title}</strong><small>{shortDate(event.date)} · {event.time || '시간 미정'}</small></span>
        </button>) : <EmptyState title={selectedDate ? '선택한 날짜에 일정이 없어요' : '다가오는 일정이 없어요'} description={selectedDate ? '다른 날짜를 선택하거나 공고 상세에서 일정을 추가해보세요.' : undefined} />}
      </div>
    </div>
    <button type="button" className="text-link schedule-panel__link" onClick={() => navigate('/schedule')}>일정 전체 보기</button>
  </Panel>;
}
