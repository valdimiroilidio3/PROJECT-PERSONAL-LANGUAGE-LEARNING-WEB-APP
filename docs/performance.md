# Lumio English — Medição de desempenho (Lighthouse / Core Web Vitals)

> Objetivo de referência (alvos, **não resultados medidos**): LCP ≤ 2,5 s · INP ≤ 200 ms · CLS ≤ 0,1.
> Este documento é o procedimento oficial de medição. Nenhum número aqui deve ser declarado
> como "medido" sem a corrida real registada no `VALIDATION_REPORT.md`.

## O que já sabemos sem browser (dados reais da build)

Build de produção (`next build`, Node 22) — `First Load JS` por rota:

| Rota | Tamanho | First Load JS |
|---|---|---|
| `/` | 8,79 kB | 308 kB |
| `/learn` | 11,7 kB | 301 kB |
| `/lesson/[id]` | 12,4 kB | 302 kB |
| `/review` | 9,04 kB | 305 kB |
| `/tutor` | 16,8 kB | 296 kB |
| `/exames` | 7,25 kB | 257 kB |
| `/progress` | 7,83 kB | 299 kB |
| `/vocabulary` | 4,35 kB | 198 kB |
| `/settings` | 8,04 kB | 198 kB |
| `/onboarding` | 10,1 kB | 280 kB |
| `/practice` | 3,56 kB | 288 kB |
| `/entrar` | 3,33 kB | 180 kB |
| `/mistakes` | 5,44 kB | 290 kB |
| shared (todos) | 103 kB | — |

Notas: 103 kB partilhados com gzip-equivalente é razoável para um stack Next 15 + React 19;
nenhuma rota excede ~308 kB. Isto **não** prevê LCP/INP — apenas o peso de JS.

## Medição local (build de produção) — executa no teu computador

```bash
npm ci
npm run build
npm start -- --hostname 127.0.0.1 -p 3100
# noutro terminal (precisa do Chrome estável instalado):
npm i -g lighthouse@latest
lighthouse http://127.0.0.1:3100 --output=html --output-path=./lumio-home.html --view
lighthouse http://127.0.0.1:3100/learn --output=html --output-path=./lumio-learn.html --view
```

Regras de higiene:
- **3–5 corridas por rota e regista a mediana**, não a melhor corrida.
- Simula explícito: mobile (4G, CPU ×4) e desktop (sem throttling).
- Regista: versão do Chrome, data, comando, resultados por categoria (Performance, Acessibilidade, Best Practices, SEO), LCP/CLS/TBT, e o número de requests + JS transferido.
- Rotas mínimas a medir: `/` (entrada), `/learn`, `/review`, `/onboarding`.

## Medição contra produção — só tu podes fazer

A sandbox deste ambiente não alcança `lumio-english.vercel.app` (rede restrita) e não tem browser.
O Chrome local ou a ferramenta **PageSpeed Insights** (pagespeed.web.dev, grátis, usa dados reais de campo CrUX quando existirem) são os caminhos corretos:

1. PageSpeed Insights → `https://lumio-english.vercel.app/` → regista LCP/INP/CLS de **dados de campo** (se não houver tráfego suficiente, só dados de laboratório).
2. Repete para `/learn`.
3. Cola os resultados no `VALIDATION_REPORT.md` com a data.

## Sobre INP (importante)

INP **não é medível em laboratório** (Lighthouse reporta TBT como proxy). O número real vem de
utilizadores reais (CrUX/PageSpeed Insights ou RUM com a biblioteca `web-vitals`). Se quiseres
RUM no futuro, isso implica: (a) autorizar a dependência `web-vitals`, (b) decidir para onde
enviar as métricas (endpoint próprio ou serviço), (c) respeitar a privacidade (métricas agregadas,
sem PII). **Nada disso foi implementado — é uma decisão tua.**

## Critérios de ação (quando os números existirem)

| Sintoma | Ação justificada |
|---|---|
| LCP > 2,5 s | auditar imagens hero (`next/image`, priority), remover render-blocking, rever CSS |
| CLS > 0,1 | reservar espaço para imagens (`width/height`), evitar conteúdo injetado acima do fold |
| TBT/INP alto | verificar hidratação do `AppContext`, code-splitting de rotas pesadas, long tasks |
| Lighthouse Performance < 70 | análise dedicada antes de qualquer nova funcionalidade visual |

**Não** adicionar skeletons a tudo nem sacrificar acessibilidade por pontos de performance.
