import React from 'react';
import { daysUntil, shortDate, weekDates } from '../domain/dates.js';
import { CLOSED_STATUSES, dashboardSummary, deadlineLabel, STATUSES, visibleTasks } from '../domain/jobs.js';
import { navigate } from '../hooks/useRoute.js';
import { EmptyState, Panel, StatusBadge } from '../components/ui.jsx';

function TaskRow({ task, job, today, onToggle }) {
  const days = daysUntil(task.dueDate, today);
  const due = days === null ? '기한 미정' : days < 0 ? `${-days}일 지남` : days === 0 ? `오늘 ${task.dueTime}`.trim() : days === 1 ? '내일' : shortDate(task.dueDate);
  return <div className="task-row"><input type="checkbox" checked={false} onChange={() => onToggle(task.id)} aria-label={`${task.title} 완료`} /><div className="task-row__body"><button className="task-row__title" onClick={() => navigate(`/jobs/${job.id}`)}>{task.title}</button><p>{job.company} · {job.title}</p></div><span className={`task-row__due ${days !== null && days < 0 ? 'is-overdue' : ''}`}>{due}</span></div>;
}

export default function Dashboard({ jobs, tasks, events, today, onToggleTask, onAdd }) {
  const summary = dashboardSummary(jobs, events, today);
  const pending = visibleTasks(tasks, jobs).sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999') || a.dueTime.localeCompare(b.dueTime));
  const jobsById = new Map(jobs.map((job) => [job.id, job]));
  const upcoming = events.filter((event) => event.date >= today && jobsById.has(event.jobId) && !CLOSED_STATUSES.has(jobsById.get(event.jobId).status)).sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));
  const recent = [...jobs].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 3);
  const stageCounts = STATUSES.map((label) => ({ label, count: jobs.filter((job) => job.status === label).length })).filter((stage) => stage.count);
  return <div className="dashboard-grid">
    {[['지원 진행 중', summary.active, '지원 이후의 진행 상황'], ['마감 임박', summary.urgent, '3일 이내 마감 · 아직 지원 전'], ['이번 주 일정', summary.events, '이번 주에 예정된 전형']].map(([title, count, hint]) => <section key={title} className="summary-card"><h2>{title}</h2><div><strong>{String(count).padStart(2, '0')}</strong><span>건</span></div><p>{hint}</p></section>)}
    <Panel title="오늘 챙길 일" className="task-panel span-2" action={<span className="subtle-label">{pending.length}개의 할 일</span>} subtitle={<><span>다가오는 기한 순</span><span className="auto-label">자동 정리</span></>}>
      <div className="task-list">{pending.length ? pending.slice(0, 3).map((task) => <TaskRow key={task.id} task={task} job={jobsById.get(task.jobId)} today={today} onToggle={onToggleTask} />) : <EmptyState title="지금 챙길 일을 모두 마쳤어요" description="다음 일정도 여유 있게 준비해보세요." />}</div>
      <div className="panel__footer"><span>완료한 일은 체크해서 정리하세요.</span><button className="text-link" onClick={() => navigate('/jobs')}>내 공고 보기</button></div>
    </Panel>
    <Panel title="다가오는 일정" className="schedule-panel" action={<span className="subtle-label">{Number(today.slice(5, 7))}월</span>}>
      <div className="week-strip">{weekDates(today).map((date, index) => <div key={date} className={`week-day ${date === today ? 'is-today' : ''}`} aria-current={date === today ? 'date' : undefined}><span>{['월', '화', '수', '목', '금', '토', '일'][index]}</span><strong>{Number(date.slice(8))}</strong></div>)}</div>
      <div className="upcoming-list">{upcoming.length ? upcoming.slice(0, 2).map((event) => <button className="schedule-row" key={event.id} onClick={() => navigate(`/jobs/${event.jobId}`)}><span className="date-chip"><small>{Number(event.date.slice(5, 7))}월</small><strong>{Number(event.date.slice(8))}</strong></span><span className="schedule-row__body"><strong>{jobsById.get(event.jobId).company} · {event.title}</strong><small>{shortDate(event.date)} · {event.time}</small></span></button>) : <EmptyState title="다가오는 일정이 없어요" />}</div>
      <button className="text-link schedule-panel__link" onClick={() => navigate('/schedule')}>일정 전체 보기</button>
    </Panel>
    <Panel title="최근 저장한 공고" className="recent-panel span-2" action={<button className="text-link" onClick={() => navigate('/jobs')}>내 공고 전체 보기</button>}>
      {recent.length ? <div className="table-scroll"><table className="job-table job-table--compact"><thead><tr><th>기업 / 직무</th><th>접수 마감</th><th>지원 상태</th></tr></thead><tbody>{recent.map((job) => <tr key={job.id}><td><button className="company-link" onClick={() => navigate(`/jobs/${job.id}`)}>{job.company}</button><small>{job.title}</small></td><td>{deadlineLabel(job, today)}</td><td><StatusBadge status={job.status} /></td></tr>)}</tbody></table></div> : <EmptyState title="아직 담아둔 공고가 없어요" action={<button className="text-link" onClick={onAdd}>첫 공고 추가하기</button>} />}
    </Panel>
    <Panel title="지원 현황" className="stages-panel" subtitle={`저장한 공고 ${jobs.length}건의 현재 단계`}>
      {stageCounts.length ? <div className="stage-list">{stageCounts.map(({ label, count }) => <div className="stage-row" key={label}><div><span>{label}</span><strong>{String(count).padStart(2, '0')}</strong></div><div className="stage-track" role="img" aria-label={`${label} ${count}건, 전체 ${jobs.length}건 중 ${Math.round(count / jobs.length * 100)}%`}><span style={{ width: `${count / jobs.length * 100}%` }} /></div></div>)}</div> : <EmptyState title="첫 지원 기록을 기다리고 있어요" />}
    </Panel>
  </div>;
}
