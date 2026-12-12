import React, { useState } from 'react';
import { deadlineLabel, filterJobs, isDeadlineSoon, STATUSES } from '../domain/jobs.js';
import { navigate } from '../hooks/useRoute.js';
import { Button, EmptyState, MemberLock, StatusBadge } from '../components/ui.jsx';

export default function JobsPage({ jobs, today, onAdd, preview = false }) {
  const [filters, setFilters] = useState({ query: '', status: '전체', region: '전체', sort: 'recent' });
  const change = (event) => setFilters((current) => ({ ...current, [event.target.name]: event.target.value }));
  const regions = [...new Set(jobs.map((job) => job.region).filter(Boolean))].sort();
  const filtered = filterJobs(jobs, filters, today);
  return <section className="panel jobs-panel" aria-label="공고 목록">
    <div className="jobs-toolbar"><div className="search-input"><label className="sr-only" htmlFor="job-search">공고 검색</label><input id="job-search" name="query" value={filters.query} onChange={change} placeholder="회사, 직무, 메모로 검색" /><span aria-hidden="true">⌕</span></div><div className="filter-group"><label className="sr-only" htmlFor="status-filter">지원 상태 필터</label><select id="status-filter" name="status" value={filters.status} onChange={change}><option value="전체">모든 지원 상태</option>{STATUSES.map((status) => <option key={status}>{status}</option>)}</select><label className="sr-only" htmlFor="region-filter">지역 필터</label><select id="region-filter" name="region" value={filters.region} onChange={change}><option value="전체">모든 지역</option>{regions.map((region) => <option key={region}>{region}</option>)}</select><label className="sr-only" htmlFor="sort-filter">공고 정렬</label><select id="sort-filter" name="sort" value={filters.sort} onChange={change}><option value="recent">최근 저장순</option><option value="deadline">마감 가까운 순</option></select></div></div>
    <div className="list-caption"><span>전체 <strong>{jobs.length}</strong>개 중 <strong>{filtered.length}</strong>개</span><span>나에게 맞는 다음 기회를 모아보세요.</span></div>
    {filtered.length ? <div className="table-scroll"><table className="job-table"><thead><tr><th>기업 / 직무</th><th>근무 지역</th><th>접수 마감</th><th>지원 상태</th><th><span className="sr-only">상세 보기</span></th></tr></thead><tbody>{filtered.map((job) => <tr key={job.id}><td><button className="company-link" onClick={() => navigate(`/jobs/${job.id}`)}>{job.company}</button><small>{job.title} · {job.employmentType}</small></td><td>{job.region || '미입력'}</td><td className={isDeadlineSoon(job, today) ? 'deadline-soon' : ''}>{deadlineLabel(job, today)}</td><td><StatusBadge status={job.status} /></td><td><button className="row-arrow" aria-label={`${job.company} 공고 상세 보기`} onClick={() => navigate(`/jobs/${job.id}`)}>↗</button></td></tr>)}</tbody></table></div> : <EmptyState title={jobs.length ? '조건에 맞는 공고가 없어요' : '첫 번째 기회를 담아보세요'} description={jobs.length ? '검색어나 필터를 바꿔서 다시 찾아보세요.' : '관심 공고의 링크와 정보를 입력하면 이곳에 모아볼 수 있어요.'} action={jobs.length ? <Button variant="secondary" onClick={() => setFilters({ query: '', status: '전체', region: '전체', sort: 'recent' })}>필터 초기화</Button> : <Button onClick={onAdd}>공고 추가<MemberLock visible={preview} /></Button>} />}
  </section>;
}
