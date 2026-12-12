import React from 'react';
import { Button, Dialog } from './ui.jsx';

export default function MemberPrompt({ onClose, onAuth }) {
  return <Dialog title="회원 전용 기능이에요" description="로그인 후 이용할 수 있는 기능이에요." onClose={onClose}>
    <div className="member-prompt">
      <span className="member-prompt__mark" aria-hidden="true">🔒</span>
      <p>회원가입하거나 로그인하면 공고를 저장하고<br />지원 상태·할 일·일정을 관리할 수 있어요.</p>
      <div className="member-prompt__actions"><Button type="button" onClick={() => onAuth('login')}>로그인</Button><Button type="button" variant="secondary" onClick={() => onAuth('signup')}>회원가입</Button></div>
      <button type="button" className="text-link" onClick={onClose}>계속 둘러보기</button>
    </div>
  </Dialog>;
}
