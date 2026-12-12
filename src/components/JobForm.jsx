import React, { useRef, useState } from 'react';
import { createId } from '../domain/records.js';
import { errorMessage } from '../domain/errors.js';
import { DEADLINE_KINDS, validateJob } from '../domain/jobs.js';
import { Button, Dialog } from './ui.jsx';
import PostingImporter from './PostingImporter.jsx';
import useUnsavedChanges from '../hooks/useUnsavedChanges.js';
import { draftChanged } from '../domain/unsavedChanges.js';

const initialValues = { sourceUrl: '', company: '', title: '', region: '', employmentType: '인턴', deadlineKind: 'unknown', deadline: '', notes: '' };

function Field({ label, name, error, children, className = '' }) {
  return <div className={`field ${className}`}><label htmlFor={name}>{label}</label>{children}{error && <p id={`${name}-error`} className="field-error" role="alert">{error}</p>}</div>;
}

export default function JobForm({ job, jobs, onClose, onSave }) {
  const newId = useRef(null);
  if (!newId.current) newId.current = createId();
  const locked = useRef(false);
  const [values, setValues] = useState(job ? { ...initialValues, ...job } : initialValues);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [taskAutomation, setTaskAutomation] = useState(true);
  const [importDirty, setImportDirty] = useState(false);
  const baseline = useRef(Object.fromEntries(Object.keys(initialValues).map((key) => [key, job?.[key] ?? initialValues[key]])));
  useUnsavedChanges(draftChanged(baseline.current, values) || (!job && !taskAutomation) || importDirty);
  const change = (event) => { const { name, value } = event.target; setValues((current) => ({ ...current, [name]: value })); setErrors((current) => ({ ...current, [name]: '' })); };
  const inputProps = (name) => ({ id: name, name, value: values[name], onChange: change, ...(name === 'deadline' ? { onInput: change } : {}), 'aria-invalid': !!errors[name], 'aria-describedby': errors[name] ? `${name}-error` : undefined });
  const submit = async (event) => {
    event.preventDefault();
    if (locked.current) return;
    const result = validateJob({ ...values, ...Object.fromEntries(new FormData(event.currentTarget)) }, jobs, job?.id);
    setErrors(result.errors);
    if (Object.keys(result.errors).length) { document.getElementById(Object.keys(result.errors)[0])?.focus(); return; }
    locked.current = true; setSubmitting(true); setSaveError('');
    try { await onSave(job ? result.value : { ...result.value, taskAutomation }, job?.id, newId.current, job?.revision); }
    catch (failure) { setSaveError(errorMessage(failure)); setSubmitting(false); locked.current = false; }
  };
  return <Dialog title={job ? '공고 정보 수정' : '새로운 기회 담기'} description="공고 링크와 정보를 입력해 나만의 지원 기록을 시작하세요." onClose={submitting ? () => {} : onClose} wide>
    <form onSubmit={submit} noValidate className="job-form">
      <fieldset className="job-form-controls" disabled={submitting}>
      <PostingImporter onDirtyChange={setImportDirty} values={values} onApply={(patch) => { setValues((current) => ({ ...current, ...patch })); setErrors((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !Object.hasOwn(patch, key)))); }} />
      <Field label="원문 링크" name="sourceUrl" error={errors.sourceUrl}><input {...inputProps('sourceUrl')} type="url" placeholder="https://채용사이트/공고주소" maxLength={2048} /><small>원문을 다시 확인할 수 있도록 링크를 보관해두세요.</small></Field>
      <div className="form-grid"><Field label="회사·기관명 *" name="company" error={errors.company}><input {...inputProps('company')} placeholder="예: 그로브" maxLength={80} autoComplete="organization" required /></Field><Field label="공고명·직무 *" name="title" error={errors.title}><input {...inputProps('title')} placeholder="예: 서비스 운영 인턴" maxLength={120} required /></Field>
        <Field label="근무 지역" name="region"><input {...inputProps('region')} placeholder="예: 전주" maxLength={80} /></Field><Field label="채용 형태" name="employmentType"><select {...inputProps('employmentType')}>{['인턴', '신입', '계약직', '현장실습', '기타'].map((value) => <option key={value}>{value}</option>)}</select></Field>
        <Field label="마감 유형" name="deadlineKind" error={errors.deadlineKind}><select {...inputProps('deadlineKind')}>{Object.entries(DEADLINE_KINDS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></Field>
        <Field label="접수 마감일" name="deadline" error={errors.deadline}><input {...inputProps('deadline')} type="date" disabled={values.deadlineKind !== 'date'} required={values.deadlineKind === 'date'} /></Field>
      </div>
      <Field label="나의 메모" name="notes" error={errors.notes}><textarea {...inputProps('notes')} rows={3} maxLength={2000} placeholder="지원 자격, 준비할 서류, 관심 있는 이유 등을 적어보세요." /><small className="character-count">{values.notes.length} / 2,000</small></Field>
      {!job && <div className="task-option"><label><input type="checkbox" checked={taskAutomation} onChange={(event) => setTaskAutomation(event.target.checked)} disabled={submitting} />기본 준비할 일 함께 만들기</label><p>공고 확인·지원 준비 항목을 만들고, 이후 지원 상태에 맞는 할 일을 추가해요. 기한은 직접 정할 수 있어요.</p></div>}
      {saveError && <p className="field-error" role="alert">{saveError}</p>}
      <div className="form-footer"><span>* 필수 입력 항목</span><div><Button variant="secondary" type="button" onClick={onClose} disabled={submitting}>취소</Button><Button type="submit" disabled={submitting}>{submitting ? '반영 중…' : job ? '수정 내용 반영' : '공고 담기'}</Button></div></div>
      </fieldset>
    </form>
  </Dialog>;
}
