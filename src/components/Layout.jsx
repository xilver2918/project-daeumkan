import React, { useState } from 'react';
import { longDate } from '../domain/dates.js';
import { navigate } from '../hooks/useRoute.js';
import { Button, MemberLock } from './ui.jsx';

const menus = [{ key: 'dashboard', label: '대시보드' }, { key: 'jobs', label: '내 공고' }, { key: 'schedule', label: '일정' }];
const headings = {
  dashboard: ['다음 기회를 준비하는 오늘', '오늘 챙길 일과 다가오는 일정을 확인하세요.'],
  jobs: ['나의 다음 기회들', '관심 공고와 지원 과정을 한곳에서 차곡차곡 관리하세요.'],
  schedule: ['다가오는 일정을 한눈에', '면접과 전형 일정을 확인하고 다음 단계를 준비하세요.'],
};

export default function Layout({ page, today, jobCount, onAdd, children, preview, user, onExit, onRefresh, busy, readError }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const selected = menus.find((menu) => menu.key === page) ?? menus[0];
  const [title, description] = headings[selected.key];
  const name = preview ? '미리보기' : user?.email?.split('@')[0] || '나';
  return <div className="app-layout">
    <a className="skip-link" href="#main" onClick={(event) => { event.preventDefault(); document.getElementById('main')?.focus(); }}>본문으로 건너뛰기</a>
    {menuOpen && <button className="sidebar-backdrop" aria-label="메뉴 닫기" onClick={() => setMenuOpen(false)} />}
    <aside id="workspace-navigation" className={`sidebar ${menuOpen ? 'is-open' : ''}`}>
      <a href="#/dashboard" className="brand" onClick={() => setMenuOpen(false)}><strong>다음칸</strong><span>DAEUMKAN</span></a>
      <nav aria-label="주 메뉴"><p className="navigation-label">WORKSPACE</p>{menus.map((menu) => <a key={menu.key} href={`#/${menu.key}`} className={`nav-item ${selected.key === menu.key ? 'is-active' : ''}`} aria-current={selected.key === menu.key ? 'page' : undefined} onClick={() => setMenuOpen(false)}><span>{menu.label}</span>{menu.key === 'jobs' && <span className="nav-item__count">{jobCount}</span>}</a>)}</nav>
      <div className="sidebar__bottom"><p className="sidebar__message">한 칸씩, 다음 기회로.</p><p className="sidebar__description">오늘의 준비를 차곡차곡<br />쌓아보세요.</p><div className="profile"><span className="avatar" aria-hidden="true">{name.slice(0, 1)}</span><div><strong title={user?.email}>{name}</strong><small>{preview ? '둘러보기 전용' : '개인 워크스페이스'}</small></div></div><button className="session-exit" onClick={onExit} disabled={busy}>{preview ? '로그인 화면으로' : '로그아웃'}</button></div>
    </aside>
    <main id="main" className="workspace" tabIndex={-1}>
      <div className="workspace__inner">
        <div className="topbar"><div className="breadcrumb"><button className="mobile-menu" aria-label="메뉴 열기" aria-expanded={menuOpen} aria-controls="workspace-navigation" onClick={() => setMenuOpen(true)}>☰</button><span>내 워크스페이스</span><span aria-hidden="true">/</span><span>{selected.label}</span></div><time dateTime={today}>{longDate(today)}</time></div>
        <header className="page-header"><div><div className="page-eyebrow">MY NEXT OPPORTUNITY</div><h1>{title}</h1><p>{description}</p></div><Button onClick={onAdd} disabled={busy || readError}><span aria-hidden="true">＋</span> 공고 추가<MemberLock visible={preview} /></Button></header>
        {preview ? <div className="preview-note"><span className="preview-dot" />예시 데이터로 둘러보는 중이에요.<span className="preview-note__description">공고 저장과 변경은 로그인 후 이용할 수 있어요.</span><button onClick={() => navigate('/jobs')}>내 공고 보기 <span aria-hidden="true">↗</span></button></div> : <div className="preview-note"><span className="preview-dot" />나의 지원 기록<span className="preview-note__description">저장 완료된 기록은 다시 로그인해도 이어집니다.</span><button onClick={onRefresh} disabled={busy}>새로 불러오기 ↻</button></div>}
        {children}
        <footer className="workspace-footer"><span>한 칸씩 쌓이는 나의 지원 기록</span><span>DAEUMKAN{preview ? ' · PREVIEW' : ''}</span></footer>
      </div>
    </main>
  </div>;
}
