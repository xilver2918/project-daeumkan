import React, { useId, useState } from 'react';
import { addDays, daysUntil, longDate, shortDate, weekDates } from '../domain/dates.js';
import { calendarWindow, scheduleDateCounts, selectScheduleEvents } from '../domain/scheduleCalendar.js';
import { navigate } from '../hooks/useRoute.js';
import { EmptyState, Panel } from './ui.jsx';

const WEEKDAYS = ['월', '화', '수', '목', '금', '토', '일'];

export default function UpcomingSchedule({ jobs, events, today }) {
  const [selectedDate, setSelectedDate] = useState(null);
  const [expanded, setExpanded] = useState(false);
  const [weekOffset, setWeekOffset] = useState(0);
  const resultsId = useId();
  const calendarId = useId();
  const dates = calendarWindow(addDays(today, weekOffset * 7), expanded ? 4 : 1);
  const first = dates[0], last = dates.at(-1);
  const monthLabel = first.slice(0, 7) === last.slice(0, 7)
    ? `${first.slice(0, 4)}년 ${Number(first.slice(5, 7))}월`
    : `${first.slice(0, 4)}.${Number(first.slice(5, 7))} – ${last.slice(0, 4)}.${Number(last.slice(5, 7))}`;
  const move = (direction) => {
    setWeekOffset((offset) => offset + direction * (expanded ? 4 : 1));
    setSelectedDate(null);
  };
  const toggleExpanded = () => {
    // 선택한 날이 접힌 달력에서도 보이도록 그 주를 기준으로 접는다.
    if (expanded && selectedDate) setWeekOffset(daysUntil(weekDates(selectedDate)[0], weekDates(today)[0]) / 7);
    setExpanded((value) => !value);
  };
  const jobsById = new Map(jobs.map((job) => [job.id, job]));
  const counts = scheduleDateCounts(events, jobs);
  const matching = selectScheduleEvents(events, jobs, today, selectedDate);
  const shown = selectedDate ? matching : matching.slice(0, 2);
  return <Panel title="다가오는 일정" className="schedule-panel" action={<button type="button" className="calendar-expand" aria-label={expanded ? '달력 1주로 접기' : '달력 4주로 펼치기'} aria-expanded={expanded} aria-controls={calendarId} onClick={toggleExpanded}><span aria-hidden="true">{expanded ? '−' : '+'}</span></button>}>
    <div className="schedule-calendar">
      <div className="calendar-toolbar">
        <div className="calendar-period-nav"><button type="button" className="calendar-period-button" aria-label={expanded ? '이전 4주' : '이전 주'} onClick={() => move(-1)}>‹</button><span className="calendar-period-label" role="status" aria-label={`표시 기간 ${longDate(first)}부터 ${longDate(last)}까지`}>{monthLabel}</span><button type="button" className="calendar-period-button" aria-label={expanded ? '다음 4주' : '다음 주'} onClick={() => move(1)}>›</button></div>
        <button type="button" className="text-link calendar-today" onClick={() => { setWeekOffset(0); setSelectedDate(today); }}>오늘</button>
      </div>
      <div className="calendar-weekdays" aria-hidden="true">{WEEKDAYS.map((day) => <span key={day}>{day}</span>)}</div>
      <div className={`week-strip ${expanded ? 'is-expanded' : ''}`} id={calendarId} role="group" aria-label="일정 날짜 선택">{dates.map((date) => <button type="button" key={date}
        className={`week-day ${date === today ? 'is-today' : ''} ${date === selectedDate ? 'is-selected' : ''}`}
        aria-current={date === today ? 'date' : undefined} aria-pressed={date === selectedDate} aria-controls={resultsId}
        aria-label={`${longDate(date)}, 일정 ${counts.get(date) ?? 0}개`} onClick={() => setSelectedDate(date)}>
        <span className="calendar-month-hint" aria-hidden="true">{date.endsWith('-01') ? `${Number(date.slice(5, 7))}월` : ''}</span><strong>{Number(date.slice(8))}</strong><i className={`calendar-dot ${counts.has(date) ? 'has-events' : ''}`} aria-hidden="true" />
      </button>)}</div>
    </div>
    <div className="schedule-results" id={resultsId}>
      <div className="schedule-selection"><p role="status">{selectedDate ? `${longDate(selectedDate)} · ${matching.length}개` : '가까운 일정 · 날짜를 선택해 그날의 일정을 확인하세요'}</p>{selectedDate && <button type="button" className="text-link" onClick={() => setSelectedDate(null)}>선택 해제</button>}</div>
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
