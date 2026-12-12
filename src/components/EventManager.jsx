import React, { useEffect, useRef, useState } from 'react';
import { createId } from '../domain/records.js';
import { validateEvent, eventConflicts, eventDateBounds } from '../domain/events.js';
import { ACCOUNT_EVENT_LIMIT } from '../domain/eventQuota.js';
import { errorMessage } from '../domain/errors.js';
import { ApplicationProgress } from '../domain/applicationState.js';
import { CLOSED_JOB_MESSAGE } from '../domain/recordChanges/ClosedJobPolicyHandler.js';
import { Button, MemberLock } from './ui.jsx';
import useUnsavedChanges from '../hooks/useUnsavedChanges.js';
import { draftChanged } from '../domain/unsavedChanges.js';

export default function EventManager({ job, events, eventUsage, allEvents, jobs, today, busy, onSave, preview = false, onRequireAuth, onEditingChange }) {
  const [editor, setEditor] = useState(null), [removal, setRemoval] = useState(null);
  const [errors, setErrors] = useState({}), [failure, setFailure] = useState('');
  const [saving, setSaving] = useState(false);
  const locked = useRef(false);
  const discard = useUnsavedChanges(!!editor && draftChanged(editor.initial, editor.value));
  useEffect(() => { onEditingChange?.(!!editor || !!removal); }, [!!editor, !!removal, onEditingChange]);
  const bounds = eventDateBounds(today);
  const storedCount = eventUsage?.count ?? allEvents.length;
  const quotaReady = eventUsage?.ready !== false;
  const full = storedCount >= ACCOUNT_EVENT_LIMIT;
  const closed = !preview && !new ApplicationProgress(job.status).acceptsPlanChanges();
  const jobsById = new Map(jobs.map((item) => [item.id, item]));
  const begin = (event = null) => {
    if (preview) return onRequireAuth();
    if (!event && (full || !quotaReady)) return;
    setEditor({ id: event?.id ?? createId(), editing: !!event, revision: job.revision,
      initial: { title: event?.title ?? '', date: event?.date ?? '', time: event?.time ?? '', notes: event?.notes ?? '' }, value: { title: event?.title ?? '', date: event?.date ?? '', time: event?.time ?? '', notes: event?.notes ?? '' } });
    setRemoval(null); setErrors({}); setFailure('');
  };
  const change = (event) => {
    const { name, value } = event.target;
    setEditor((current) => ({ ...current, value: { ...current.value, [name]: value } }));
    setErrors((current) => ({ ...current, [name]: '' }));
  };
  const run = async (action, revision) => {
    if (preview) return onRequireAuth();
    if (locked.current || busy) return;
    locked.current = true; setSaving(true); setFailure('');
    try { await onSave(action, revision); setEditor(null); setRemoval(null); }
    catch (error) { setFailure(errorMessage(error)); }
    finally { locked.current = false; setSaving(false); }
  };
  const submit = (event) => {
    event.preventDefault();
    const result = validateEvent(Object.fromEntries(new FormData(event.currentTarget)), { today, originalDate: editor.editing ? editor.initial.date : undefined }); setErrors(result.errors);
    if (Object.keys(result.errors).length) { document.getElementById(`event-${Object.keys(result.errors)[0]}`)?.focus(); return; }
    return run({ type: editor.editing ? 'eventEdit' : 'eventAdd', id: editor.id, value: result.value }, editor.revision);
  };
  const input = (name) => ({ id: `event-${name}`, name, value: editor.value[name], onChange: change,
    ...(name === 'date' || name === 'time' ? { onInput: change } : {}),
    'aria-invalid': !!errors[name], 'aria-describedby': errors[name] ? `event-${name}-error` : undefined });
  const fieldError = (name) => errors[name] && <p id={`event-${name}-error`} className="field-error" role="alert">{errors[name]}</p>;
  const askRemove = (event) => {
    if (preview) return onRequireAuth();
    setRemoval({ id: event.id, title: event.title, revision: job.revision }); setFailure('');
  };
  const collisions = editor ? eventConflicts(editor.value, allEvents, jobs, { id: editor.editing ? editor.id : null, jobId: job.id }) : [];
  return <section className="detail-section event-manager" aria-label="전형 일정 관리">
    <div className="task-heading"><h3>전형 일정 <span>{events.length}</span></h3><Button variant="text" type="button" onClick={() => begin()} disabled={closed || busy || saving || !!editor || !!removal || (!preview && (full || !quotaReady))}>+ 일정 추가<MemberLock visible={preview} /></Button></div>
    <p className="event-help">날짜·시각은 한국 시간 기준이에요. 새 일정과 날짜 변경은 오늘 기준 앞뒤 1년까지 가능해요.</p>
    <p className="event-help">저장한 일정 {storedCount} / {ACCOUNT_EVENT_LIMIT}개 · 지난 일정과 종료된 공고의 일정 포함</p>
    {closed && <p className="event-help" role="status">{CLOSED_JOB_MESSAGE} 삭제는 할 수 있어요.</p>}
    {!quotaReady && <p className="field-error" role="status">일정 개수 정보의 확인이 필요해요. 관리자 확인 후 새로 불러와주세요.</p>}
    {full && <p className="event-help" role="status">등록 한도에 도달했어요. 기존 일정은 조회·수정·삭제할 수 있고, 삭제하면 다시 추가할 수 있어요.</p>}
    {events.length ? <ul className="detail-list event-items">{[...events].sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`)).map((event) => <li key={event.id}>
      <div className="event-content"><strong>{event.title}</strong><small>{event.date.replaceAll('-', '.')} · {event.time || '시간 미정'}</small>{event.notes && <p>{event.notes}</p>}
        {!!eventConflicts(event, allEvents, jobs, { id: event.id, jobId: job.id }).length && <small className="event-warning">같은 시작 시각의 다른 일정이 있어요.</small>}
      </div>
      <div className="task-actions"><button type="button" onClick={() => begin(event)} disabled={closed || busy || saving || !!editor || !!removal} aria-label={`${event.title} 일정 수정`}>수정<MemberLock visible={preview} /></button><button type="button" onClick={() => askRemove(event)} disabled={busy || saving || !!editor || !!removal} aria-label={`${event.title} 일정 삭제`}>삭제<MemberLock visible={preview} /></button></div>
    </li>)}</ul> : <p className="muted">등록된 일정이 없어요. 면접·시험·발표 일정을 추가해보세요.</p>}
    {removal && <div className="task-removal" role="alert"><p>‘{removal.title}’ 일정을 삭제할까요?</p><div><Button variant="secondary" type="button" onClick={() => { setRemoval(null); setFailure(''); }} disabled={saving}>취소</Button><Button variant="danger" type="button" onClick={() => run({ type: 'eventRemove', id: removal.id }, removal.revision)} disabled={busy || saving}>{saving ? '반영 중…' : '일정 삭제'}</Button></div></div>}
    {editor && <form className="task-editor" onSubmit={submit} noValidate><fieldset disabled={busy || saving}><legend>{editor.editing ? '일정 수정' : '새 일정'}</legend>
      <div className="field"><label htmlFor="event-title">일정명 *</label><input {...input('title')} maxLength={120} autoFocus required placeholder="예: 1차 온라인 면접" />{fieldError('title')}</div>
      <div className="form-grid"><div className="field"><label htmlFor="event-date">일정 날짜 *</label><input {...input('date')} type="date" min={bounds.min} max={bounds.max} required />{fieldError('date')}</div><div className="field"><label htmlFor="event-time">시작 시각</label><input {...input('time')} type="time" />{fieldError('time')}</div></div>
      <div className="field"><label htmlFor="event-notes">일정 메모</label><textarea {...input('notes')} maxLength={2000} rows={2} placeholder="접속 링크, 장소, 준비물을 적어보세요." />{fieldError('notes')}</div>
      {!!collisions.length && <div className="event-conflicts" role="status"><strong>같은 날짜·시작 시각의 일정이 {collisions.length}개 있어요.</strong><ul>{collisions.map((item) => <li key={`${item.jobId}/${item.id}`}>{jobsById.get(item.jobId)?.company} · {item.title}</li>)}</ul><p>원문을 확인해주세요. 안내가 있어도 저장할 수 있어요.</p></div>}
      <p className="task-hint">시각을 모르면 비워 두세요. 종료 시각을 기록하지 않으므로 시간 구간의 겹침은 판단하지 않아요.</p>
      <div className="task-editor__actions"><Button variant="secondary" type="button" onClick={() => { if (discard()) { setEditor(null); setFailure(''); } }}>취소</Button><Button type="submit" disabled={!editor.editing && (full || !quotaReady)}>{saving ? '반영 중…' : editor.editing ? '일정 수정 저장' : '일정 저장'}</Button></div>
    </fieldset></form>}
    {failure && <p className="field-error" role="alert">{failure}</p>}
  </section>;
}
