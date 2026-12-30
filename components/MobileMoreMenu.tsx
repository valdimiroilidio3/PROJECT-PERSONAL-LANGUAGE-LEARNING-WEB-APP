'use client';

import { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { Ellipsis, GraduationCap, MessageCircle, Volume2 } from 'lucide-react';

const links = [
  { href: '/practice', label: 'Praticar', icon: Volume2, description: 'Situações do dia a dia' },
  { href: '/tutor', label: 'Tutor', icon: MessageCircle, description: 'Conversar e praticar' },
  { href: '/exames', label: 'Simulados', icon: GraduationCap, description: 'Preparar provas' },
];

/** Acesso móvel às páginas que não cabem na barra inferior. */
export function MobileMoreMenu({ pathname }: { pathname: string }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => { setOpen(false); }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    };
    const keyboard = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', keyboard);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', keyboard);
    };
  }, [open]);

  return (
    <div ref={root} className="relative shrink-0" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}>
      <button ref={trigger} type="button" aria-label="Mais opções" aria-expanded={open} aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((value) => !value)}
        className="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-cream text-ink transition hover:bg-brand-soft focus-visible:outline-brand">
        <Ellipsis size={22} aria-hidden="true" />
      </button>
      {open && (
        <nav id={menuId} aria-label="Mais opções de aprendizagem" className="absolute right-0 top-[calc(100%+0.5rem)] z-40 w-[min(18rem,calc(100vw-2rem))] rounded-3xl border border-line bg-surface p-2 shadow-card">
          {links.map(({ href, label, icon: Icon, description }) => (
            <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={pathname === href ? 'page' : undefined}
              className={`flex min-h-14 items-center gap-3 rounded-2xl px-3 py-2 transition hover:bg-brand-soft ${pathname === href ? 'bg-brand-soft text-brand-ink' : 'text-ink'}`}>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-ink"><Icon size={19} aria-hidden="true" /></span>
              <span className="min-w-0"><span className="block text-sm font-extrabold">{label}</span><span className="block text-xs font-medium text-muted">{description}</span></span>
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
