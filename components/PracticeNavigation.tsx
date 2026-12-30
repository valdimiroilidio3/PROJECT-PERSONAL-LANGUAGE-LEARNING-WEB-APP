import Link from 'next/link';

const destinations = [
  { href: '/review', label: 'Revisão' },
  { href: '/practice', label: 'Situações' },
  { href: '/mistakes', label: 'Erros' },
  { href: '/vocabulary', label: 'Vocabulário' },
] as const;

type Destination = (typeof destinations)[number]['href'];

/** Liga as áreas de prática sem interromper sessões em curso. */
export function PracticeNavigation({ current }: { current: Destination }) {
  return (
    <nav aria-label="Áreas de prática" className="mb-6 flex flex-wrap gap-2">
      {destinations.map(({ href, label }) => (
        <Link key={href} href={href} aria-current={current === href ? 'page' : undefined}
          className={`rounded-2xl border px-4 py-2.5 text-sm font-extrabold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${current === href ? 'border-brand bg-brand text-white' : 'border-line bg-surface text-muted hover:border-brand hover:text-ink'}`}>
          {label}
        </Link>
      ))}
    </nav>
  );
}
