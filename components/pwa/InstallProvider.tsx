'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}
type InstallResult = 'accepted' | 'dismissed' | 'error' | null;
interface InstallContextValue {
  installed: boolean;
  canPrompt: boolean;
  ios: boolean;
  busy: boolean;
  result: InstallResult;
  install: () => Promise<void>;
}
const fallback: InstallContextValue = { installed: false, canPrompt: false, ios: false, busy: false, result: null, install: async () => undefined };
const InstallContext = createContext<InstallContextValue>(fallback);

export function isAppleMobile(userAgent: string, platform: string, maxTouchPoints: number): boolean {
  return /iPad|iPhone|iPod/i.test(userAgent) || (platform === 'MacIntel' && maxTouchPoints > 1);
}

export function InstallProvider({ children }: { children: ReactNode }) {
  const [deferred, setDeferred] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [ios, setIos] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<InstallResult>(null);
  const installing = useRef(false);

  useEffect(() => {
    const media = typeof window.matchMedia === 'function' ? window.matchMedia('(display-mode: standalone)') : null;
    const refresh = () => setInstalled(Boolean(media?.matches || (navigator as Navigator & { standalone?: boolean }).standalone));
    refresh();
    setIos(isAppleMobile(navigator.userAgent, navigator.platform, navigator.maxTouchPoints));
    const onPrompt = (event: Event) => { event.preventDefault(); setDeferred(event as InstallPromptEvent); setResult(null); };
    const onInstalled = () => { setInstalled(true); setDeferred(null); setResult(null); };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    media?.addEventListener?.('change', refresh);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
      media?.removeEventListener?.('change', refresh);
    };
  }, []);

  const install = useCallback(async () => {
    if (!deferred || busy || installed || installing.current) return;
    installing.current = true;
    // O evento é de utilização única; um novo pedido só pode surgir do browser.
    setDeferred(null); setBusy(true); setResult(null);
    try {
      await deferred.prompt();
      const choice = await deferred.userChoice;
      setResult(choice.outcome);
    } catch { setResult('error'); }
    finally { installing.current = false; setBusy(false); }
  }, [deferred, busy, installed]);

  const value = useMemo(() => ({ installed, canPrompt: Boolean(deferred), ios, busy, result, install }), [installed, deferred, ios, busy, result, install]);
  return <InstallContext.Provider value={value}>{children}</InstallContext.Provider>;
}

export function useInstall() { return useContext(InstallContext); }
