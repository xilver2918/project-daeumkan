import React, { useEffect, useState } from 'react';
import { deadlineLabel, STATUSES } from '../domain/jobs.js';
import { Button, Dialog, MemberLock, StatusBadge } from './ui.jsx';
import TaskManager from './TaskManager.jsx';
import EventManager from './EventManager.jsx';

export default function JobDetail({ job, today, eventUsage, tasks, events, allEvents, jobs, onClose, onEdit, onDelete, onStatus, onToggleTask, onTaskSave, onEventSave, busy = false, preview = false, onRequireAuth, onEditingChange }) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [taskEditing, setTaskEditing] = useState(false);
  const [eventEditing, setEventEditing] = useState(false);
  const editing = taskEditing || eventEditing;
  useEffect(() => {
    onEditingChange?.(editing || confirmDelete);
    return () => onEditingChange?.(false);
  }, [editing, confirmDelete, onEditingChange]);
  return <Dialog title={job.company} description={job.title} onClose={onClose} wide>
    <fieldset className="job-detail detail-controls" disabled={busy} aria-busy={busy}>
      <div className="detail-meta"><StatusBadge status={job.status} /><span>{job.region || '지역 미입력'} · {job.employmentType}</span></div>
      <dl className="detail-facts"><div><dt>접수 마감</dt><dd>{deadlineLabel(job, today)}</dd></div><div><dt>공고 원문</dt><dd>{job.sourceUrl ? <a href={job.sourceUrl} target="_blank" rel="noopener noreferrer">원문 열기 ↗</a> : '등록한 링크가 없어요'}</dd></div></dl>
      <div className="detail-status"><label htmlFor="job-status">현재 지원 상태</label>{preview ? <button id="job-status" type="button" className="member-status" onClick={onRequireAuth} aria-label="지원 상태 변경 (회원 전용)">{job.status}<MemberLock visible /></button> : <select id="job-status" disabled={editing || confirmDelete} value={job.status} onChange={(event) => onStatus(job.id, event.target.value)}>{STATUSES.map((status) => <option key={status}>{status}</option>)}</select>}</div>
      <section className="detail-section"><h3>나의 메모</h3><p className="detail-notes">{job.notes || '아직 작성한 메모가 없어요.'}</p></section>
      <TaskManager job={job} tasks={tasks} busy={busy || eventEditing || confirmDelete} onEditingChange={setTaskEditing} onSave={onTaskSave} onToggleTask={onToggleTask} preview={preview} onRequireAuth={onRequireAuth} />
      <EventManager eventUsage={eventUsage} today={today} job={job} events={events} allEvents={allEvents} jobs={jobs} busy={busy || taskEditing || confirmDelete} onEditingChange={setEventEditing} onSave={onEventSave} preview={preview} onRequireAuth={onRequireAuth} />
      {editing && <p className="task-hint" role="status">작성 중인 항목을 저장하거나 취소한 뒤 다른 정보를 변경할 수 있어요.</p>}
      {!!job.history.length && <section className="detail-section"><h3>상태 변경 이력</h3><ul className="history-list">{[...job.history].reverse().map((item) => <li key={item.id}><span>{item.from} → <strong>{item.to}</strong></span><time>{new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(item.at))}</time></li>)}</ul></section>}
      {confirmDelete ? <div className="delete-confirm" role="alert"><strong>이 공고를 삭제할까요?</strong><p>연결된 할 일과 일정도 함께 삭제됩니다.</p><div><Button variant="secondary" onClick={() => setConfirmDelete(false)}>돌아가기</Button><Button variant="danger" onClick={() => onDelete(job.id)}>공고 삭제</Button></div></div> : <div className="detail-footer"><Button variant="text" className="danger-text" disabled={editing} onClick={() => preview ? onRequireAuth() : setConfirmDelete(true)}>공고 삭제<MemberLock visible={preview} /></Button><Button variant="secondary" disabled={editing} onClick={() => onEdit(job)}>정보 수정<MemberLock visible={preview} /></Button></div>}
    </fieldset>
  </Dialog>;
}
