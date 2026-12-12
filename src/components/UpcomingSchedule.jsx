import React, { useId, useState } from 'react';
import { longDate, shortDate } from '../domain/dates.js';
import { clampCalendarMonth, shiftCalendarMonth, scheduleDateCounts, selectScheduleEvents, scheduleDayCountdown } from '../domain/scheduleCalendar.js';
import { navigate } from '../hooks/useRoute.js';
import { EmptyState, Panel } from './ui.jsx';
import MonthCalendar from './MonthCalendar.jsx';

export default function UpcomingSchedule({ jobs, events, today }) {
  const [selectedDate, setSelectedDate] = useState(null);
  const [monthOffset, setMonthOffset] = useState(0);
  const resultsId = useId();
  const first = clampCalendarMonth(shiftCalendarMonth(today, monthOffset), today);
  const month = first.slice(0, 7);
  const selected = selectedDate?.startsWith(`${month}-`) ? selectedDate : null;
  const countdown = selected ? scheduleDayCountdown(selected, today) : null;
  const monthLabel = `${Number(first.slice(0, 4))}년 ${Number(first.slice(5, 7))}월`;
  const move = (direction) => {
    setMonthOffset((offset) => Math.max(-12, Math.min(12, offset + direction)));
    setSelectedDate(null);
  };
  const jobsById = new Map(jobs.map((job) => [job.id, job]));
  const counts = scheduleDateCounts(events, jobs);
  const matching = selectScheduleEvents(events, jobs, today, selected, month);
  const shown = selected ? matching : matching.slice(0, 2);
  return <Panel title="다가오는 일정" className="schedule-panel" action={<button type="button" className="text-link calendar-today" onClick={() => { setMonthOffset(0); setSelectedDate(today); }}>오늘</button>}>
    <MonthCalendar first={first} today={today} selectedDate={selected} counts={counts} onSelect={setSelectedDate} onPrevious={() => move(-1)} onNext={() => move(1)} resultsId={resultsId} />
    <div className="schedule-results" id={resultsId}>
      <div className={`schedule-selection ${selected ? 'has-date' : ''}`}>
        {countdown ? <div className="calendar-day-summary" role="status">
          <strong className={`calendar-countdown is-${countdown.tone}`} title={countdown.description} aria-label={`오늘 기준 ${countdown.label}, ${countdown.description}`}>{countdown.label}</strong>
          <div><p title={longDate(selected)}>{longDate(selected).replace(/^\d+년\s*/, '')}</p><small>오늘 기준 · 전형 일정 {matching.length}개</small></div>
        </div> : <p role="status">{Number(first.slice(5, 7))}월의 가까운 일정</p>}
        {selected && <button type="button" className="text-link" onClick={() => setSelectedDate(null)}>선택 해제</button>}
      </div>
      <div className="upcoming-list" role="region" aria-label={selected ? `${longDate(selected)} 전형 일정` : `${monthLabel} 다가오는 전형 일정`}>
        {shown.length ? shown.map((event) => <button type="button" className="schedule-row" key={`${event.jobId}/${event.id}`} onClick={() => navigate(`/jobs/${event.jobId}`)}>
          <span className="date-chip"><small>{Number(event.date.slice(5, 7))}월</small><strong>{Number(event.date.slice(8))}</strong></span>
          <span className="schedule-row__body"><strong>{jobsById.get(event.jobId).company} · {event.title}</strong><small>{shortDate(event.date)} · {event.time || '시간 미정'}</small></span>
        </button>) : <EmptyState title={selected ? '선택한 날짜에 일정이 없어요' : '이 달에 다가오는 일정이 없어요'} description={selected ? '다른 날짜를 선택하거나 공고 상세에서 일정을 추가해보세요.' : undefined} />}
      </div>
    </div>
    <button type="button" className="text-link schedule-panel__link" onClick={() => navigate('/schedule')}>일정 전체 보기</button>
  </Panel>;
}
