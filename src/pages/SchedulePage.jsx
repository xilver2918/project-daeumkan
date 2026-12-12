import React, { useId, useState } from 'react';
import { addDays, longDate, shortDate } from '../domain/dates.js';
import { ACCOUNT_EVENT_LIMIT } from '../domain/eventQuota.js';
import { eventConflicts } from '../domain/events.js';
import { clampCalendarMonth, clampScheduleDate, calendarEventsByDate, scheduleDateCounts, scheduleDayCountdown, selectScheduleEvents, selectUpcomingScheduleEvents, shiftCalendarMonth, UPCOMING_SCHEDULE_DAYS } from '../domain/scheduleCalendar.js';
import { navigate } from '../hooks/useRoute.js';
import MonthCalendar from '../components/MonthCalendar.jsx';
import { EmptyState, Panel, StatusBadge } from '../components/ui.jsx';

export default function SchedulePage({ jobs, events, eventUsage, today, preview = false }) {
  const [chosenDate, setChosenDate] = useState(null);
  const [chosenMonth, setChosenMonth] = useState(null);
  const selectedDate = clampScheduleDate(chosenDate ?? today, today);
  const first = clampCalendarMonth(chosenMonth ?? today, today);
  const resultsId = useId();
  const storedCount = eventUsage?.count ?? events.length;
  const jobsById = new Map(jobs.map((job) => [job.id, job]));
  const counts = scheduleDateCounts(events, jobs);
  const selectedEvents = selectScheduleEvents(events, jobs, today, selectedDate);
  const upcoming = selectUpcomingScheduleEvents(events, jobs, today);
  const countdown = scheduleDayCountdown(selectedDate, today);
  const monthCount = [...counts].reduce((sum, [date, count]) => date.startsWith(first.slice(0, 7)) ? sum + count : sum, 0);
  const moveMonth = (offset) => {
    const next = clampCalendarMonth(shiftCalendarMonth(first, offset), today);
    setChosenMonth(next); setChosenDate(clampScheduleDate(next, today));
  };
  const goToday = () => { setChosenMonth(null); setChosenDate(null); };
  const openJob = (id) => navigate('/schedule/' + id);
  return <div className="schedule-workspace">
    <Panel title="월별 일정" className="schedule-month-panel" action={<span className="subtle-label">저장한 일정 {storedCount} / {ACCOUNT_EVENT_LIMIT}개</span>}>
      <p className="schedule-page-help">날짜를 선택해 그날의 전형 일정을 확인하세요. 이 달의 전형 일정 {monthCount}개 · 한국 시간 기준</p>
      {eventUsage?.ready === false && <p className="field-error" role="status">일정 개수 정보의 확인이 필요해요. 관리자 확인 후 새로 불러와주세요.</p>}
      {storedCount >= ACCOUNT_EVENT_LIMIT && <p className="event-help" role="status">일정 300개를 모두 사용 중이에요. 기존 일정을 삭제하면 새 일정을 추가할 수 있어요.</p>}
      <MonthCalendar first={first} today={today} selectedDate={selectedDate} counts={counts} eventsByDate={calendarEventsByDate(events, jobs)} onSelect={setChosenDate} onPrevious={() => moveMonth(-1)} onNext={() => moveMonth(1)} onToday={goToday} resultsId={resultsId} large />
      <div className="calendar-legend" aria-hidden="true"><span><i className="legend-today" />오늘</span><span><i className="legend-selected" />선택한 날짜</span><span><i className="legend-event" />일정 있는 날</span></div>
    </Panel>

    <Panel title="선택한 날짜의 일정" className="selected-schedule-panel" action={<span className="subtle-label">{selectedEvents.length}개 일정</span>}>
      <div className="selected-day-heading" role="status"><h3>{longDate(selectedDate)}</h3><span className={'calendar-countdown is-' + countdown.tone} aria-label={'오늘 기준 ' + countdown.label + ', ' + countdown.description}>{countdown.label}</span></div>
      <div id={resultsId} role="region" aria-label={longDate(selectedDate) + ' 일정 상세'}>
        {selectedEvents.length ? <div className="selected-event-list">{selectedEvents.map((event) => {
          const job = jobsById.get(event.jobId);
          const conflicts = eventConflicts(event, events, jobs, { id: event.id, jobId: event.jobId });
          return <button type="button" className="schedule-detail-card" key={event.jobId + '/' + event.id} onClick={() => openJob(event.jobId)}>
            <time className="schedule-detail-time">{event.time || '시간 미정'}</time>
            <span className="schedule-detail-body"><small>{job.company}</small><strong>{event.title}</strong><span>{job.title}</span>{event.notes && <span className="schedule-event-notes">{event.notes}</span>}{!!conflicts.length && <span className="schedule-conflict">같은 시작 시각의 다른 일정이 {conflicts.length}개 있어요.</span>}</span>
            <StatusBadge status={job.status} /><span className="schedule-open-arrow" aria-hidden="true">↗</span>
          </button>;
        })}</div> : <EmptyState title={selectedDate === today ? '오늘 등록된 일정이 없어요' : '선택한 날짜에 일정이 없어요'} description="다른 날짜를 선택하거나 공고 상세에서 전형 일정을 추가해보세요." action={<button type="button" className="text-link" onClick={() => navigate('/jobs')}>{preview ? '예시 공고 보기' : '내 공고 보기'}</button>} />}
      </div>
      <p className="schedule-page-help">{preview ? '예시 일정을 둘러보세요. 일정 추가·변경은 로그인 후 이용할 수 있어요.' : '일정을 누르면 연결된 공고에서 전형 내용을 확인·관리할 수 있어요.'}</p>
    </Panel>

    <Panel title={'앞으로 ' + UPCOMING_SCHEDULE_DAYS + '일 이내 일정'} className="next-schedule-panel" action={<span className="subtle-label">{upcoming.length}개 일정</span>}>
      <p className="schedule-page-help">오늘 기준 D-DAY ~ D-{UPCOMING_SCHEDULE_DAYS} · {shortDate(today)} ~ {shortDate(addDays(today, UPCOMING_SCHEDULE_DAYS))}</p>
      <div role="region" aria-label="오늘부터 10일 이내 전형 일정">
        {upcoming.length ? <div className="next-event-list">{upcoming.map((event) => {
          const job = jobsById.get(event.jobId), dday = scheduleDayCountdown(event.date, today);
          return <button type="button" className="schedule-next-row" key={event.jobId + '/' + event.id} onClick={() => openJob(event.jobId)}>
            <span className="next-event-date"><strong>{shortDate(event.date)}</strong><small>{event.time || '시간 미정'}</small></span>
            <span className="next-event-body"><small>{job.company}</small><strong>{event.title}</strong></span>
            <span className={'calendar-countdown is-' + dday.tone}>{dday.label}</span><span className="schedule-open-arrow" aria-hidden="true">↗</span>
          </button>;
        })}</div> : <EmptyState title="10일 이내에 예정된 전형 일정이 없어요" description="달력에서 다른 날짜의 일정을 확인할 수 있어요." />}
      </div>
    </Panel>
  </div>;
}
