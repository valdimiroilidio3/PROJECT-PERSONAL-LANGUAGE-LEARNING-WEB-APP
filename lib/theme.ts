'use client';

import { useEffect, useState } from 'react';

export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

const THEME_KEY = 'lumio.theme';
const REDUCE_MOTION_KEY = 'lumio.reduceMotion';

const themeListeners = new Set<() => void>();
const motionListeners = new Set<() => void>();

function emit(listeners: Set<() => void>) {
  listeners.forEach((listener) => listener());
}

function readThemePreference(): ThemePreference {
  if (typeof window === 'undefined') return 'system';
  try {
    const raw = window.localStorage.getItem(THEME_KEY);
    return raw === 'light' || raw === 'dark' || raw === 'system' ? raw : 'system';
  } catch {
    return 'system';
  }
}

function readReduceMotion(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(REDUCE_MOTION_KEY) === 'true';
  } catch {
    return false;
  }
}

function systemPrefersDark(): boolean {
  if (typeof window === 'undefined') return false;
  if (typeof window.matchMedia !== 'function') return false; // jsdom e browsers antigos sem matchMedia
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function resolveTheme(preference: ThemePreference): ResolvedTheme {
  if (preference === 'system') return systemPrefersDark() ? 'dark' : 'light';
  return preference;
}

function applyResolvedTheme() {
  const preference = readThemePreference();
  const resolved = resolveTheme(preference);
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', resolved);
  }
}

export function setThemePreference(preference: ThemePreference) {
  try {
    window.localStorage.setItem(THEME_KEY, preference);
  } catch {
    // Sem armazenamento: a preferência vale só para esta sessão.
  }
  applyResolvedTheme();
  emit(themeListeners);
}

export function setReduceMotion(enabled: boolean) {
  try {
    window.localStorage.setItem(REDUCE_MOTION_KEY, String(enabled));
  } catch {
    // Sem armazenamento: a preferência vale só para esta sessão.
  }
  if (typeof document !== 'undefined') {
    if (enabled) document.documentElement.setAttribute('data-reduce-motion', 'true');
    else document.documentElement.removeAttribute('data-reduce-motion');
  }
  emit(motionListeners);
}

/** Script executado antes da hidratação — evita flash de tema errado. */
export const themeInitScript = `(function(){try{var t=localStorage.getItem('${THEME_KEY}')||'system';var m=window.matchMedia('(prefers-color-scheme: dark)').matches;var r=t==='system'?(m?'dark':'light'):t;document.documentElement.setAttribute('data-theme',r);if(localStorage.getItem('${REDUCE_MOTION_KEY}')==='true'){document.documentElement.setAttribute('data-reduce-motion','true');}}catch(e){document.documentElement.setAttribute('data-theme','light');}})();`;

export function useThemePreference(): [ThemePreference, (preference: ThemePreference) => void] {
  const [preference, setPreference] = useState<ThemePreference>('system');

  useEffect(() => {
    setPreference(readThemePreference());
    if (typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onSystemChange = () => {
      if (readThemePreference() === 'system') applyResolvedTheme();
      emit(themeListeners);
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === THEME_KEY || event.key === REDUCE_MOTION_KEY) {
        applyResolvedTheme();
        setPreference(readThemePreference());
        emit(themeListeners);
      }
    };
    const onLocal = () => setPreference(readThemePreference());
    media.addEventListener('change', onSystemChange);
    window.addEventListener('storage', onStorage);
    themeListeners.add(onLocal);
    return () => {
      media.removeEventListener('change', onSystemChange);
      window.removeEventListener('storage', onStorage);
      themeListeners.delete(onLocal);
    };
  }, []);

  return [preference, setThemePreference];
}

export function useReduceMotionPreference(): [boolean, (enabled: boolean) => void] {
  const [enabled, setEnabled] = useState<boolean>(false);

  useEffect(() => {
    setEnabled(readReduceMotion());
    if (typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onLocal = () => setEnabled(readReduceMotion());
    const onStorage = (event: StorageEvent) => {
      if (event.key === REDUCE_MOTION_KEY) onLocal();
    };
    media.addEventListener('change', onLocal);
    window.addEventListener('storage', onStorage);
    motionListeners.add(onLocal);
    return () => {
      media.removeEventListener('change', onLocal);
      window.removeEventListener('storage', onStorage);
      motionListeners.delete(onLocal);
    };
  }, []);

  return [enabled, setReduceMotion];
}

export function useResolvedReduceMotion(): boolean {
  const [forced] = useReduceMotionPreference();
  const [system, setSystem] = useState(false);

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    setSystem(media.matches);
    const onChange = (event: MediaQueryListEvent) => setSystem(event.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  return forced || system;
}
