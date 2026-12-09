import { useEffect, useState } from 'react';
import { firebaseSettings, getFirebaseServices } from '../services/firebase.js';

export default function useFirebaseAuth() {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({ loading: firebaseSettings.configured, user: null, services: null, error: null });
  useEffect(() => {
    if (!firebaseSettings.configured) return;
    let active = true, unsubscribe;
    setState({ loading: true, user: null, services: null, error: null });
    getFirebaseServices().then((services) => {
      if (!active) return;
      unsubscribe = services.authSDK.onAuthStateChanged(services.auth,
        (user) => active && setState({ loading: false, user, services, error: null }),
        (error) => active && setState({ loading: false, user: null, services: null, error }));
    }).catch((error) => active && setState({ loading: false, user: null, services: null, error }));
    return () => { active = false; unsubscribe?.(); };
  }, [attempt]);
  return { ...state, configured: firebaseSettings.configured, retry: () => setAttempt((value) => value + 1) };
}
