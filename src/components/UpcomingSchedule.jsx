import React, { useId, useState } from 'react';
import { longDate, shortDate } from '../domain/dates.js';
import { calendarMonthDates, shiftCalendarMonth, scheduleDateCounts, selectScheduleEvents, scheduleDayCountdown } from '../domain/scheduleCalendar.js';
import { navigate } from '../hooks/useRoute.js';
import { EmptyState, Panel } from './ui.jsx';

const WEEKDAYS = ['월', '화', '수', '목', '금', '토', '일'];

export default function UpcomingSchedule({ jobs, events, today }) {
  const [selectedDate, setSelectedDate] = useState(null);
  const [monthOffset, setMonthOffset] = useState(0);
  const resultsId = useId();
  const first = shiftCalendarMonth(today, monthOffset);
  const month = first.slice(0, 7);
  const dates = calendarMonthDates(first);
  const selected = selectedDate?.startsWith(`${month}-`) ? selectedDate : null;
  const countdown = selected ? scheduleDayCountdown(selected, today) : null;
  const monthLabel = `${Number(first.slice(0, 4))}년 ${Number(first.slice(5, 7))}월`;
  const move = (direction) => {
    setMonthOffset((offset) => offset + direction);
    setSelectedDate(null);
  };
  const jobsById = new Map(jobs.map((job) => [job.id, job]));
  const counts = scheduleDateCounts(events, jobs);
  const matching = selectScheduleEvents(events, jobs, today, selected, month);
  const shown = selected ? matching : matching.slice(0, 2);
  return <Panel title="다가오는 일정" className="schedule-panel" action={<button type="button" className="text-link calendar-today" onClick={() => { setMonthOffset(0); setSelectedDate(today); }}>오늘</button>}>
    <div className="schedule-calendar">
      <div className="calendar-toolbar">
        <div className="calendar-period-nav"><button type="button" className="calendar-period-button" aria-label="이전 달" onClick={() => move(-1)}>‹</button><span className="calendar-period-label" role="status" aria-label={`표시 월 ${monthLabel}`}>{monthLabel}</span><button type="button" className="calendar-period-button" aria-label="다음 달" onClick={() => move(1)}>›</button></div>
      </div>
      <div className="calendar-weekdays" aria-hidden="true">{WEEKDAYS.map((day) => <span key={day}>{day}</span>)}</div>
      <div className="month-grid" role="group" aria-label={`${monthLabel} 일정 날짜 선택`}>{dates.map((date, index) => date ? <button type="button" key={date}
        className={`calendar-day ${date === today ? 'is-today' : ''} ${date === selected ? 'is-selected' : ''}`}
        aria-current={date === today ? 'date' : undefined} aria-pressed={date === selected} aria-controls={resultsId}
        aria-label={`${longDate(date)}, 일정 ${counts.get(date) ?? 0}개`} onClick={() => setSelectedDate(date)}>
        <strong>{Number(date.slice(8))}</strong><i className={`calendar-dot ${counts.has(date) ? 'has-events' : ''}`} aria-hidden="true" />
      </button> : <span key={`empty-${index}`} className="calendar-placeholder" aria-hidden="true" />)}</div>
    </div>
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
