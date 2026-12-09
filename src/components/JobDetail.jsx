import React, { useState } from 'react';
import { deadlineLabel, STATUSES } from '../domain/jobs.js';
import { shortDate } from '../domain/dates.js';
import { Button, Dialog, StatusBadge } from './ui.jsx';

export default function JobDetail({ job, today, tasks, events, onClose, onEdit, onDelete, onStatus, onToggleTask, busy = false, preview = false }) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  return <Dialog title={job.company} description={job.title} onClose={onClose} wide>
    <fieldset className="job-detail detail-controls" disabled={busy} aria-busy={busy}>
      <div className="detail-meta"><StatusBadge status={job.status} /><span>{job.region || '지역 미입력'} · {job.employmentType}</span></div>
      <dl className="detail-facts"><div><dt>접수 마감</dt><dd>{deadlineLabel(job, today)}</dd></div><div><dt>공고 원문</dt><dd>{job.sourceUrl ? <a href={job.sourceUrl} target="_blank" rel="noopener noreferrer">원문 열기 ↗</a> : '등록한 링크가 없어요'}</dd></div></dl>
      <div className="detail-status"><label htmlFor="job-status">현재 지원 상태</label><select id="job-status" value={job.status} onChange={(event) => onStatus(job.id, event.target.value)}>{STATUSES.map((status) => <option key={status}>{status}</option>)}</select></div>
      <section className="detail-section"><h3>나의 메모</h3><p className="detail-notes">{job.notes || '아직 작성한 메모가 없어요.'}</p></section>
      <div className="detail-columns"><section className="detail-section"><h3>준비할 일 <span>{tasks.length}</span></h3>{tasks.length ? <ul className="detail-list">{tasks.map((task) => <li key={task.id}><label className={`detail-task ${task.completed ? 'is-done' : ''}`}><input type="checkbox" checked={task.completed} onChange={() => onToggleTask(task.id)} /><span>{task.title}<small>{shortDate(task.dueDate)} {task.dueTime}</small></span></label></li>)}</ul> : <p className="muted">등록된 할 일이 없어요.</p>}</section><section className="detail-section"><h3>전형 일정 <span>{events.length}</span></h3>{events.length ? <ul className="detail-list">{events.map((event) => <li key={event.id}><strong>{event.title}</strong><small>{shortDate(event.date)} · {event.time}</small></li>)}</ul> : <p className="muted">등록된 일정이 없어요.</p>}</section></div>
      {!!job.history.length && <section className="detail-section"><h3>상태 변경 이력</h3><ul className="history-list">{[...job.history].reverse().map((item) => <li key={item.id}><span>{item.from} → <strong>{item.to}</strong></span><time>{new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(item.at))}</time></li>)}</ul></section>}
      {confirmDelete ? <div className="delete-confirm" role="alert"><strong>이 공고를 삭제할까요?</strong><p>연결된 할 일과 일정도 {preview ? '미리보기에서 ' : ''}함께 삭제됩니다.</p><div><Button variant="secondary" onClick={() => setConfirmDelete(false)}>돌아가기</Button><Button variant="danger" onClick={() => onDelete(job.id)}>공고 삭제</Button></div></div> : <div className="detail-footer"><Button variant="text" className="danger-text" onClick={() => setConfirmDelete(true)}>공고 삭제</Button><Button variant="secondary" onClick={() => onEdit(job)}>정보 수정</Button></div>}
    </fieldset>
  </Dialog>;
}
