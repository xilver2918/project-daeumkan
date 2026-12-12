import React, { useEffect, useRef } from 'react';

export function Button({ variant = 'primary', className = '', ...props }) {
  return <button className={`button button--${variant} ${className}`} {...props} />;
}

export function MemberLock({ visible }) {
  return visible ? <span className="member-lock" aria-hidden="true" title="회원 전용 기능">🔒</span> : null;
}

export function Panel({ title, action, children, className = '', subtitle }) {
  return <section className={`panel ${className}`}>
    <header className="panel__header"><h2>{title}</h2>{action}</header>
    {subtitle && <p className="panel__subtitle">{subtitle}</p>}
    {children}
  </section>;
}

export function StatusBadge({ status }) {
  const tone = ['최종 합격', '서류 합격'].includes(status) ? 'success' : ['불합격', '지원 취소'].includes(status) ? 'neutral' : status === '면접' ? 'warm' : 'green';
  return <span className={`badge badge--${tone}`}>{status}</span>;
}

export function EmptyState({ title, description, action }) {
  return <div className="empty-state"><span className="empty-state__mark" aria-hidden="true">◇</span><strong>{title}</strong>{description && <p>{description}</p>}{action}</div>;
}

export function Dialog({ title, description, onClose, children, wide = false }) {
  const dialog = useRef(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const previous = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.current?.focus();
    const keydown = (event) => {
      if (event.key === 'Escape') { event.preventDefault(); close.current(); }
      if (event.key !== 'Tab') return;
      const elements = [...dialog.current.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href]')].filter((element) => element.getClientRects().length > 0);
      const first = elements[0], last = elements.at(-1);
      if (!first) { event.preventDefault(); return; }
      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog.current)) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (document.activeElement === last || document.activeElement === dialog.current)) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', keydown);
    return () => { document.body.style.overflow = overflow; document.removeEventListener('keydown', keydown); previous?.isConnected && previous.focus(); };
  }, []);
  return <div className="dialog-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <section ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="dialog-title" aria-describedby={description ? 'dialog-description' : undefined} className={`dialog ${wide ? 'dialog--wide' : ''}`}>
      <header className="dialog__header"><div><h2 id="dialog-title">{title}</h2>{description && <p id="dialog-description">{description}</p>}</div><button type="button" className="icon-button" onClick={onClose} aria-label="창 닫기">×</button></header>
      {children}
    </section>
  </div>;
}

export function Toast({ message, onClose, action, actionDisabled = false }) {
  useEffect(() => {
    if (!message) return;
    const timeout = setTimeout(onClose, 7000);
    return () => clearTimeout(timeout);
  }, [message, onClose]);
  return <div className="toast-region" aria-live="polite" aria-atomic="true">{message && <div className="toast"><span>{message}</span>{action && <button onClick={action.onClick} disabled={actionDisabled}>{action.label}</button>}<button className="toast__close" onClick={onClose} aria-label="알림 닫기">×</button></div>}</div>;
}
