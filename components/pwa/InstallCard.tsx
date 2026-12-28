'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Download, Smartphone, WifiOff } from 'lucide-react';
import { useInstall } from './InstallProvider';

export function InstallCard() {
  const { installed, canPrompt, ios, busy, result, install } = useInstall();
  const [online, setOnline] = useState(true);
  const [cacheMessage, setCacheMessage] = useState('');
  const [checking, setChecking] = useState(false);
  const checkOffline = async () => {
    setChecking(true);
    try {
      if (!('caches' in window) || !('serviceWorker' in navigator) || !navigator.serviceWorker.controller) {
        setCacheMessage('A app ainda não controla esta página offline. Abre-a com internet e volta a verificar.');
        return;
      }
      const names = (await window.caches.keys()).filter((name) => name.startsWith('lumio-'));
      const stores = await Promise.all(names.map((name) => window.caches.open(name)));
      const routes = ['/', '/learn', '/review'];
      const found = await Promise.all(routes.map(async (path) => (await Promise.all(stores.map((cache) => cache.match(path)))).some((response) => response?.ok)));
      const count = found.filter(Boolean).length;
      setCacheMessage(`${count} de ${routes.length} páginas principais encontradas na cache. Isto não garante que todos os recursos ou lições estejam disponíveis offline.`);
    } catch { setCacheMessage('Não foi possível verificar as páginas guardadas neste browser.'); }
    finally { setChecking(false); }
  };
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update(); window.addEventListener('online', update); window.addEventListener('offline', update);
    return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update); };
  }, []);
  return <section aria-labelledby="install-heading" className="card mt-6">
    <div className="flex items-start gap-3">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand-ink" aria-hidden><Smartphone size={21} /></span>
      <div className="min-w-0 flex-1">
        <h2 id="install-heading" className="text-lg font-black">Lumio no teu dispositivo</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted">Abre o Lumio a partir do ecrã principal, numa janela própria, como uma app.</p>
        {installed ? <p className="mt-3 text-sm font-bold text-success" role="status">O Lumio está instalado ou aberto como app neste dispositivo.</p> : canPrompt ? <button type="button" className="btn-primary mt-3" disabled={busy} onClick={() => void install()}><Download size={16} /> Instalar Lumio</button> : ios ? <p className="mt-3 text-sm text-ink">No Safari, toca em <strong>Partilhar</strong> e depois em <strong>Adicionar ao ecrã principal</strong>.</p> : <p className="mt-3 text-sm text-ink">Abre o menu do browser e procura <strong>Instalar aplicação</strong> ou <strong>Adicionar ao ecrã principal</strong>, se estiver disponível.</p>}
        {!installed && result === 'dismissed' && <p className="mt-2 text-xs text-muted" role="status">Instalação cancelada. Podes usar o menu do browser quando quiseres.</p>}
        {!installed && result === 'accepted' && <p className="mt-2 text-xs text-muted" role="status">Pedido de instalação aceite. Conclui os passos apresentados pelo dispositivo.</p>}
        {!installed && result === 'error' && <p className="mt-2 text-xs text-muted" role="status">Não foi possível abrir a instalação. Tenta pelo menu do browser.</p>}
        <p className="mt-3 text-xs leading-relaxed text-muted">Nalguns dispositivos, a app instalada e o browser podem ter dados separados. Verifica a sincronização nas Definições antes de mudares de um para o outro.</p>
        <div className="mt-4 border-t border-line pt-4">
          <p className="flex items-center gap-2 text-sm font-extrabold"><WifiOff size={16} aria-hidden /> Aprender sem ligação</p>
          <p className="mt-1 text-xs leading-relaxed text-muted">{online ? 'O dispositivo indica que tem ligação.' : 'O dispositivo indica que está sem ligação.'} A app e as páginas já abertas podem estar disponíveis offline após carregarem com ligação. A entrada na conta, a sincronização e o tutor remoto precisam de internet. O progresso é guardado neste browser quando o armazenamento está disponível.</p>
          <div className="mt-3 flex flex-wrap items-center gap-4"><button type="button" onClick={() => void checkOffline()} disabled={checking} className="text-xs font-extrabold text-brand-ink underline">{checking ? 'A verificar…' : 'Verificar páginas guardadas'}</button><Link href="/learn" className="text-xs font-extrabold text-brand-ink underline">Abrir o percurso</Link></div>
          {cacheMessage && <p className="mt-2 text-xs text-muted" role="status">{cacheMessage}</p>}
        </div>
      </div>
    </div>
  </section>;
}
