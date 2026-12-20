'use client';

import { useEffect, useState } from 'react';
import { dateKey } from '@/lib/analytics';
import { useApp } from './AppContext';
import { useGoalStreak } from './useGoalStreak';

const ENABLED = 'lumio.dailyReminder';
const LAST_SENT = 'lumio.dailyReminderLastSent';
const CHANGED = 'lumio-reminder-change';

function enabled() {
  try { return localStorage.getItem(ENABLED) === '1'; } catch { return false; }
}

export function DailyReminderSettings() {
  const [active, setActive] = useState(false);
  const [status, setStatus] = useState('');
  const [supported, setSupported] = useState(false);
  useEffect(() => { setSupported(typeof window.Notification === 'function'); setActive(enabled()); }, []);
  const change = async () => {
    if (!supported) return;
    if (active) {
      try { localStorage.removeItem(ENABLED); } catch { setStatus('Não foi possível guardar a preferência neste browser.'); return; }
      setActive(false); window.dispatchEvent(new Event(CHANGED)); return;
    }
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') { setStatus('A permissão não foi concedida. Podes alterá-la nas definições do browser.'); return; }
      localStorage.setItem(ENABLED, '1');
      setActive(true); setStatus('Lembrete ativado neste dispositivo.'); window.dispatchEvent(new Event(CHANGED));
    } catch { setStatus('Não foi possível ativar as notificações neste browser.'); }
  };
  return <div className="card mt-6">
    <h2 className="text-lg font-black">Lembrete diário</h2>
    <p className="mt-2 text-sm text-muted">Às 19h, se ainda não cumpriste a meta. Funciona apenas enquanto a app está aberta; o browser pode atrasar o aviso. A preferência fica neste dispositivo.</p>
    <button type="button" className="btn-ghost mt-3" onClick={() => void change()} disabled={!supported} aria-pressed={active}>{active ? 'Desativar lembrete' : 'Ativar lembrete'}</button>
    {!supported && <p className="mt-2 text-sm text-muted">As notificações não estão disponíveis neste browser.</p>}
    {status && <p className="mt-2 text-sm text-muted" role="status">{status}</p>}
  </div>;
}

export function DailyReminderManager() {
  const { profile, completions, attempts, allCompletions, allAttempts, ready } = useApp();
  const progress = useGoalStreak(profile, allCompletions ?? completions, allAttempts ?? attempts);
  useEffect(() => {
    let inFlight = false;
    const check = async () => {
      if (inFlight || !ready || !profile.onboarded || progress.completedToday || !enabled() || typeof window.Notification !== 'function' || Notification.permission !== 'granted') return;
      const now = new Date();
      if (now.getHours() < 19) return;
      const day = dateKey(now);
      try {
        if (localStorage.getItem(LAST_SENT) === day) return;
        inFlight = true;
        const title = 'Lumio — a tua meta espera por ti';
        const options = { body: 'Ainda vais a tempo de estudar um pouco hoje.' };
        try {
          new Notification(title, options);
        } catch {
          // Alguns browsers móveis apenas permitem notificações pelo service worker.
          if (!('serviceWorker' in navigator)) return;
          const registration = await navigator.serviceWorker.getRegistration();
          if (!registration) return;
          await registration.showNotification(title, options);
        }
        localStorage.setItem(LAST_SENT, day);
      } catch { /* Não suportado ou armazenamento indisponível: nunca bloquear a app. */ }
      finally { inFlight = false; }
    };
    const trigger = () => { void check(); };
    trigger();
    const timer = window.setInterval(trigger, 60_000);
    window.addEventListener('focus', trigger);
    window.addEventListener(CHANGED, trigger);
    return () => { window.clearInterval(timer); window.removeEventListener('focus', trigger); window.removeEventListener(CHANGED, trigger); };
  }, [ready, profile.onboarded, progress.completedToday]);
  return null;
}
