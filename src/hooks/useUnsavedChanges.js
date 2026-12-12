import { useEffect, useRef } from 'react';
import { registerDraft, protectUnload, requestDiscard } from '../domain/unsavedChanges.js';

export default function useUnsavedChanges(dirty) {
  const current = useRef(dirty);
  current.current = dirty;
  useEffect(() => {
    const unregister = registerDraft(() => current.current);
    const unload = (event) => protectUnload(event);
    window.addEventListener('beforeunload', unload);
    return () => { unregister(); window.removeEventListener('beforeunload', unload); };
  }, []);
  return requestDiscard;
}
