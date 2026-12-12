import React, { useEffect, useState } from 'react';
import { extractPosting, IMPORT_LIMIT, importValueLabel } from '../domain/postingImport.js';
import { Button } from './ui.jsx';

export default function PostingImporter({ values, onApply, onDirtyChange }) {
  const [body, setBody] = useState('');
  const [result, setResult] = useState(null);
  const [selected, setSelected] = useState([]);
  const [message, setMessage] = useState('');
  useEffect(() => { onDirtyChange?.(!!body); }, [body, onDirtyChange]);
  const analyze = () => {
    const next = extractPosting(body); setResult(next); setMessage('');
    setSelected(next.candidates.filter(({ key }) => key === 'deadline' ? values.deadlineKind === 'unknown' && !values.deadline : !values[key]).map(({ key }) => key));
  };
  const apply = () => {
    const chosen = result.candidates.filter(({ key }) => selected.includes(key));
    if (!chosen.length) return;
    onApply(Object.assign({}, ...chosen.map(({ patch }) => patch)));
    setMessage(`${chosen.length}개 항목을 입력했어요. 원문과 비교한 뒤 공고를 저장해주세요.`);
  };
  return <details className="posting-importer">
    <summary>본문에서 정보 채우기</summary>
    <p>공고 본문을 붙여넣으면 ‘회사명: 내용’처럼 명확히 표시된 항목을 찾아요. 선택한 정보만 입력하며 본문 전체는 저장하지 않아요.</p>
    <label htmlFor="posting-body">공고 본문</label>
    <textarea id="posting-body" value={body} maxLength={IMPORT_LIMIT} rows={5} onChange={(event) => { setBody(event.target.value); setResult(null); setMessage(''); }} placeholder={'회사명: 예시 기업\n공고명: 서비스 운영 인턴\n근무 지역: 전주\n채용 형태: 인턴\n접수 기간: 2026.12.01 ~ 2026.12.15'} />
    <div className="import-toolbar"><small>{body.length.toLocaleString()} / 20,000자</small><Button variant="secondary" type="button" onClick={analyze}>항목 찾아보기</Button></div>
    {result && <div className="import-result" aria-live="polite">
      {!!result.candidates.length && <fieldset><legend>채울 항목 확인</legend>{result.candidates.map(({ key, label, patch, evidence }) => <label className="import-candidate" key={key}>
        <input type="checkbox" checked={selected.includes(key)} onChange={(event) => setSelected((current) => event.target.checked ? [...current, key] : current.filter((item) => item !== key))} />
        <span><strong>{label}: {importValueLabel(key, patch)}</strong><small>현재: {importValueLabel(key, values)}</small><small className="import-evidence">근거: {evidence}</small></span>
      </label>)}<p>체크한 항목의 현재 값이 바뀝니다. 나머지 입력 내용은 유지해요.</p><Button type="button" onClick={apply} disabled={!selected.length}>선택한 항목 채우기</Button></fieldset>}
      {!!result.warnings.length && <ul className="import-warnings">{result.warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>}
    </div>}
    {message && <p className="import-message" role="status">{message}</p>}
  </details>;
}
