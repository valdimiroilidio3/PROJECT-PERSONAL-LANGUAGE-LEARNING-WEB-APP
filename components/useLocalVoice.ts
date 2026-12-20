'use client';
import { useEffect, useState } from 'react';
import { hasLocalVoice } from '@/lib/speech';

export function useLocalVoice(locale: string, enabled: boolean): boolean | null {
  const [available, setAvailable] = useState<boolean | null>(enabled ? null : false);
  useEffect(() => {
    let active = true;
    setAvailable(enabled ? null : false);
    const refresh = () => { if (enabled) void hasLocalVoice(locale).then((value) => { if (active) setAvailable(value); }); };
    refresh();
    const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
    synth?.addEventListener?.('voiceschanged', refresh);
    return () => { active = false; synth?.removeEventListener?.('voiceschanged', refresh); };
  }, [locale, enabled]);
  return available;
}
