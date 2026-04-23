import { useEffect, useRef, useCallback } from 'react';
import { loginWithOneTap } from '../lib/api';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: any) => void;
          prompt: (callback?: (notification: any) => void) => void;
          renderButton: (element: HTMLElement, config: any) => void;
          cancel: () => void;
        };
      };
    };
  }
}

interface UseGoogleOneTapOptions {
  enabled: boolean;
  clientId: string | undefined;
  onSuccess: () => void;
}

function loadGISScript(): Promise<void> {
  if (document.getElementById('google-gsi-script')) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.id = 'google-gsi-script';
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Google Identity Services'));
    document.head.appendChild(script);
  });
}

export function useGoogleOneTap({ enabled, clientId, onSuccess }: UseGoogleOneTapOptions) {
  const initializedRef = useRef(false);
  const onSuccessRef = useRef(onSuccess);
  onSuccessRef.current = onSuccess;

  const handleCredential = useCallback(async (response: { credential: string }) => {
    try {
      await loginWithOneTap(response.credential);
      onSuccessRef.current();
    } catch (error) {
      console.error('One Tap login failed:', error);
    }
  }, []);

  useEffect(() => {
    if (!enabled || !clientId || initializedRef.current) return;

    let cancelled = false;

    async function init() {
      try {
        await loadGISScript();
        if (cancelled || !window.google?.accounts?.id) return;

        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: handleCredential,
          auto_select: true,
          cancel_on_tap_outside: true,
        });

        window.google.accounts.id.prompt();
        initializedRef.current = true;
      } catch (error) {
        console.error('Google One Tap init error:', error);
      }
    }

    init();

    return () => {
      cancelled = true;
      if (window.google?.accounts?.id) {
        window.google.accounts.id.cancel();
      }
    };
  }, [enabled, clientId, handleCredential]);
}
