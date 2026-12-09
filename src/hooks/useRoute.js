import { useEffect, useState } from 'react';

function readRoute() {
  return window.location.hash.slice(1) || '/dashboard';
}

export function navigate(route) {
  window.location.hash = route;
}

export function useRoute() {
  const [route, setRoute] = useState(readRoute);
  useEffect(() => {
    const update = () => setRoute(readRoute());
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);
  return route;
}
