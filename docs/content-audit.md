# Auditoria de conteúdo e motor adaptativo — FASE 8

Data: 2026-11-26 · Branch: `arena/33e4ba60-project-personal-language-lear` · Verificação estrutural e determinística (sem APIs pagas, sem validação por nativos).

Este documento distingue o que foi **garantido por testes/diagnóstico determinístico** do que **exige revisão humana**. Nada aqui substitui validação por professor(a) ou falante nativo.

## 1. Método

1. Leitura integral ou dirigida dos packs (`lib/content/*.ts`) e dos testes existentes.
2. Diagnóstico determinístico (testes temporários, depois removidos): distribuição de `correctIndex` por pack; respostas aceites duplicadas após `normalizeAnswer`.
3. Correções cirúrgicas por localização, com `count` asserted (cada substituição tem de corresponder exatamente a 1 ocorrência).
4. Gates: `npm ci` → `npm run typecheck` → `npm run lint` → `npm test` → `npm run build`.
5. Mudanças de motor (recomendação/anti-ciclo) com base exclusivamente em dados guardados (`attempts`, `vocabulary`, `completions`, `sessions`).

## 2. Achados determinísticos e correções aplicadas

### 2.1 Compreensão de leitura com resposta inconsistente com a pergunta (IT/FR/DE/ES)

A pergunta perguntava “Quantos irmãos tem…?” e o texto diz “zwei/due/deux Brüder/fratelli/frères **und/et** eine/une Schwester/soeur/sorella”. A resposta anterior (`Zwei`/`Due`/`Deux`) contradizia a explicação (“três no total”). Corrigido: pergunta passou a pedir o total de irmãos e irmãs (a1 ES já tinha sido clarificada) e o índice passa a apontar para o total (três):

| Pack | Antes | Depois |
|---|---|---|
| es | pergunta “irmãos” → resposta 0 (Cinco), explicação “cinco no total” | pergunta “…irmãos e irmãs… no total?” (Cinco) |
| it | pergunta “irmãos” → índice 1 (Due), explicação “dois irmãos” (contraditória com “due fratelli e una sorella”) | pergunta “…no total?” → índice 0 (Tre), explicação “três no total” |
| fr | pergunta “irmãos” → índice 1 (Dois) | pergunta “…no total?” → índice 0 (Três) |
| de | pergunta “irmãos” → índice 1 (Zwei) | pergunta “…no total?” → índice 0 (Drei) |

### 2.2 Respostas “aceites” fracas ou redundantes (EN, avançado)

Removidas respostas aceites que eram **gramaticalmente erradas** ou **contradiziam o enunciado** (a lição ensina a forma correta; aceitar a errada ensina o erro):

- `a1.ts` — fill `We ____ in Coimbra.`: removido `lives` (com "we" é sempre `live`).
- `a1.ts` — translate “Eu gosto de maçãs.”: removido `I like apple` (contável plural exige “apples”).
- `a1.ts` — sentence “Peça um chá…”: removido `I have tea` (afirmação geral ambígua, não é pedido educado; `I'll have tea, please` / `I will have tea, please` preservadas).
- `a1.ts` — fill “A table ____ two”: removidos `to`, `of`.
- `a1.ts` — fill “I ____ drink coffee. (nunca)”: removido `usually`.
- `a1.ts` — typo “conhe**c**ê-lo” → “conhecê-lo”.
- `advanced.ts (laterLessons)` — fill “We ____ a great film last night.”: removidos `see`, `seen` (só `saw` é passado simples).
- `advanced.ts` — translate marcação: removido `I need a appointment` (an + vogal).
- `advanced.ts` — translate reunião: removido `I look forward the meeting` (falta “to”).
- `advanced.ts` — fill “catch up”: removidos `catch`, `meet up with` (enunciado pede a expressão).
- `advanced.ts` — translate “Although it expensive, it worth” (sem verbo) removido.
- `advanced.ts` — translate detalhes da função: removido `I would like know more details about role` (falta “to”).
- `advanced.ts` — fill “I am ____ from Monday.”: removidos `availability`, `avail`.
- `es.ts` — translate “Eu quero água”: removido `Quiero un agua, por favor` (uncountable não leva artigo indefinido).

### 2.3 Duplicados normalizados em respostas aceites (7 casos, sem impacto de grading)

Detetados por diagnóstico (`normalizeAnswer`): `js-variaveis-e5` (`console.log(nome)` / `console.log(nome);`), `js-funcoes-e2` (`parâmetros`/`parametros`), `js-funcoes-e5` (duas variantes de espaçamento), `py-variaveis-e5`, `py-condicoes-e5`, `py-ciclos-e6`, `numbers-time-e2` (`o’clock`/`o'clock`). **Aceites intencionalmente** — são variantes ortográficas equivalentes; a normalização já as colapsa em grading. Listados aqui para relatório; nenhuma remoção necessária.

### 2.4 Enviesamento de posição da resposta correta (202 questões MC/reading/listening/dialogue com `correctIndex`)

Distribuição medida por pack (fração de respostas corretas na posição 0):

| Pack | n | % corretas na posição 0 | Observação |
|---|---|---|---|
| de | 19 | 74% | fortemente enviesado |
| en | 45 | 49% | equilibrado |
| es | 20 | 75% | enviesado |
| fr | 18 | 83% | fortemente enviesado |
| it | 18 | 83% | fortemente enviesado |
| javascript | 10 | 40% | equilibrado |
| nb | 22 | 59% | ligeiro |
| nl | 18 | 72% | enviesado |
| python | 10 | 70% | enviesado |
| sv | 22 | 59% | ligeiro |

(Agregado: maioria das corretas na posição 0 em quase todos os packs; en/javascript os mais equilibrados.)

**Correção aplicada — sem reescrever o conteúdo:** novo módulo `lib/shuffle.ts` (`hashSeed` FNV-1a, `mulberry32`, `seededShuffle` Fisher–Yates) e ordem de exibição **determinística** em:

- `components/MultipleChoiceOptions.tsx` (lição + /mistakes): `seededShuffle(options, options.join('|'))`.
- `app/exames/page.tsx`: índices de rádio baralhados por `seededShuffle(indices, question.id)`; a resposta guardada continua a ser o índice **original** (scoring dos simulados não muda).

Medido após a mudança: distribuição agregada ≈ 34/27/39 (posições 0/1/2) para as 202 questões — o enviesamento foi removido sem tocar no conteúdo e com a **mesma ordem em todos os dispositivos** (determinístico, não aleatório por sessão). `tests/shuffle.test.ts` fixa a propriedade (permutação exata, determinismo, não mutação).

**Nota de desenho:** o `correctIndex` nos ficheiros de conteúdo não foi reescrito; a desambiguação é feita na camada de apresentação/exame. Isto evita regressões de scoring e mantém o diff auditável.

### 2.5 Motor adaptativo (determinístico, sem APIs pagas)

`lib/analytics.ts — recommendLesson`:
- A preferência (`profile.recommendedLessonId`) só é usada se a lição estiver **desbloqueada**; caso contrário cai para a ordem do currículo (o mesmo filtro passa a valer para o fallback final). Antes, um perfil com preferência bloqueada podia ser enviado para uma lição ainda bloqueada.

`lib/recommendations.ts — getLearningPlan`:
- Novas evidências derivadas de dados guardados: `fragile` (incorrectCount ≥ 2 e não mastered), `learning` (status learning), `dueSoon` (vence nas próximas 48h), `todaysAttempts`/`todayMinutes` (minutos de hoje), `reviewActionsToday` (tentativas `source='review'` do dia).
- Descrição da revisão agora lista atrasadas, consolidação, frágeis, aprendizagem e 48h — tudo computado, nada presumido.
- Revisão curta menciona os minutos já feitos hoje (“hoje: N min”).
- **Anti-ciclo:** depois de ≥3 ações de revisão no dia, a revisão deixa de vencer como primária — a lição seguinte desbloqueada volta a ser prioridade, com a revisão visível como alternativa. Fonte: tentativas de hoje com `source='review'` (dado real).

### 2.6 UX pedagógica e robustez de fala

- `components/LessonPlayer.tsx`: no feedback de resposta incorreta, CTA “Reforçar esta estrutura no caderno de revisão →” (/review).
- `components/Speech.tsx`: `SpeakControl` desmonta limpo (cancela síntese pendente, evita setState tardio); `SpeechInput` para o reconhecimento de voz ao desmontar e limpa `stopRef` no `onEnd` — sem microfone preso após navegação.
- `lib/speech.ts` confirmado: **síntese de fala ≠ avaliação de pronúncia**. Nada no app avalia fonética; o reconhecimento textual não é apresentado como avaliação (nenhuma afirmação de proficiência fonética é feita na UI).

### 2.7 Testes e diagnóstico

- Scratch `tests/__audit__.test.ts` e `tests/__measure__.test.ts` usados como ferramenta de medição e **removidos** no fim (não ficam no repo).
- Novo `tests/shuffle.test.ts` (4 testes) fixa o contrato do shuffle determinístico.
- Testes pré-existentes mantêm-se verdes; nenhuma asserção foi enfraquecida.

## 3. Verificação executada (2026-11-26)

| Gate | Resultado |
|---|---|
| `npm ci` | OK (`node_modules` estava vazio) |
| `npm run typecheck` (tsc --noEmit) | ✅ sem erros |
| `npm run lint` (eslint app components lib tests) | ✅ sem avisos |
| `npm test` (vitest run) | ✅ **354 testes, 58 ficheiros** (antes da FASE 8: 350/57) |
| `npm run build` (next build) | ✅ 16 rotas geradas, 0 erros |

## 4. O que NÃO foi verificado (limitações honestas)

1. **Validação linguística por humanos** — todo o conteúdo foi lido e corrigido por análise textual, não por professores/nativos. ES/NL/FR/DE/IT/SV/NB/EN precisam de revisão humana antes de serem marcados como “validados”.
2. **Enviesamento residual por pack** — o shuffle determinístico equilibra a exibição na agregação; não garante distribuição perfeita por lição individual nem por pack.
3. **`javascript`/`python`** — o grading normaliza pontuação/espaços: `=` vs `==`, e `;` final, não são distinguidos (limitação de desenho do avaliador textual — documentada; não foi inventado um avaliador semântico). Os simulados de código não executam código.
4. **Listening** — as questões só são ouvíveis se o dispositivo tiver `speechSynthesis` e `language.speech`. Sem síntese, o botão desaparece (devolução `null`); não há ficheiros de áudio no projeto. Código (JS/PY) não tem exercícios de listening (consistente com `speech: false`).
5. **iPhone/iOS físico** — a PWA, a síntese e o reconhecimento de voz não foram testados em hardware real; a checklist `docs/qa-mobile-checklist.md` continua pendente de verificação física.
6. **Anti-ciclo e objetivos diários** — baseados em `source='review'` e `durationMs` persistidos; dados históricos inconsistentes (se existirem) podem alterar a recomendação do dia, mas nunca produzem uma recomendação bloqueada (garantido por `isUnlocked`).
7. **Conteúdo fora do escopo desta entrega** — `sv.ts`, `nb.ts`, `scenarios.*.ts`, `examprep.ts` e `python.ts` foram lidos de forma mais dirigida (consistência estrutural confirmada por `content-coverage` e `exams.test.ts`); não foi feita auditoria linha-a-linha de cada tradução.
8. **Sem dados fictícios** — nenhuma estatística foi inventada; toda a motivação no motor deriva de dados guardados ou fica ausente quando não há evidência.

## 5. Revisão humana necessária antes de “concluído”

1. Professor(a)/nativo(a) por pack para validar respostas e aceitar/rejeitar variantes equivalentes.
2. Decisão pedagógica sobre a ambiguidade restante de `en/cafe-e3` (`I have tea` já removido; conferir restantes variantes equivalentes).
3. Verificação física em iPhone (PWA, áudio, microfone, instalação, offline).
4. Decidir se o `correctIndex` do conteúdo deve ser reorganizado na fonte (atualmente a desambiguação é só visual/exame).
5. Homologação final dos simulados (certificado/aprovação) antes de qualquer publicação pública.

## 6. Ficheiros alterados nesta entrega

- `lib/shuffle.ts` (novo) — shuffle determinístico (hash FNV-1a + mulberry32 + Fisher–Yates).
- `lib/analytics.ts` — `recommendLesson` respeita sempre desbloqueio.
- `lib/recommendations.ts` — evidências reais (frágeis/aprendizagem/48h/hoje), descrições enriquecidas, anti-ciclo de revisão.
- `components/MultipleChoiceOptions.tsx` — ordem determinística das opções.
- `components/LessonPlayer.tsx` — CTA para /review em erro.
- `components/Speech.tsx` — teardown seguro de síntese/reconhecimento.
- `app/exames/page.tsx` — opções de rádio determinísticas por questão.
- `lib/content/{a1,advanced,es,fr,de,it}.ts` — correções de consistência (2.1, 2.2).
- `tests/shuffle.test.ts` (novo) — contrato do shuffle.
