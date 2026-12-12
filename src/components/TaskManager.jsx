import React, { useEffect, useRef, useState } from 'react';
import { createId } from '../domain/records.js';
import { shortDate } from '../domain/dates.js';
import { errorMessage } from '../domain/errors.js';
import { validateTask } from '../domain/tasks.js';
import { ApplicationProgress } from '../domain/applicationState.js';
import { CLOSED_JOB_MESSAGE } from '../domain/recordChanges/ClosedJobPolicyHandler.js';
import { Button, MemberLock } from './ui.jsx';
import useUnsavedChanges from '../hooks/useUnsavedChanges.js';
import { draftChanged } from '../domain/unsavedChanges.js';

export default function TaskManager({ job, tasks, busy, onSave, onToggleTask, preview = false, onRequireAuth, onEditingChange }) {
  const [editor, setEditor] = useState(null);
  const [removal, setRemoval] = useState(null);
  const [errors, setErrors] = useState({});
  const [failure, setFailure] = useState('');
  const [saving, setSaving] = useState(false);
  const locked = useRef(false);
  const discard = useUnsavedChanges(!!editor && draftChanged(editor.initial, editor.value));
  useEffect(() => { onEditingChange?.(!!editor || !!removal); }, [!!editor, !!removal, onEditingChange]);
  const progress = new ApplicationProgress(job.status);
  const closed = !preview && !progress.acceptsPlanChanges();
  const begin = (task = null) => {
    if (preview) return onRequireAuth();
    setEditor({ id: task?.id ?? createId(), editing: !!task, revision: job.revision,
      initial: { title: task?.title ?? '', dueDate: task?.dueDate ?? '', dueTime: task?.dueTime ?? '' }, value: { title: task?.title ?? '', dueDate: task?.dueDate ?? '', dueTime: task?.dueTime ?? '' } });
    setRemoval(null); setErrors({}); setFailure('');
  };
  const change = (event) => {
    const { name, value } = event.target;
    setEditor((current) => ({ ...current, value: { ...current.value, [name]: value } }));
    setErrors((current) => ({ ...current, [name]: '', ...(name === 'dueDate' ? { dueTime: '' } : {}) }));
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
    const result = validateTask(Object.fromEntries(new FormData(event.currentTarget))); setErrors(result.errors);
    if (Object.keys(result.errors).length) { document.getElementById(`task-${Object.keys(result.errors)[0]}`)?.focus(); return; }
    return run({ type: editor.editing ? 'taskEdit' : 'taskAdd', id: editor.id, value: result.value }, editor.revision);
  };
  const input = (name) => ({ id: `task-${name}`, name, value: editor.value[name], onChange: change,
    ...(name === 'dueDate' || name === 'dueTime' ? { onInput: change } : {}),
    'aria-invalid': !!errors[name], 'aria-describedby': errors[name] ? `task-${name}-error` : undefined });
  const fieldError = (name) => errors[name] && <p id={`task-${name}-error`} className="field-error" role="alert">{errors[name]}</p>;
  const askRemove = (task) => {
    if (preview) return onRequireAuth();
    setRemoval({ id: task.id, title: task.title, revision: job.revision }); setFailure('');
  };
  return <section className="detail-section task-manager" aria-label="준비할 일 관리">
    <div className="task-heading"><h3>준비할 일 <span>{tasks.length}</span></h3><Button variant="text" type="button" onClick={() => begin()} disabled={closed || busy || saving || !!editor || !!removal}>+ 할 일 추가<MemberLock visible={preview} /></Button></div>
    <div className="task-option"><label><input type="checkbox" checked={job.taskAutomation ?? false} onChange={(event) => run({ type: 'taskAutomation', enabled: event.target.checked }, job.revision)} disabled={closed || busy || saving || !!editor || !!removal} />상태에 맞는 기본 할 일 자동 추가<MemberLock visible={preview} /></label><p>{preview ? '기본 할 일 자동 추가 설정은 로그인 후 변경할 수 있어요.' : '켜면 현재 단계의 기본 항목을 추가해요. 끄면 이후 자동 추가를 멈추고 기존 항목은 보관해요.'}</p></div>
    {closed && <p className="task-hint" role="status">{CLOSED_JOB_MESSAGE} 삭제는 할 수 있어요.</p>}
    {tasks.length ? <ul className="detail-list task-items">{tasks.map((task) => <li key={task.id}>
      <label className={`detail-task ${task.completed ? 'is-done' : ''}`}><input type="checkbox" checked={task.completed} onChange={() => onToggleTask(task.id)} disabled={closed || busy || saving || !!editor || !!removal} aria-label={`${task.title} 완료`} /><span>{task.title}<MemberLock visible={preview} /><small>{task.dueDate ? `${shortDate(task.dueDate)} ${task.dueTime}`.trim() : '기한 미정'} · {task.templateKey ? task.userEdited ? '자동 항목 · 직접 수정' : '자동 생성' : '직접 추가'}{!progress.taskIsRelevant(task) && ' · 현재 단계 안내에서 제외'}</small></span></label>
      <div className="task-actions"><button type="button" onClick={() => begin(task)} disabled={closed || busy || saving || !!editor || !!removal} aria-label={`${task.title} 수정`}>수정<MemberLock visible={preview} /></button><button type="button" onClick={() => askRemove(task)} disabled={busy || saving || !!editor || !!removal} aria-label={`${task.title} 삭제`}>삭제<MemberLock visible={preview} /></button></div>
    </li>)}</ul> : <p className="muted">등록된 할 일이 없어요. 필요한 일을 직접 추가해보세요.</p>}
    {removal && <div className="task-removal" role="alert"><p>‘{removal.title}’ 항목을 삭제할까요?</p><div><Button variant="secondary" type="button" onClick={() => { setRemoval(null); setFailure(''); }} disabled={saving}>취소</Button><Button variant="danger" type="button" onClick={() => run({ type: 'taskRemove', id: removal.id }, removal.revision)} disabled={busy || saving}>{saving ? '반영 중…' : '할 일 삭제'}</Button></div></div>}
    {editor && <form className="task-editor" onSubmit={submit} noValidate>
      <fieldset disabled={busy || saving}><legend>{editor.editing ? '할 일 수정' : '새 할 일'}</legend>
        <div className="field"><label htmlFor="task-title">할 일 *</label><input {...input('title')} maxLength={120} autoFocus placeholder="예: 자기소개서 마지막 문항 작성" required />{fieldError('title')}</div>
        <div className="form-grid"><div className="field"><label htmlFor="task-dueDate">기한 날짜</label><input {...input('dueDate')} type="date" />{fieldError('dueDate')}</div><div className="field"><label htmlFor="task-dueTime">기한 시각</label><input {...input('dueTime')} type="time" />{fieldError('dueTime')}</div></div>
        <p className="task-hint">기한을 비워 두면 ‘기한 미정’으로 보관해요. 직접 수정한 자동 항목은 상태가 바뀌어도 덮어쓰지 않아요.</p>
        <div className="task-editor__actions"><Button variant="secondary" type="button" onClick={() => { if (discard()) { setEditor(null); setFailure(''); } }}>취소</Button><Button type="submit">{saving ? '반영 중…' : editor.editing ? '수정 저장' : '할 일 추가'}</Button></div>
      </fieldset>
    </form>}
    {failure && <p className="field-error" role="alert">{failure}</p>}
  </section>;
}
