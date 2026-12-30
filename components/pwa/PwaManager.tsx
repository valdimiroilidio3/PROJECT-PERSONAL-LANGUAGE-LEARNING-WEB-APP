'use client';

import { useEffect, useRef, useState } from 'react';
import { RefreshCw, WifiOff, X } from 'lucide-react';

/**
 * Gestor de PWA — ativo apenas em produção.
 *
 * 1. Regista /sw.js (nunca em `next dev`).
 * 2. Avisa quando não há ligação (`role="status"`, com texto).
 * 3. Avisa quando há uma nova versão à espera e deixa o utilizador decidir —
 *    a página NUNCA recarrega sozinha a meio de uma lição.
 *
 * Não toca em IndexedDB nem no estado da app: apenas no service worker.
 */
export function PwaManager() {
  const [offline, setOffline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? false : !navigator.onLine,
  );
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const updateAcceptedRef = useRef(false);

  /* ---------------- Estado online/offline ---------------- */
  useEffect(() => {
    const handleOnline = () => setOffline(false);
    const handleOffline = () => setOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  /* ---------------- Registo do SW e atualização ---------------- */
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') return;
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

    const onControllerChange = () => {
      // Só recarrega se o utilizador pediu a atualização — nunca sozinho.
      if (updateAcceptedRef.current) window.location.reload();
    };
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);

    const notifyWhenInstalled = (registration: ServiceWorkerRegistration) => {
      const worker = registration.installing ?? registration.waiting;
      if (!worker) return;
      if (worker.state === 'installed' && navigator.serviceWorker.controller) {
        setUpdateAvailable(true);
        return;
      }
      worker.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) {
          setUpdateAvailable(true);
        }
      });
    };

    const register = () => {
      navigator.serviceWorker
        .register('/sw.js', { scope: '/' })
        .then((registration) => {
          registrationRef.current = registration;
          if (registration.waiting) setUpdateAvailable(true);
          registration.addEventListener('updatefound', () => notifyWhenInstalled(registration));
        })
        .catch(() => {
          // SW indisponível: a app continua totalmente funcional online.
        });
    };

    if (document.readyState === 'complete') register();
    else {
      window.addEventListener('load', register, { once: true });
      return () => {
        window.removeEventListener('load', register);
        navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
      };
    }
    return () => navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
  }, []);

  const acceptUpdate = () => {
    updateAcceptedRef.current = true;
    const waiting = registrationRef.current?.waiting;
    if (waiting) {
      waiting.postMessage({ type: 'SKIP_WAITING' });
      // controllerchange → reload (ver efeito acima)
    } else {
      window.location.reload();
    }
  };

  return (
    <>
      {/* Só apresenta aviso quando a falta de ligação pode afetar a utilização. */}
      {offline && (
        <div
          role="status"
          aria-live="polite"
          data-pwa-status="offline"
          className="pointer-events-none fixed bottom-[4.75rem] right-3 z-40 inline-flex items-center gap-1.5 rounded-full border border-sun-deep/40 bg-sun px-3 py-1.5 text-[11px] font-extrabold text-onsun shadow-card backdrop-blur lg:bottom-4 lg:right-4"
        >
          <WifiOff size={12} aria-hidden /> Sem ligação — algumas páginas podem não estar disponíveis
        </div>
      )}

      {/* Aviso de nova versão — o utilizador decide; nunca recarrega sozinho. */}
      {updateAvailable && (
        <div
          role="alertdialog"
          aria-modal="false"
          aria-labelledby="lumio-update-titulo"
          className="fixed bottom-[7.5rem] left-3 right-3 z-40 rounded-3xl border border-line bg-surface p-4 shadow-card lg:bottom-16 lg:left-auto lg:right-6 lg:max-w-sm"
        >
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand-ink" aria-hidden>
              <RefreshCw size={18} />
            </span>
            <div className="min-w-0 flex-1">
              <p id="lumio-update-titulo" className="text-sm font-extrabold text-ink">Nova versão do Lumio pronta</p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted">
                O teu progresso fica guardado neste dispositivo. Atualiza quando quiseres — nunca a meio de uma lição.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={acceptUpdate} className="btn-primary !px-4 !py-2 text-xs">
                  Atualizar agora
                </button>
                <button type="button" onClick={() => setUpdateAvailable(false)} className="btn-ghost !px-4 !py-2 text-xs">
                  Agora não
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setUpdateAvailable(false)}
              aria-label="Fechar aviso de atualização"
              className="rounded-full p-1.5 text-muted transition hover:bg-cream hover:text-ink"
            >
              <X size={16} aria-hidden />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
