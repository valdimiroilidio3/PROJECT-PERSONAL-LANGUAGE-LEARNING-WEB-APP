'use client';

import { displayNameInitials } from '@/lib/profile';
import { Mascot } from './Mascot';

export function Avatar({ name, size = 40, className = '' }: { name?: string; size?: number; className?: string }) {
  const initials = displayNameInitials(name);
  if (!initials) {
    return <Mascot className={className} mood="wink" />;
  }
  return (
    <span
      aria-hidden
      style={{ width: size, height: size, fontSize: Math.round(size * 0.4) }}
      className={`flex select-none items-center justify-center rounded-2xl border border-brand/30 bg-brand-soft font-black leading-none text-brand-ink ${className}`}
    >
      {initials}
    </span>
  );
}
