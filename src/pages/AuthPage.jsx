import React, { useRef, useState } from 'react';
import { errorMessage } from '../domain/errors.js';
import { Button } from '../components/ui.jsx';
import { requestPasswordReset } from '../domain/passwordReset.js';

export default function AuthPage({ session, onDemo, initialMode = 'login' }) {
  const [mode, setMode] = useState(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const submitting = useRef(false);
  const ready = session.configured && session.services && !session.loading && !session.error;
  const signup = mode === 'signup';
  const reset = mode === 'reset';
  const changeMode = (next) => { setMode(next); setError(''); setNotice(''); setPassword(''); setConfirmation(''); };
  const submit = async (event) => {
    event.preventDefault();
    if (!ready || submitting.current) return;
    if (signup && password.length < 8) { setError('비밀번호를 8자 이상으로 입력해주세요.'); return; }
    if (signup && password !== confirmation) { setError('비밀번호 확인이 일치하지 않아요.'); return; }
    submitting.current = true; setBusy(true); setError(''); setNotice('');
    try {
      const { authSDK, auth } = session.services;
      if (reset) setNotice(await requestPasswordReset(session.services, email));
      else if (signup) await authSDK.createUserWithEmailAndPassword(auth, email.trim(), password);
      else await authSDK.signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (failure) { setError(errorMessage(failure)); }
    finally { submitting.current = false; setBusy(false); }
  };
  return <main className="auth-shell">
    <section className="auth-story"><a className="brand" href="#/dashboard"><strong>다음칸</strong><span>DAEUMKAN</span></a><div><span className="auth-eyebrow">MY NEXT OPPORTUNITY</span><h1>내가 찾은 기회,<br />다음 단계까지.</h1><p>관심 있는 공고부터 지원 이력까지.<br />나의 다음 기회를 한곳에서 준비하세요.</p><div className="auth-steps"><span>공고 모으기</span><span>지원 기록하기</span><span>다음 단계 준비</span></div></div><small>한 칸씩, 다음 기회로.</small></section>
    <section className="auth-content"><div className="auth-card"><span className="page-eyebrow">YOUR WORKSPACE</span><h2>{reset ? '비밀번호 재설정' : signup ? '나의 다음칸 만들기' : '다시 만나 반가워요'}</h2><p>{reset ? '가입한 이메일을 입력하면 비밀번호를 다시 설정할 수 있는 링크를 보내드려요.' : signup ? '이메일로 개인 지원 기록을 시작하세요.' : '로그인하고 나의 지원 기록을 이어가세요.'}</p>
      <div className="auth-tabs" aria-label="계정 작업"><button type="button" aria-pressed={mode === 'login'} onClick={() => changeMode('login')} disabled={busy}>로그인</button><button type="button" aria-pressed={signup} onClick={() => changeMode('signup')} disabled={busy}>회원가입</button></div>
      {!session.configured && <div className="connection-note" role="status"><strong>아직 로그인 준비 중이에요</strong><p>Firebase 연결을 준비하고 있어요. 아래 미리보기에서 다음칸의 화면을 먼저 둘러볼 수 있어요.</p></div>}
      {session.loading && <p className="connection-note" role="status">로그인 상태를 확인하고 있어요…</p>}
      {session.error && <div className="connection-note" role="alert"><strong>로그인 서비스에 연결하지 못했어요</strong><p>인터넷 연결과 프로젝트 설정을 확인해주세요.</p><Button variant="secondary" onClick={session.retry}>다시 연결</Button></div>}
      <form onSubmit={submit} className="auth-form" noValidate={reset}><fieldset disabled={!ready || busy}><label htmlFor="auth-email">이메일</label><input id="auth-email" type="email" required autoComplete="username" placeholder="name@example.com" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} />{!reset && <><label htmlFor="auth-password">비밀번호</label><input id="auth-password" type="password" required autoComplete={signup ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={signup ? '8자 이상 입력해주세요' : '비밀번호를 입력해주세요'} /></>}{signup && <><label htmlFor="auth-confirm">비밀번호 확인</label><input id="auth-confirm" type="password" required autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} /></>}{error && <p className="field-error" role="alert">{error}</p>}{notice && <p className="auth-notice" role="status">{notice}</p>}<Button type="submit">{busy ? '처리 중…' : reset ? '재설정 메일 보내기' : signup ? '회원가입' : '로그인'}</Button>{mode === 'login' && <button type="button" className="auth-link" onClick={() => changeMode('reset')}>비밀번호를 잊으셨나요?</button>}{reset && <button type="button" className="auth-link" onClick={() => changeMode('login')}>로그인으로 돌아가기</button>}</fieldset></form>
      <div className="auth-demo"><span>다음칸이 처음이라면</span><button type="button" onClick={onDemo} disabled={busy}>미리보기로 둘러보기 <span aria-hidden="true">↗</span></button><small>예시 공고와 일정을 둘러보세요. 저장과 변경은 로그인 후 이용할 수 있어요.</small></div>
    </div></section>
  </main>;
}
