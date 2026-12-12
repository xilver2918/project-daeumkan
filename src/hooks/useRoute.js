import { useEffect, useState } from 'react';
import { requestDiscard } from '../domain/unsavedChanges.js';

let approvedRoute = null;

function readRoute() {
  return window.location.hash.slice(1) || '/dashboard';
}

export function navigate(route, { saved = false } = {}) {
  if (route === readRoute()) return true;
  if (!saved && !requestDiscard()) return false;
  approvedRoute = route;
  window.location.hash = route;
  return true;
}

export function useRoute() {
  const [route, setRoute] = useState(readRoute);
  useEffect(() => {
    let previous = readRoute();
    approvedRoute = null;
    const update = () => {
      const next = readRoute();
      if (next === previous) return;
      if (approvedRoute !== next && !requestDiscard()) {
        approvedRoute = null;
        window.history.replaceState(window.history.state, '', `#${previous}`);
        return;
      }
      approvedRoute = null;
      previous = next;
      setRoute(next);
    };
    const click = (event) => {
      const anchor = event.target.closest?.('a[href]');
      if (!anchor || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || anchor.target === '_blank') return;
      const target = new URL(anchor.href);
      if (target.origin !== window.location.origin || target.pathname !== window.location.pathname || !target.hash.startsWith('#/')) return;
      event.preventDefault();
      navigate(target.hash.slice(1));
    };
    window.addEventListener('hashchange', update);
    document.addEventListener('click', click);
    return () => { window.removeEventListener('hashchange', update); document.removeEventListener('click', click); };
  }, []);
  return route;
}
