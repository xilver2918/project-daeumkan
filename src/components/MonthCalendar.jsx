import React from 'react';
import { longDate } from '../domain/dates.js';
import { calendarMonthDates, CALENDAR_TAPES_LIMIT } from '../domain/scheduleCalendar.js';
import { Button } from './ui.jsx';
import CalendarEventTape from './CalendarEventTape.jsx';
import { eventDateBounds } from '../domain/events.js';

const WEEKDAYS = ['월', '화', '수', '목', '금', '토', '일'];

export default function MonthCalendar({ first, today, selectedDate, counts, eventsByDate = new Map(), onSelect, onPrevious, onNext, onToday, resultsId, large = false }) {
  const dates = calendarMonthDates(first);
  const bounds = eventDateBounds(today);
  const monthLabel = `${Number(first.slice(0, 4))}년 ${Number(first.slice(5, 7))}월`;
  return <div className={`schedule-calendar ${large ? 'schedule-calendar--large' : ''}`}>
    <div className="calendar-toolbar">
      <div className="calendar-period-nav"><button type="button" className="calendar-period-button" aria-label="이전 달" onClick={onPrevious} disabled={first.slice(0, 7) <= bounds.min.slice(0, 7)}>‹</button><span className="calendar-period-label" role="status" aria-label={`표시 월 ${monthLabel}`}>{monthLabel}</span><button type="button" className="calendar-period-button" aria-label="다음 달" onClick={onNext} disabled={first.slice(0, 7) >= bounds.max.slice(0, 7)}>›</button></div>
      {onToday && <Button type="button" variant="secondary" onClick={onToday}>오늘</Button>}
    </div>
    <div className="calendar-weekdays" aria-hidden="true">{WEEKDAYS.map((day) => <span key={day}>{day}</span>)}</div>
    <div className="month-grid" role="group" aria-label={`${monthLabel} 일정 날짜 선택`}>{dates.map((date, index) => date ? <button type="button" key={date}
      className={`calendar-day ${date === today ? 'is-today' : ''} ${date === selectedDate ? 'is-selected' : ''} ${index % 7 >= 5 ? 'is-weekend' : ''}`}
      aria-current={date === today ? 'date' : undefined} aria-pressed={date === selectedDate} aria-controls={resultsId}
      disabled={date < bounds.min || date > bounds.max}
      aria-label={`${longDate(date)}, 일정 ${counts.get(date) ?? 0}개`} onClick={() => onSelect(date)}>
      <strong>{Number(date.slice(8))}</strong>
      {large && date === today && <span className="calendar-today-label" aria-hidden="true">오늘</span>}
      {large ? <span className="calendar-day-events">{(eventsByDate.get(date) ?? []).slice(0, CALENDAR_TAPES_LIMIT).map((event, i) => <CalendarEventTape key={`${event.jobId}/${event.id}`} event={event} tone={i % 2} />)}{(counts.get(date) ?? 0) > CALENDAR_TAPES_LIMIT && <span className="calendar-more-events">+{counts.get(date) - CALENDAR_TAPES_LIMIT}개</span>}</span>
        : <i className={`calendar-dot ${counts.has(date) ? 'has-events' : ''}`} aria-hidden="true" />}
    </button> : <span key={`empty-${index}`} className="calendar-placeholder" aria-hidden="true" />)}</div>
  </div>;
}
