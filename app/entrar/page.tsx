'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LogIn, Mail, UserRound } from 'lucide-react';
import { authClient } from '@/lib/auth-client';
import { PageHeader } from '@/components/ui';

type Probe = 'probing' | 'available' | 'unavailable';

export default function EntrarPage() {
  const router = useRouter();
  const [probe, setProbe] = useState<Probe>('probing');
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void fetch('/api/auth/get-session', { credentials: 'same-origin' })
      .then(async (response) => {
        if (!active) return;
        if (response.status === 503) {
          setProbe('unavailable');
          return;
        }
        const data = (await response.json().catch(() => null)) as { user?: { id?: string } } | null;
        if (data?.user?.id) {
          router.replace('/');
          return;
        }
        setProbe('available');
      })
      .catch(() => {
        if (active) setProbe('unavailable');
      });
    return () => {
      active = false;
    };
  }, [router]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    setError(null);
    setNotice(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail || password.length < 8) {
      setError(password.length < 8 && trimmedEmail ? 'A palavra-passe precisa de pelo menos 8 caracteres.' : 'Preenche o e-mail e a palavra-passe.');
      return;
    }
    setPending(true);
    try {
      if (mode === 'sign-up') {
        const result = await authClient.signUp.email({ email: trimmedEmail, password, name: name.trim() || trimmedEmail.split('@')[0] });
        if (result?.error) {
          setError(result.error.message ?? 'Não foi possível criar a conta.');
          return;
        }
        setNotice('Conta criada. Se o teu projeto Neon Auth exigir verificação de e-mail, confirma a mensagem antes de entrar.');
        setMode('sign-in');
        return;
      }
      const result = await authClient.signIn.email({ email: trimmedEmail, password });
      if (result?.error) {
        setError(result.error.message ?? 'E-mail ou palavra-passe incorretos.');
        return;
      }
      router.replace('/');
    } catch {
      setError('Não foi possível contactar o serviço de autenticação. Verifica a ligação e tenta novamente.');
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="mx-auto max-w-md">
      <PageHeader eyebrow="Conta opcional" title={mode === 'sign-in' ? 'Entrar' : 'Criar conta'} description="A conta só serve para sincronizar o teu progresso entre dispositivos. A app continua a funcionar sem ela." />

      {probe === 'probing' && (
        <p role="status" className="rounded-2xl border border-line bg-surface p-6 text-center text-sm font-bold text-muted">A preparar…</p>
      )}

      {probe === 'unavailable' && (
        <div className="rounded-2xl border border-danger/30 bg-danger-soft p-6 text-sm leading-relaxed text-ink" role="alert">
          <p className="font-black text-danger">A conta não está disponível neste ambiente.</p>
          <p className="mt-1">Falta configuração do Neon Auth (variáveis de ambiente). O resto da app — lições, progresso e dados locais — funciona normalmente.</p>
          <Link href="/" className="btn-primary mt-4 inline-flex">Voltar à app</Link>
        </div>
      )}

      {probe === 'available' && (
        <form onSubmit={submit} className="card space-y-4">
          <div className="flex rounded-full border border-line bg-cream p-1 text-xs font-extrabold" role="tablist" aria-label="Entrar ou criar conta">
            <button type="button" role="tab" aria-selected={mode === 'sign-in'} onClick={() => setMode('sign-in')} className={`flex-1 rounded-full py-2 transition ${mode === 'sign-in' ? 'bg-surface text-ink shadow-sm' : 'text-muted'}`}>Entrar</button>
            <button type="button" role="tab" aria-selected={mode === 'sign-up'} onClick={() => setMode('sign-up')} className={`flex-1 rounded-full py-2 transition ${mode === 'sign-up' ? 'bg-surface text-ink shadow-sm' : 'text-muted'}`}>Criar conta</button>
          </div>

          {mode === 'sign-up' && (
            <div>
              <label className="label" htmlFor="name"><UserRound size={12} className="mr-1 inline" aria-hidden /> Nome</label>
              <input id="name" className="input" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} placeholder="O teu nome" />
            </div>
          )}
          <div>
            <label className="label" htmlFor="email"><Mail size={12} className="mr-1 inline" aria-hidden /> E-mail</label>
            <input id="email" className="input" type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="nome@exemplo.com" />
          </div>
          <div>
            <label className="label" htmlFor="password">Palavra-passe <span className="font-normal normal-case text-muted">(mín. 8 caracteres)</span></label>
            <input id="password" className="input" type="password" required minLength={8} autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="••••••••" />
          </div>

          {error && <p role="alert" className="rounded-2xl border border-danger/30 bg-danger-soft p-3 text-xs font-bold text-danger">{error}</p>}
          {notice && <p role="status" className="rounded-2xl border border-success/30 bg-success-soft p-3 text-xs font-bold text-success">{notice}</p>}

          <button type="submit" className="btn-primary w-full disabled:opacity-60" disabled={pending}>
            <LogIn size={16} aria-hidden /> {pending ? 'A entrar…' : mode === 'sign-in' ? 'Entrar' : 'Criar conta'}
          </button>

          <p className="text-center text-[11px] leading-relaxed text-muted">
            Sem conta, o progresso fica só neste browser.{' '}
            <Link href="/" className="font-bold underline underline-offset-2 hover:text-ink">Voltar à app</Link>
          </p>
        </form>
      )}
    </div>
  );
}
