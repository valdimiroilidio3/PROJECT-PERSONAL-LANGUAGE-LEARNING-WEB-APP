'use client';

import { Check, Monitor, Moon, Sun } from 'lucide-react';
import { useReduceMotionPreference, useThemePreference, type ThemePreference } from '@/lib/theme';

const themeOptions: Array<{ id: ThemePreference; label: string; description: string; icon: typeof Sun }> = [
  { id: 'light', label: 'Claro', description: 'Fundo suave, tinta escura', icon: Sun },
  { id: 'dark', label: 'Escuro', description: 'Carvão profundo, superfícies elevadas', icon: Moon },
  { id: 'system', label: 'Sistema', description: 'Segue a preferência do dispositivo', icon: Monitor },
];

export function AppearanceControls() {
  const [theme, setTheme] = useThemePreference();
  const [reduceMotion, setReduceMotion] = useReduceMotionPreference();

  return (
    <section className="card" aria-labelledby="aparencia-titulo">
      <h2 id="aparencia-titulo" className="text-lg font-black tracking-tight">Aparência</h2>
      <p className="mt-1 text-xs leading-relaxed text-muted">A escolha fica guardada neste dispositivo e aplica-se a todas as páginas.</p>

      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Tema da aplicação">
        {themeOptions.map((option) => {
          const Icon = option.icon;
          const active = theme === option.id;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setTheme(option.id)}
              className={`relative flex items-center gap-3 rounded-2xl border p-4 text-left transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/30 ${
                active ? 'border-brand/50 bg-brand-soft' : 'border-line bg-cream hover:border-brand/40'
              }`}
            >
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${active ? 'bg-brand text-white' : 'bg-surface text-muted'}`}>
                <Icon size={20} aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 text-sm font-extrabold">{option.label}{active && <Check size={14} className="text-brand-ink" aria-hidden />}</span>
                <span className="mt-0.5 block text-[11px] leading-snug text-muted">{option.description}</span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-5 flex items-start justify-between gap-4 border-t border-line pt-5">
        <div className="min-w-0">
          <label htmlFor="reduzir-movimento" className="text-sm font-extrabold">Reduzir movimento</label>
          <p className="mt-0.5 text-xs leading-relaxed text-muted">Desativa animações e transições decorativas. Tem prioridade sobre a preferência do sistema.</p>
        </div>
        <button
          id="reduzir-movimento"
          type="button"
          role="switch"
          aria-checked={reduceMotion}
          onClick={() => setReduceMotion(!reduceMotion)}
          className={`relative mt-1 h-7 w-12 shrink-0 rounded-full border transition ${reduceMotion ? 'border-brand bg-brand' : 'border-line bg-cream'}`}
        >
          <span aria-hidden className={`absolute top-0.5 h-5 w-5 rounded-full bg-surface shadow transition-transform ${reduceMotion ? 'translate-x-6' : 'translate-x-0.5'}`} />
          <span className="sr-only">{reduceMotion ? 'Ativado' : 'Desativado'}</span>
        </button>
      </div>
    </section>
  );
}
