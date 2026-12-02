# Validação em browser real e publicação — 26 nov 2026

## Ambiente

- Browser real: Chromium 158 (headless) controlado por Puppeteer, com `IndexedDB` e `speechSynthesis` disponíveis.
- Viewports testados: desktop 1280×900 e telemóvel 390×844 com touch.
- Código validado: commit `8cdd9c6` no branch `arena/3a5be4ee-project-personal-language-lear`.

## Fluxo `greetings → recarregar → progresso`

1. `/lesson/greetings` abriu com o título, objetivo e 7 exercícios.
2. Lição concluída no browser: escolha múltipla, tradução, ordem de palavras, associação, diálogo, listening e preenchimento.
3. Resumo apresentou **25 XP**, **100% de acerto** e mensagem de que os resultados ficaram guardados neste browser.
4. Recarregamento da página: a lição voltou ao intro, como esperado; o progresso não se perdeu.
5. `/progress` mostrou **1 lição concluída**, histórico com `Saudações e apresentações`, 8 respostas registadas e XP do dia.
6. A lição foi reaberta e concluída uma segunda vez: **0 XP** e aviso explícito “Esta lição já tinha sido concluída, por isso não atribui XP duplicado.”

Evidência: `validation/lesson-summary.png`, `validation/browser-validation.log`.

## Áudio dos exercícios de listening

- No exercício listening de `greetings`, o controlo de áudio estava presente (`Ouvir a frase em inglês`) juntamente com a ajuda “Ouve quantas vezes quiseres”.
- O browser chamou a Web Speech API com `Good morning! How are you?` em `en-US`, primeiro a velocidade `1` e depois a velocidade lenta `0.65` (botão `0.75×`, `aria-pressed=true`).
- Uma resposta errada foi submetida de propósito: o feedback mostrou corretamente a resposta e a linha **“Transcrição: Good morning! How are you?”**. O botão `Tentar novamente` voltou ao exercício e aceitou a resposta correta.
- Limitação honesta: o Chromium headless deste ambiente não tem vozes instaladas nem dispositivo de som, pelo que foi possível verificar as chamadas de síntese feitas pelo browser, mas não escutar a saída física.

## Navegação móvel

- Viewport 390×844: navegação inferior `grid`, sidebar `none`, largura do documento `390px` (sem overflow horizontal).
- Botões da barra inferior: `Início`, `Aprender`, `Praticar`, `Tutor`, `Progresso`, todos com 71 px de altura.
- Navegação por toque verificada para `/`, `/learn`, `/tutor` e `/progress`; cada rota abriu o conteúdo esperado sem erros de consola.
- Evidência: `validation/mobile-progress.png`, `validation/mobile-home.png`.

## Offline-first

- Com a rede do browser desligada **depois de carregar a aplicação**, a lição `greetings` foi concluída normalmente e não foi feito qualquer pedido a hosts externos.
- Ao voltar a ligar a rede, `/progress` mostrou a lição guardada — a persistência em `IndexedDB` funciona na prática.
- `/api/tutor` reporta `{"modes":[]}` e a interface mostra “Sem modelo configurado. O modo offline funciona sempre.” O tutor offline respondeu em inglês com tradução em português europeu e sugestões, sem chamadas externas. Evidência: `validation/tutor-offline.png`.
- Limitação: não existe service worker; um recarregamento **a frio sem rede** ainda depende dos ficheiros já descarregados. O modo offline-first verificado cobre o uso da aplicação já carregada e a persistência local, não uma PWA instalável. *(Superado por “PWA e modo offline — 26 nov 2026” no fim do relatório: a limitação foi removida do README e o SW passou a existir.)*

## Publicação na Vercel

- Projeto criado: `lumio-english` (`prj_3JsZDWYxlVxVWmMxZlMRIQvluiAZ`), equipa `ORBITA`.
- Deploy de produção: `dpl_6E4qNpSRt9AiAAXYL3oJoweNMJL5`, commit `8cdd9c6`, estado `READY`.
- URL pública: **https://lumio-english.vercel.app**
- Variáveis de ambiente do projeto: **nenhuma** (`envs: []`). O build usou apenas variáveis automáticas da plataforma.
- Verificação em produção: `GET /api/tutor` devolveu `modes: []` com os limites habituais; `/`, `/learn`, `/lesson/greetings` e `/progress` renderizaram corretamente, com métricas reais zeradas para um visitante novo.
- Não foi possível controlar a Vercel com o browser deste sandbox (saída bloqueada para `*.vercel.app`); as páginas de produção foram verificadas por fetch HTTP, e a interação em browser foi feita na build idêntica em `localhost`.

## Observação

- O cartão da lição `greetings` indica `20 XP` como recompensa máxima, mas a regra atual de XP atribui 25 XP numa execução perfeita. Não alterei a regra de pontuação sem aprovação, para não mudar critérios de avaliação já existentes.

---

# Expansão multilingual — 26 nov 2026 (segunda validação)

## Pacotes adicionados

O catálogo passou a ter oito percursos independentes: inglês (16 lições), espanhol (3), holandês (2), francês (2), alemão (2), italiano (2), JavaScript (2) e Python (2) — 31 lições e 15 cenários de prática. Cada pacote tem vocabulário, exercícios validados, diagnóstico retirado do conteúdo real e um cenário de tutor offline. Os percursos de código usam `L1/L2/L3` e não mostram controlos de áudio nem rótulos CEFR inventados.

## Browser real (Chromium 158)

- Configuração inicial: as oito opções apareceram; escolhi espanhol, percorri as 4 etapas e o mini-diagnóstico gerado a partir das perguntas reais da lição `es-saludos`; o plano final abriu `/learn` com “Aprender espanhol”.
- Lição `es-saludos`: concluída com 100% de acerto e 25 XP; resumo e `/progress` mostraram a lição guardada após recarregamento. Evidência: `validation/spanish-summary.png`.
- Troca para holandês: `/learn` mostrou “0 de 2 lições”, confirmando que o progresso de espanhol não contamina o novo percurso. Evidência: `validation/dutch-learn.png`.
- Troca para JavaScript: rótulos “Iniciação”, nenhum botão de áudio enganoso, campo com placeholder “Escreve o código…”. A lição `js-variaveis` foi concluída com acerto, incluindo exercício de código. Evidência: `validation/javascript-summary.png`.
- Regresso a espanhol: a lição concluída e as estatísticas continuavam presentes.
- Mobile 390×844: seletor de língua visível na barra superior, sem overflow horizontal; troca para Python atualizou a página e mostrou as duas lições do percurso. Evidência: `validation/mobile-python.png`.
- Nenhum erro de consola ou de página foi registado.

## Automações

`npm run typecheck`, `npm run lint`, `npm test` e `npm run build` terminaram com código 0. A suíte ficou com 13 ficheiros e 40 testes, incluindo isolamento de progresso entre inglês, espanhol e JavaScript e validação do catálogo completo.

### Publicação da versão multilingual

- Deploy de produção: `dpl_Bzxyji8bg97Qhtcma8NmPb1piZ9Z`, commit `f77ab59`, estado `READY`, alias **https://lumio-english.vercel.app**.
- Variáveis de ambiente: nenhuma (`envs: []`). `GET /api/tutor` em produção continuou a devolver `modes: []`.
- Verificação em produção: `/` e `/onboarding` renderizam as oito opções de aprendizagem e o título genérico “Lumio — Aprende todos os dias”.

---

# Gamificação profissional — 26 nov 2026 (terceira validação)

Inspirado nos padrões de produto de Duolingo e Tooter, mas com identidade, componentes e conteúdo originais e sem copiar ecrãs ou personagens.

## Implementado

- **Missões de hoje**: quatro cartões com progresso real — concluir uma lição, responder 10 vezes, ganhar o XP alvo e rever 3 palavras. Contagens vêm apenas de `completions`, `attempts`, XP atribuído e vocabulário guardado.
- **Ligas pessoais**: Bronze, Prata, Ouro, Safira e Diamante, com limiares explícitos e barra até ao próximo nível. Não existem rivais fictícios nem XP inventado.
- **Revisão da sessão**: no fim de cada lição, precisão por tipo de exercício, pontos guardados para revisão e atalho para o caderno.
- **Selo de liga** no cabeçalho móvel, derivado do XP total guardado.

## Browser real (Chromium 158)

- Painel inicial com 0/4 missões e liga Bronze antes de qualquer atividade.
- Lição `greetings` concluída com 100%: a revisão da sessão mostrou 7 categorias, todas 1/1, e 0 pontos guardados para revisão (respostas corretas). Evidência: `validation/session-review.png`.
- Regresso ao painel: 2/4 missões concluídas, `7 / 10 respostas`, `20 / 20 XP`, 8 palavras com revisão pendente e `75 XP até Prata`. Evidência: `validation/gamified-dashboard.png`.
- Mobile 390×844: missões e liga visíveis, `scrollWidth = innerWidth = 390`, sem overflow. Evidência: `validation/gamified-mobile.png`.
- Nenhum erro de consola.

## Automações

`typecheck`, `lint`, `test` e `build` terminaram com código 0. A suíte ficou com 14 ficheiros e 44 testes, incluindo limiares de liga e cálculo de missões a partir de atividade guardada.

### Publicação da gamificação

- Deploy de produção: `dpl_EVDBC6CiGhtdhysr1CetChopS3JJ`, commit `8c29a3c`, estado `READY`, alias **https://lumio-english.vercel.app**.
- Verificação em produção: as quatro missões, os limiares das ligas e a explicação “Não há rivais inventados” apareceram no painel inicial com dados zerados para um visitante novo.

---

# Rotinas semanais — 26 nov 2026 (quarta validação)

## Implementado

- **Quinta missão rotativa**: um de quatro desafios muda de forma determinística com o dia local (cenário de prática, respostas corretas, segunda lição ou minutos de estudo). O progresso vem apenas de eventos guardados nesse dia.
- **Desafios da semana**: três de quatro objetivos rotativos (XP semanal, dias ativos, respostas ou revisões), sempre dentro de uma janela de segunda a domingo. Nenhum valor é inventado.
- **Jardim de hábitos**: 28 dias reais com atividade guardada. Dias vazios não retiram XP, liga ou conquistas.
- Correção de layout: `min-w-0` nos cartões das grelhas do painel evita que conteúdos longos em 390 px expandam a página.

## Browser real (Chromium 158)

- Painel novo: 5 missões, quinta missão “Estuda 10 minutos”, 0 de 5 concluídas; desafios da semana `23/11 – 29/11` todos a zero; jardim com `0 dias com atividade`. Evidência: `validation/weekly-before.png`.
- Lição `greetings` concluída com 100% de acerto.
- Regresso ao painel: 2 de 5 missões concluídas, `7 / 10 respostas`, `20 / 20 XP`; desafios da semana com `25 / 150 XP`, `1 / 3 dias` e `7 / 40 respostas`; jardim com `1 dia com atividade` e `25 XP no período`. Evidência: `validation/weekly-after.png`.
- Mobile 390×844: desafios e jardim visíveis, `scrollWidth = innerWidth = 390`, sem overflow. Evidência: `validation/weekly-mobile.png`.
- `ERRORS []`: nenhum erro de consola ou de página.

## Automações

`npm run typecheck`, `npm run lint`, `npm test` e `npm run build` terminaram com código 0. A suíte ficou com 14 ficheiros e 49 testes, cobrindo rotação diária, janela semanal, contagens por dia ativo e o facto de dias vazios não subtraírem progresso. O build gerou 12 rotas.

### Publicação das rotinas semanais

- Deploy de produção: `dpl_ESqu474PXuNJMm4qZjV2kz5af93C`, commit `8efff13`, estado `READY` com `readySubstate PROMOTED`, alias **https://lumio-english.vercel.app**.
- Verificação em produção: painel com 5 missões (a quinta “Estuda 10 minutos”), desafios na janela `23/11 – 29/11` e jardim com `0 dias com atividade` para um visitante novo. Nenhuma variável de IA foi adicionada; `GET /api/tutor` continua a devolver `modes: []`.

---

# Mais vida no Lumio — 26 nov 2026 (quinta validação)

Pedido: mais imagens, animações de acerto/erro, mais vozes para ditar as frases e mais missões/tarefas. Tudo 100% local e derivado de atividade guardada.

## Implementado

- **Ilustrações originais do Nori** (comissionadas para o Lumio, sem material de terceiros): jornada ao nascer do sol (`public/images/nori-journey.jpg`, também OG do site), pódio da liga (`nori-league.jpg`) e jardim de hábitos (`nori-garden.jpg`).
- **Animações com intenção**: explosão de confete no painel de feedback de acerto; abanão curto no cartão e pop no coração ao errar; chuva de confete no ecrã de resultados; XP, acerto e minutos contam a partir de zero até ao valor real (nunca inventado); barras de competências animadas por tipo de exercício; mascote saltita no fim da lição; chama de sequência pulsante no cabeçalho móvel. Tudo respeita `prefers-reduced-motion`.
- **Vozes de leitura (Definições)**: 4 personas (Automática, Nori energético, Mentor calmo, Expresso) que remodelam a voz do sistema (altura/velocidade) + seletor por língua com as vozes que o browser/SO expõe, ordenadas por correspondência (locale exato > prefixo; vozes locais antes de online; motores completos antes de compactos), pré-escuta e estado vazio honesto. A escolha fica em `localStorage` e aplica-se a todos os botões de ouvir frases (lições, prática, revisão, tutor offline). Nada é gravado nem enviado.
- **Mais missões**: 6 missões diárias (4 fixas + 2 rotativas de um conjunto de 7 — cenário, respostas certas, segunda lição, minutos de estudo, escutas, lição sem erros, 2 palavras no caderno); desafios da semana mostram agora 4 de 6 objetivos rotativos (XP, dias ativos, respostas, revisões, 45 minutos, 2 lições sem erros); novo **Desafio do mês** (janela de calendário local: 400 XP / 12 dias / 120 respostas / 8 lições, escolhido pelo mês).
- Metadados OpenGraph com a ilustração da jornada.

## Browser real (Chromium via @sparticuz/chromium)

27/27 verificações PASS, 0 erros de página/consola:

- Painel: 6 missões com contador `0 de 6 concluídas`; Desafio do mês (novembro 2026 → “Responde 120 vezes”); 4 desafios da semana; imagens do pódio e do jardim carregadas; sem overflow horizontal em 390 px. Evidência: `validation/life-dashboard.png`, `validation/life-mobile.png`.
- Onboarding: banner da jornada renderizado (`naturalWidth > 0`). Evidência: `validation/life-onboarding.png`.
- Lição `greetings` completa por automação: acerto detetado → confete detetado no painel (`validation/life-feedback-correct.png`); erro → abanão detetado e resposta correta revelada (`validation/life-feedback-wrong.png`); “Tentar novamente” acertou; resumo com `XP recebido` contado até 23 após 1 erro em 7 (`validation/life-summary.png`).
- Definições: secção “Vozes de leitura”, 4 personas com pré-escuta, estado vazio honesto para vozes (Chromium headless não expõe vozes). Evidência: `validation/life-settings-voices.png`.
- Lições do Chromium headless não têm vozes do sistema; em Chrome/Edge real aparecem no seletor. O estado vazio não bloqueia nada.

## Automações

`npm ci` (node_modules não vem no snapshot), `npm run typecheck`, `npm run lint`, `npm test` (15 ficheiros, 60 testes) e `npm run build` (12 rotas) — todos com código 0. Novos testes: rotação de 7 variantes de missão em 2 slots, 6 objetivos semanais com novas contagens (minutos, lições perfeitas), janela e contagens do Desafio do mês, ranking/seleção de vozes e personas.

## Publicação

Ainda não publicado em produção — aguarda integração em `main` e deploy.

# Tutor com personagens e conversa por voz — 27 nov 2026 (sexta validação)

## O que foi implementado

- **Personagens de roleplay** (`lib/tutor/characters.ts`): cada cenário do tutor é interpretado por uma personagem original e distinta (Nori, Maya, Tomás, Rui, Sofia, Leo, Dr.ª Campos, Ana, Dev Ruiz), com nome, papel na cena, mini-biografia para o modelo remoto e emoji na interface. O botão "Começar com {personagem}" faz a personagem abrir a cena em voz da conversa.
- **Conversa por voz** no `/tutor` (apenas quando o browser suporta reconhecimento e síntese e a língua tem voz): toggle "Conversa por voz" na barra da conversa; ao parar de falar, a transcrição é enviada automaticamente; a resposta da personagem é lida em voz alta no sotaque/persona de voz escolhida em Definições. Nas mensagens ditadas aparece o rótulo "Ditado por voz · N palavras · a transcrição vem do browser e não mede pronúncia".
- **Cartão de fluência local** (`lib/tutor/fluency.ts`, "Como está a tua fluência (texto)"): palavras, variedade lexical, muletas (uh/um/…), tamanho médio/máximo das frases — calculado apenas a partir do texto escrito ou ditado, com sugestões e sugestão de dificuldade com um clique. Nunca avalia pronúncia, sotaque, entoação ou tempos verbais de fala.
- **Tutor remoto em personagem**: o system prompt manda o modelo interpretar a personagem (sem quebrar a quarta parede), responder em no máximo duas frases curtas e, nas correções, incluir apenas dicas de estudo de pronúncia quando aplicável — nunca classificações.
- **Abertura offline em personagem**: a conversa começa pela fala de abertura da personagem (fluxo "Começar com"); o modo offline compensa o turno para não repetir a abertura.
- **Honesto por desenho**: sem gravação, sem rede adicional (quando offline), sem métricas inventadas; o painel declara os limites da análise.

## Verificação

- Chromium (via `@sparticuz/chromium` + `playwright-core`) em desktop e mobile (390 px): toggle de voz ativa e legenda de envio automático visíveis, personagem e abertura renderizadas, correção local de gramática aplicada ("I am agree" → "I agree"), painel de fluência com valores reais a partir do texto ditado/escrito, sem erros de página ou de consola, sem overflow horizontal no mobile. Evidência: `validation/tutor-character.png`, `validation/tutor-mobile.png`.
- Testes novos em `tests/tutor-fluency.test.ts`: fluência (contagem, variedade, muletas, frases), sugestão de dificuldade (subir/consolidar/neutro), cobertura de personagens para todos os pacotes e cenários, abertura por personagem.
- `npm run typecheck`, `npm run lint`, `npm test` (16 ficheiros, 71 testes) — todos com código 0.

## Publicação

Ainda não publicado em produção — aguarda integração em `main` e deploy.

# Vida visual, segunda ronda — 27 nov 2026 (sétima validação)

## O que foi implementado

- **Três novas ilustrações originais** no mesmo estilo de aquarela: `nori-practice.jpg` (Nori atrás do balcão de um café, para a seleção de situações de prática), `nori-review.jpg` (Nori num canto de leitura a jogar com cartões de vocabulário, para o estado vazio da revisão e do caderno e para o fim da sessão de revisão) e `nori-progress.jpg` (Nori no cimo de um monte com bandeira de estrela, no cabeçalho do Progresso).
- **Entra em cena** (`components/effects.tsx`): `Stagger`/`StaggerItem` (entrada em cascata da grelha de situações), `FadeUp` (secções) e componentes que devolvem `<div>` simples quando `prefers-reduced-motion` está ativo.
- **EmptyState com ilustração opcional** (`components/ui.tsx`): estado vazio da revisão e do caderno mostram a ilustração; sem ilustração o comportamento anterior mantém-se.
- **ProgressBar com brilho** (`app/globals.css` + `ui.tsx`): brilho em onda via `::after`, desativado com `prefers-reduced-motion`.
- **Celebrações**: confetti no ecrã de resultado da prática e no fim da sessão de revisão, check-circle da prática com pop elástico, XP ganho na prática com CountUp, conquistas conquistadas no Progresso com pop elástico escalonado.
- Testes novos: `tests/life-visual.test.tsx` (ilustração no EmptyState, cascata/FadeUp, papel progressbar).

## Verificação

- Chromium (via `@sparticuz/chromium` + `playwright-core`): hero de prática visível e sem overflow em desktop e 390 px, estados vazios com ilustração, Progresso com ilustração (escondida no mobile por desenho), 0 erros de página/consola. Evidência: `validation/practice-hero.png`, `validation/review-empty.png`, `validation/vocabulary-empty.png`, `validation/progress-life.png`, `validation/life-mobile.png`.
- `npm run typecheck`, `npm run lint`, `npm test` (17 ficheiros, 75 testes) e `npm run build` (12 rotas) — todos com código 0.
- Nota: o servidor de desenvolvimento ("Lumio app") foi reiniciado — o `.next/` tinha sido substituído pelo `npm run build` com o dev server ligado.

## Publicação

Ainda não publicado em produção — aguarda integração em `main` e deploy.

# Vida visual, terceira ronda — 27 nov 2026 (oitava validação)

## O que foi implementado

- **Duas novas ilustrações originais**: `nori-learn.jpg` (Nori com mochila e livro, a caminho da "escola" — hero da página Aprender) e `nori-lesson.jpg` (Nori no quadro a explicar — banner do ecrã de introdução da lição).
- **Aprender**: hero ilustrado, grelha de lições e secção "Como funciona" entram em cascata.
- **Intro da lição**: banner da sala de aula no cartão de abertura.
- **Dashboard**: seis tiles de estatísticas entram em cascata (FadeUp escalonado).
- **Onboarding**: o passo final "Plano pronto" celebra com confetti e pop elástico do mascote.
- `StatTile` preenche a altura do contentor para alinhamento uniforme.

## Verificação

- Chromium em desktop e 390 px: hero de Aprender visível (16 lições em cascata), banner da lição visível, botão "Começar lição" presente, dashboard completo sem overflow, 0 erros de página/consola. Evidência: `validation/learn-hero.png`, `validation/lesson-intro.png`, `validation/dashboard-life.png`, `validation/life2-mobile.png`.
- `npm run typecheck`, `npm run lint`, `npm test` (17 ficheiros, 75 testes) e `npm run build` (12 rotas) — todos com código 0 (uma primeira execução do build falhou transientemente a seguir ao compile e passou à segunda; o dev server foi reiniciado de seguida).
- Rotas confirmadas com HTTP 200 no dev server após reinício.

## Publicação

Ainda não publicado em produção — aguarda integração em `main` e deploy.

# Expansão do catálogo em todos os pacotes — 27 nov 2026 (nona validação)

## O que foi implementado

- **Sete novas lições** (uma por pacote não-inglês), no mesmo formato e validação das existentes: `es-familia` (La familia y los amigos), `nl-winkelen` (Winkelen in de winkel), `fr-restaurant` (Au restaurant), `de-einkauf` (Einkaufen im Supermarkt), `it-ristorante` (Al ristorante), `js-arrays` (Arrays e métodos, L2) e `py-ciclos` (Ciclos for, L2). Cada lição traz vocabulário novo e 6–7 exercícios validados no arranque do módulo.
- **Sete novos cenários de prática** (um por pacote não-inglês): `es-cafe`, `nl-winkel`, `fr-restaurant`, `de-bahnhof`, `it-mercato`, `js-arrays` e `py-ciclos` — palavras-chave, traduções e modelos alinhados com os prompts.
- **Tutor offline em personagem nas novas cenas** (aberturas e guião próprio para cada um dos sete cenários) e **novas personagens**: Lucía (café La Esquina), Sanne (loja de Amesterdão), Théo (bistrô Chez Théo), Jonas (bilheteira na estação), Giulia (mercado) e Dev Ruiz (arrays e ciclos).
- Testes novos: `tests/content-expansion.test.ts` (mínimo de 3 lições e 2 cenários por pacote, consistência prompts/keywords/modelos, personagens e abertura do tutor para os sete cenários novos).

Estado do catálogo: **38 lições e 22 cenários** (inglês 16 lições/8 cenários; espanhol 4/2; os restantes pacotes 3 lições/2 cenários cada).

## Verificação

- `npm run typecheck`, `npm run lint`, `npm test` (**18 ficheiros, 81 testes**) — todos com código 0. `validateLessons` corre no arranque do módulo e é exercida pelos testes.
- `npm run build` ×2 (12 rotas) — OK nas duas execuções consecutivas.
- Dev server reiniciado após o build; todas as rotas respondem HTTP 200 (incluindo as sete novas lições).
- Nota honesta: o e2e em Chromium headless não pôde correr nesta ronda — o sandbox foi recriado e `libnspr4.so`/`libnss3.so`/`libnssutil3.so` não existem no sistema (sem permissão para instalar). Verificação feita por testes de conteúdo, build e arranque de todas as rotas; a próxima validação com browser deve repetir esta ronda no visual.
- Documentação atualizada (`README.md`: 22 cenários, 81 testes).

## Publicação

Ainda não publicado em produção — aguarda integração em `main` e deploy.

# Simulados, provas e preparação de exames — 27 nov 2026 (décima validação)

## O que foi implementado

- **Simulados A1 (“Simulados”)** em `/exames`: um por língua natural (inglês, espanhol, neerlandês, francês, alemão, italiano), cada um com 10 questões originais de escolha múltipla distribuídas por leitura (passagem partilhada, 4 itens), audição (3 itens, voz do sistema com texto repetível) e vocabulário (3 itens). Perguntas originais baseadas no percurso — não são exames oficiais e não emitem certificado; o resultado é declarado indicativo na interface e no cabeçalho de `lib/exams.ts`.
- **Simulador de exame completo**: cronómetro estrito de 10 minutos com entrega automática a zero, nota por secção e nota global, patamar de aprovação de 60%, ecrã de resultado com confetti (reduzido a zero se preferires menos animação), XP de 1 por acerto mais 10 de bónus por aprovação, e tentativas gravadas no progresso (`practice`). Pacotes de programação mostram um estado vazio honesto em vez de um exame falso de proficiência.
- **Oito novas lições de preparação para exames** (uma por pacote): `en-formal-email` (A2, email formal), `es-exam-avisos`, `nl-exam-omroepen`, `fr-exam-annonces`, `de-exam-durchsagen`, `it-exam-annunci` (A2, leitura/audição de avisos e registo formal), `js-exam-previsao` e `py-exam-previsao` (L3, previsão de código, formato de prova técnica). Catálogo: 46 lições (inglês 17; espanhol 5; neerlandês/francês/alemão/italiano 4 cada; JavaScript/Python 4 cada).
- **Seis novos cenários de prática (A2, credibilidade)**: `en-networking` e cinco entrevistas formais — `es-entrevista`, `nl-sollicitatie`, `fr-entretien`, `de-vorstellungsgespraech`, `it-colloquio` — com tutor offline em personagem (aberturas, guiões, personagens: Priya, Elena Ruiz, Mark, Chloé, Hannah, Marco). Catálogo: 28 cenários (inglês 9; 3 cada nos pacotes naturais restantes; 2 cada nos pacotes de código).
- **Ligação na interface**: item “Simulados” (GraduationCap) na navegação lateral entre Revisão e Progresso; a XP do topo continua a contar completions + tentativas de prática/revisão, incluindo as tentativas de simulado.
- Testes: `tests/exams.test.ts` (estrutura dos 6 simulados, unicidade e validade das questões, pontuação por patamar de 60%, bónus de XP, formato "N/M") e `tests/content-expansion.test.ts` alargado (novas lições e cenários). **19 ficheiros, 89 testes.**
- README atualizado (46 lições, 28 cenários, 89 testes, rota `/exames`, personagens novas).

## Verificação

- `npm run typecheck`, `npm run lint`, `npm test` (19 ficheiros, 89 testes) e `npm run build` (13 rotas, `/exames` estático, 12.7 kB) — todos com código 0.
- Dev server reiniciado após o build; todas as rotas respondem HTTP 200 (`/`, `/learn`, `/practice`, `/tutor`, `/vocabulary`, `/review`, `/exames`, `/progress`, `/settings`, `/onboarding`).
- Nota honesta: o e2e em Chromium headless continua indisponível neste sandbox (faltam `libnspr4.so`/`libnss3.so`/`libnssutil3.so`, sem permissão para instalar). Verificação feita por testes unitários/de conteúdo, build e arranque de todas as rotas; a interação completa do simulado (cronómetro, áudio, entrega automática) deve ser repetida no browser na próxima ronda com ambiente completo.

## Publicação

Ainda não publicado em produção — aguarda integração em `main` e deploy.

# Simulados A2 para inglês e espanhol — 27 nov 2026 (décima primeira validação)

## O que foi implementado

- **Dois simulados A2 originais** — `en-a2` e `es-a2` em `lib/exams.ts` — com **15 questões de escolha múltipla** (leitura 6 com passagem partilhada sobre planos de fim de semana, audição 5 com voz do sistema, vocabulário 4 de registo de exame), **15 minutos** e aprovação indicativa a partir de 60%. XP mantém a regra: 1 por acerto + 10 de bónus por aprovação (tudo certo = 25 XP).
- **`/exames` com seletor de nível A1/A2** (tabs "A1 · Base" / "A2 · Elementar") visível apenas para inglês e espanhol; os restantes pacotes naturais mantêm só o A1 e os pacotes de código mantêm o estado vazio honesto. `examsFor()` devolve os simulados por língua; `examFor(languageId, level)` continua a devolver o A1 por omissão.
- Perguntas originais baseadas no percurso A2 (planos e fim de semana, pedidos em lojas e transportes, registo formal) — não são exames oficiais e não certificam nada; o resultado é declarado indicativo.
- Testes: `tests/exams.test.ts` alargado — formato dos A2 (15/15 min/60%, secções 6-5-4), `examsFor` por pacote, patamar de 60% no A2 (9/15 aprova), 25 XP com tudo certo. **19 ficheiros, 91 testes.**
- README atualizado (simulados A1+A2, 91 testes).

## Verificação

- `npm run typecheck`, `npm run lint`, `npm test` (19 ficheiros, 91 testes) e `npm run build` (13 rotas, `/exames` estático, 15.7 kB) — todos com código 0.
- Dev server reiniciado após o build; todas as rotas respondem HTTP 200.
- Nota honesta: o e2e em Chromium headless continua indisponível neste sandbox; a interação completa (seletor de nível, cronómetro, áudio, entrega automática) deve ser repetida no browser.

## Publicação

Ainda não publicado em produção — aguarda integração em `main` e deploy.

# Simulados na dashboard e na revisão — 27 nov 2026 (décima segunda validação)

## O que foi implementado

- **Dashboard**: novo cartão “Simulados” na barra lateral (a seguir a “Revisão inteligente”) com dados reais — melhor resultado por simulado (nota, `N/N`, tentativas, XP acumulado, estado “Aprovado”/“Por fazer”), barra de progresso e CTA direto (`/exames`). Para pacotes sem simulados (código), uma linha honesta explica a alternativa de exercícios e projetos.
- **Revisão**: banner compacto com o melhor resultado nos simulados (nível, `N/N`, percentagem) e ligação direta para `/exames`; escondido em pacotes sem simulados.
- **`examAttemptStats()`** em `lib/exams.ts` — derivada exclusivamente das tentativas guardadas (`<examId>-complete`); parse tolerante a formatos estranhos (ignora-os no cálculo do melhor resultado, mas conta-os como tentativas), `passed` só com patamar ≥ passPercent e pelo menos uma tentativa.
- Testes: `examAttemptStats` coberto em `tests/exams.test.ts` (tentativas, melhor resultado, XP, última data, patamar). **19 ficheiros, 92 testes.**

## Verificação

- `npm run typecheck`, `npm run lint`, `npm test` (19 ficheiros, 92 testes) e `npm run build` (13 rotas) — todos com código 0.
- Dev server reiniciado após o build; rotas `/`, `/review`, `/exames` (e restantes) respondem HTTP 200.
- Nota honesta: o e2e em Chromium headless continua indisponível neste sandbox; o cartão e o banner devem ser confirmados no preview.

## Publicação

`main` publica automaticamente no Vercel a cada merge (confirmado: merge do PR #6 → produção `READY`/`PROMOTED` às 20:33 UTC em https://lumio-english.vercel.app).

# Simulados na página de Progresso — 27 nov 2026 (décima terceira validação)

## O que foi implementado

- **Secção “Simulados”** na página de progresso (entre Conquistas e Histórico de sessões): um cartão por simulado disponível no pacote (A1 em todos os naturais; A2 em EN/ES) com percentagem máxima, melhor resultado `N/N`, nº de tentativas, XP acumulado, selo “Aprovado”/“Em treino”/“Por fazer”, patamar exigido, as **últimas 4 tentativas** (data, `N/N`, %, XP, Aprovado/Não aprovado vs. o patamar real do exame) e CTA direto para `/exames`. Pacotes de código veem um estado vazio honesto; a nota “Resultados indicativos…” acompanha a secção.
- **`examAttemptHistory()`** em `lib/exams.ts` — tentativas completas normalizadas (mais recentes primeiro, formatos estranhos ignorados, limite configurável); coberto por teste.
- Testes: novo caso para `examAttemptHistory` (ordenação, ignorar registos estranhos, limite). **19 ficheiros, 93 testes.**
- README atualizado (93 testes; secção Simulados no progresso).

## Verificação

- `npm run typecheck`, `npm run lint`, `npm test` (19 ficheiros, 93 testes) e `npm run build` (13 rotas, `/progress` 6.4 kB) — todos com código 0.
- Dev server reiniciado após o build; rotas `/`, `/progress`, `/review`, `/exames` respondem HTTP 200.
- Nota honesta: o e2e em Chromium headless continua indisponível neste sandbox; a nova secção deve ser confirmada no preview.

## Publicação

`main` publica automaticamente no Vercel a cada merge (confirmado nas últimas rondas).

# Passada de acessibilidade — 27 nov 2026 (décima quarta validação)

## O que foi feito

- **Skip link** “Saltar para o conteúdo principal” (visível apenas em foco) e `<main id="conteudo-principal" tabIndex={-1}>`.
- **`ProgressBar`** aceita `label` — todas as barras (progresso, revisão, categorias, simulados, secções de exame, atividade semanal) têm nome acessível e `aria-valuetext`.
- **Runner de exame**: cada questão é um `<fieldset>` com `<legend>` (grupo de rádio válido); secções com `aria-labelledby`; seletor de nível usa `role="group"` + `aria-pressed`; foco movido para o título da prova ao iniciar; botão de áudio desativado com explicação; temporizador mantém `role="timer"`.
- **Ícones decorativos** ignorados por leitores de ecrã (StatTile, badges).
- **Ícones e toggles** já usavam `aria-label`/`aria-pressed` em revisão, vocabulário, definições e navegação (inferior e lateral) — confirmado, sem alterações.
- README com secção “Accessibility”.

## Verificação

- typecheck, lint, testes (19 ficheiros, 93) e build (13 rotas) OK; rotas principais HTTP 200.
- Nota honesta: o e2e com leitor de ecrã real não foi executado neste sandbox; confirmar com NVDA/VoiceOver no preview.

# Acessibilidade a fundo — 28 nov 2026 (décima quinta validação)

## O que foi feito (todas as rotas)

- **Contraste WCAG AA** revisto token a token: `muted` #77766F→#68675F (antes falhava em cream/sun-soft/soft sobre 4.5), `success` #3FA66B→#2C7A4E (3.05→5.25 em branco), `danger` #E46B5A→#BC4334 (3.21→5.26), novo `sun-ink` #7A6800 para texto/ícones dourados (antes #E8CE00, 1.58:1 → 5.52:1). `sun-deep` mantido só para hover/gráficos; DESIGN_SYSTEM.md atualizado.
- **Todas as `ProgressBar` nomeadas**: meta diária XP, missões, liga, desafio do mês, desafios da semana, simulados (dashboard e progresso), percurso, lição, cenário de prática, revisão, atividade e categorias.
- **Dashboard/Aprender/Prática**: filtros do percurso com `role="group"`+`aria-pressed` (era tablist sem tabpanels); links de lição com nome único (“Começar lição: …”); input de resposta da lição com `aria-label`.
- **Tutor**: seletor de modo com `aria-pressed`; conversa como `role="log" aria-live="polite"` nomeada.
- Confirmado sem alterações necessárias: onboarding (aria-pressed em todas as escolhas), settings e vocabulário (labels/sr-only), skip link e fieldset/legend (ronda anterior).

## Verificação

- typecheck, lint, testes (19 ficheiros, 93) e build (13 rotas) — OK; rotas principais HTTP 200.
- Contraste calculado por fórmula WCAG (relativa, luminância linearizada). Teste real com leitor de ecrã continua por fazer neste sandbox.

# Tela de introdução — 28 nov 2026 (décima sexta validação)

## O que foi feito

- **Splash de entrada** (`components/Splash.tsx`, renderizada no AppShell por cima de toda a aplicação): Nori + wordmark “Lumio” + lema “Aprende todos os dias” + barra de progresso linear.
- **5 s na primeira visita, ~1.5 s nas seguintes**, lembrado em `localStorage` (`lumio.introSeen`); sem skip, por pedido.
- Acessível: `role="status"` com rótulo, texto `sr-only` para leitores de ecrã; sem animação quando `prefers-reduced-motion: reduce`.
- 100% local, sem pedidos de rede. Chave alinhada com a convenção `lumio.*`.

## Verificação

- typecheck, lint, testes (19 ficheiros, 93) e build (13 rotas) OK; todas as rotas HTTP 200 no dev server reiniciado.
- Nota honesta: a experiência exata (5 s / 1.5 s, sem salto) deve ser confirmada no preview; o e2e com browser real continua indisponível neste sandbox.

# Definições enxutas — 28 nov 2026 (décima sétima validação)

## O que foi feito

- Secção “Privacidade e armazenamento” (3 blocos verbosos) reduzida a “Privacidade” com duas linhas.
- “Backup e restauro”: removidos os textos explicativos; ficam só os botões Exportar/Importar.
- “Repor progresso”: aviso encurtado; a confirmação “REDEFINIR” mantém-se.
- Secção “Microfone e acessibilidade” removida (info vive nas definições do browser).
- “Vozes de leitura”: introdução e notas encurtadas; estado vazio mais direto.
- Helper text do seletor de língua e descrição do cabeçalho encurtados.
- Nada de funcional foi removido (storage mode, modelos remotos, personas e seletor de vozes mantêm-se).

## Verificação

- typecheck, lint, **93 testes** (19 ficheiros) e build OK; todas as rotas HTTP 200.

# CI com GitHub Actions — 28 nov 2026 (décima oitava validação)

## O que foi feito

- Novo workflow `.github/workflows/ci.yml`: em `push` para `main` e em cada PR para `main` corre checkout, Node 22 com cache npm, `npm ci`, typecheck, lint, **93 testes** e build. Grupo de concorrência por ref (cancela execuções antigas no mesmo ramo).
- README ganhou secção “CI”.

## Verificação

- YAML escrito à mão; o workflow só é comprovado quando correr no GitHub (primeira execução acompanhará o merge desta PR). Comandos idênticos aos validados localmente (typecheck, lint, 93 testes, build 13 rotas).

# Reforço de testes — 28 nov 2026 (décima nona validação)

## O que foi feito

- **`tests/splash.test.tsx`** (3 casos): primeira visita fica ~5s e regista `lumio.introSeen` no fim; visitas seguintes fecham após ~1.5s; sem `localStorage` disponível comporta-se como primeira visita sem rebentar.
- **`tests/achievements.test.ts`** (7 casos): nenhuma conquista sem atividade (progresso 0), “Primeiros passos”, “Centenário” (100 XP), “Ouvido atento” (19 vs 20 revisões), “Voz ativa” (3 conversas), “Colecionador” (50 palavras com familiaridade — não revistas não contam).
- **103 testes** (21 ficheiros, antes 93/19).
- README e CI atualizados (103 testes).

## Verificação

- typecheck, lint e **103 testes** OK; build OK (13 rotas).

# Reconstrução do onboarding — 28 nov 2026 (vigésima validação)

## O que foi feito

- **Novo fluxo de onboarding em 9 passos** (`/onboarding`): boas-vindas (“Vamos aprender uma nova língua?”, CTA “Vamos começar”), língua-alvo, objetivo, nível autoavaliado, fonte de aquisição (opcional), desafios (multiseleção, persistida), compromisso diário (5/10/15/20 min), plano gerado a partir das escolhas reais e ecrã “pronto”.
- **Um ecrã por pergunta**, PT-PT, mobile-first (360–430px) com largura máxima em desktop, barra de progresso com `role="progressbar"` e botão Voltar que preserva respostas, CTA fixo no fundo com `env(safe-area-inset-bottom)`, desativado enquanto obrigatórios falham, opcionais ignoráveis (fonte e desafios), foco visível herdado do `globals.css`, `prefers-reduced-motion` respeitado (Framer Motion `useReducedMotion`), sem temporizadores a forçar avanço.
- **Persistência local e retomável**: rascunho validado e tipado guardado na store `kv` (chave `onboarding-draft`) a cada alteração; recarregar a página retoma onde ficou; rascunho corrompido é rejeitado pelo validador; compleção só marca `onboarded: true` após escrita do perfil e confirmação `getStorageMode() === 'indexeddb'`; se falhar, erro acionável no ecrã (“Tentar novamente” / “Continuar mesmo assim”) e o rascunho **não** é apagado; clique duplo no CTA final bloqueado por ref.
- **Sem dados inventados**: só pacotes com lições reais são listados (en, es, fr, it, de, nl, javascript, python — JA/ZH/PT ficam de fora por não terem conteúdo); primeira lição real via `lessonsFor`; nível autoavaliado mapeado ao modelo existente com honestidade (sem claims de avaliação CEFR); plano sem estatísticas/previsões falsas; fonte fica só no dispositivo, sem analytics/tracking novos.
- **Nível** apresentado como autoavaliação honesta; **promessas** de fluência não são feitas.
- **Plano** mostra língua/nível/objetivo/minutos, primeira lição real (título, objetivo, nº exercícios, minutos) e focos derivados dos desafios escolhidos (máx. 3).
- **Módulos novos**: `lib/onboarding.ts` (passos, packs, rascunho+validador, helpers), `components/onboarding/{OnboardingProgress,SelectionCard,PlanSummary}.tsx`.
- **`lib/types.ts`**: `Profile.challenges?` e `Profile.acquisitionSource?` (export/import de backup passa os campos adicionais; validação de backup continua a aceitar perfis antigos sem esses campos).
- **Testes novos** (`tests/onboarding.test.ts` 7 casos, `tests/onboarding-flow.test.tsx` 5 casos): validação de obrigatórios, multiseleção com toggle, navegação Voltar a preservar respostas, retoma após recarregar, saltar opcionais, falha de persistência → erro no ecrã + continuar mesmo assim, conclusão → `/`, duplicação bloqueada.
- **115 testes** (23 ficheiros, antes 103/21). README e CI atualizados (115 testes).

## Verificação

- `npm run typecheck` OK; `npm run lint` OK; **`npm test` 115/115 OK** (23 ficheiros); `npm run build` OK (13 rotas).
- Sem verificação em browser real nesta ronda — comportamento visual deduzido de testes de integração (jsdom) e do build; a validação visual deve ser feita no deploy.
- **Definições simplificadas** (diretiva do utilizador: “não são erros, são informações que o cliente não precisa saber — elimina”): removidos da `/settings` a chamada a `/api/tutor` que expunha os modelos externos configurados, a linha “Armazenamento: IndexedDB · modelos externos…”, e o bloco legado “Mini-diagnóstico: N pontos”. Mantidas todas as funções (plano, backup/restauro, repor, vozes); nada de técnico interno fica exposto.

# Conta e sincronização com Postgres — 28 nov 2026 (vigésima primeira validação)

## O que foi feito

- **Conta opcional com Neon Auth** (better-auth, via `@neondatabase/auth`): `lib/auth.ts` (singleton lazy no servidor), `lib/auth-client.ts` (cliente same-origin `/api/auth`), handler montado em `app/api/auth/[...path]/route.ts` (GET/POST/PUT/DELETE/PATCH em proxy para o Neon Auth), ecrã `/entrar` com entrar/criar conta em PT, honesto quando o serviço não está configurado (503 → “A conta não está disponível neste ambiente”).
- **Base de dados como fonte da verdade** para quem ativar a sincronização: tabela `lumio_snapshot (user_id text PK, snapshot jsonb, exported_at timestamptz, updated_at timestamptz default now())`, criada idempotentemente no primeiro acesso (`CREATE TABLE IF NOT EXISTS`). Rotas `app/api/snapshot/route.ts` (GET/PUT/DELETE) com autenticação obrigatória por sessão; snapshot validado no servidor com o mesmo `parseSnapshot` do backup.
- **Local-first preservado**: sem conta/sincronização a app funciona exatamente como antes. Com sincronização ativa, o carregamento aplica a nuvem quando `updated_at` > cursor local, e as alterações locais sobem com 1.5s de debounce; resolução de conflitos documentada em `lib/sync.ts` (“último a escrever ganha”, honesto).
- **Opt-in e escolha explícita**: “Ativar sincronização” em Definições → Conta e sincronização; se a nuvem já tiver dados, o utilizador escolhe entre aplicar a nuvem ou enviar o dispositivo. Nada é enviado sem clique explícito.
- **Reset apaga também a nuvem** quando a sincronização está ativa (DELETE best-effort, com erro acionável se falhar).
- **Definições**: nova secção “Conta e sincronização” (estado da sessão, ativar/desativar, Sincronizar agora, data da última sincronização) e o texto de “Apagar todos os dados” menciona a cópia na nuvem quando aplicável.
- **Ambiente Vercel**: `NEON_AUTH_COOKIE_SECRET` (segredo próprio da app, 48 bytes aleatórios) configurado no projeto `lumio-english` para production/preview/development. `NEON_AUTH_BASE_URL`, `NEON_PROJECT_ID`, `DATABASE_URL` e as `POSTGRES_*` já existiam no ambiente do projeto.
- **Testes**: `tests/sync.test.ts` (decisão push/pull, snapshot compatível com backup) e `tests/snapshot-route.test.ts` (503 sem config, 401 sem sessão, 503 sem DATABASE_URL, 404 sem dados, 200 com dados, 400 corpo inválido, 200 no PUT, 200 no DELETE; auth e Neon são mockados — rede real não é tocada).
- **128 testes** (25 ficheiros, antes 115/23). README atualizado (secção “Optional account and cloud sync”, rotas, 115→128).

## Verificação

- `npm run typecheck` OK; `npm run lint` OK; **`npm test` 128/128 OK** (25 ficheiros); `npm run build` OK (16 rotas; CI build sem variáveis de ambiente passa — as rotas novas devolvem 503 em vez de rebentar).
- **Não verificado nesta ronda** (limitações do sandbox): o Neon Auth do projeto (métodos de login ativos, verificação de e-mail, origens permitidas) e a ligação real a `DATABASE_URL` — não há acesso à rede Neon daqui. A validação end-to-end em produção deve ser feita no browser após o merge.
- As credenciais partilhadas pelo utilizador na conversa **não** foram copiadas para o repositório; o segredo de cookies foi gerado nesta ronda e vive só no Vercel. A password Neon exposta merece ser rodada no painel Neon.

# Auditoria de produto + engenharia (fases 1–4) — 28 nov 2026 (vigésima segunda validação)

Âmbito desta ronda (escolhido pelo utilizador): defeitos críticos, integridade/concorrência/recuperação de persistência, consistência onboarding/personalização/painel “as applicable”, fluxo de lição/exercício e continuidade de aprendizagem. Fases 5–6 (SRS/vocabulário em profundidade, speaking/tutor em profundidade, perf/UX/a11y alargados) ficaram de fora. Sem rebuild de arquitetura; alterações cirúrgicas.

## Defeitos confirmados e corrigidos

- **XP/conclusão duplicada entre separadores**: a verificação de conclusão existente era `getRecord` + `put` em transações separadas — dois separadores podiam passar ambos e atribuir XP em dobro. Novo `commitCompletion` (`lib/db.ts`): conclusão + vocabulário da lição numa única transação readwrite multi-loja; a conclusão usa `add` (falha com `ConstraintError` se já existe) e aborta tudo em vez de duplicar. Vocabulário já existente é **preservado** (não repõe familiaridade/acertos). A conclusão continua a devolver 0 XP quando já existe.
- **Importação/restauro podia APAGAR os dados locais**: em `replaceAll`, uma falha síncrona de `put` (item sem keyPath, ex.: vocabulário sem `id` vindo de um snapshot remoto ainda não validado) rejeitava a Promise mas deixava as transações de `clear()` correrem — os dados anteriores eram apagados. Corrigido: `try/catch` em volta da construção da transação aborta-a antes de limpar ou rejeita; caminho de memória passou a ser atómico também (constrói os mapas e só depois troca). Coberto por teste de regressão (dados preservados após restauro falhado).
- **Snapshot remoto (sync pull) não era validado**: a nuvem era aplicada com apenas `normalizeSnapshot` (sem validação de schema) — payload inválido podia rebentar a meio de `replaceAll` (ver defeito anterior). Agora `validateSnapshot` (extraído de `parseSnapshot` em `lib/backup.ts`) corre antes de qualquer escrita, no pull de montagem, em `applyRemoteSnapshot` e em `importSnapshot`.
- **Backup com datas inválidas aceitava lixo**: `completedAt`, `attempts.timestamp` e `vocabulary.nextReviewAt` passam a exigir datas parseáveis (`isDateString`), além das validações existentes. Backups antigos válidos continuam aceites.
- **Restauro/importação apagava a ligação à conta**: `replaceAll` limpa a loja `kv` — incluindo `SYNC_FLAG_KEY`/`SYNC_CURSOR_KEY` — pelo que cada importação de backup ou pull da nuvem desligava silenciosamente a sincronização no carregamento seguinte. `replaceAll` aceita `preserveKvKeys`; importação, pull remoto e “aplicar nuvem” preservam a ligação. `resetAll` continua a apagar tudo (incluindo a cópia na nuvem, comportamento documentado).
- **Falhas de persistência eram sucesso silencioso**: `persist` engolia o erro após o fallback em memória; chamadas críticas nunca sabiam se algo foi mesmo guardado. Agora `persist` volta a lançar após falha total (o banner global mantém-se); todos os call sites foram atualizados (exames, prática, tutor, revisão, vocabulário, definições, onboarding, AppShell) — fire-and-forget com `.catch`, fluxos críticos com estado de erro inline.
- **Lição: falha no fim = utilizador preso sem feedback**: `finish()` não tinha `catch` — rejeição não tratada, sem UI. Agora a lição mostra um ecrã de bloqueio “Não conseguimos guardar a lição” com a razão, botão “Tentar novamente” (reexecuta `finish()` de forma idempotente — tentativas e XP não duplicam) e “Voltar ao percurso”. Coberto por teste de integração (jsdom).
- **Erros da lição sem a resposta do utilizador**: `LessonMistake.userAnswer` era sempre `''`. O player guarda as respostas erradas mais recentes por exercício e persiste-as na conclusão; o resumo mostra “A tua resposta: …” a vermelho e “…resposta correta” a verde.
- **“Erros mais repetidos” no progresso mostrava o slug da lição** (ex.: `numbers-time`): agora resolve o título real via `getLesson` com fallback honesto em texto livre.
- **Dashboard/estatísticas**: mantido o que já era real (tudo derivado de completions/attempts/vocabulary; nota “Nada aqui é inventado” quando não há tentativas; EmptyStates por secção; locks de lição por `isLessonUnlocked`). Correções pontuais: guarda de divisão por 0 no percentual do percurso; fallback de prompt de erro no dashboard passou a texto legível; resumo da lição só afirma “guardados neste browser” em IndexedDB (em memória, avisa para exportar backup).
- **IDs de attempts em memória**: `nextMemoryId` agora sobe acima de ids importados — colisão auto-gerada/importado eliminada.

## O que foi verificado e está OK (sem alterações)

- Bloqueio de lições por ordem (URL direta não contorna), XP só na primeira conclusão, streak/derivações determinísticas, backup import → `parseSnapshot` antes de tocar em dados, `replaceAll` atómico em IndexedDB, `storageMode` explícito com aviso global na AppShell, copy PT-PT.

## Testes e verificação (resultados reais desta ronda)

- **`npm test`: 141/141 OK** (28 ficheiros; +13 nesta ronda: `tests/persistence-atomicity.test.ts`, `tests/persistence-failure.test.tsx`, `tests/backup-dates.test.ts`).
- **`npm run typecheck` OK**; **`npm run lint` OK** (0 erros, 0 warnings); **`npm run build` OK** (16 rotas).
- Sem browser real nesta ronda: o comportamento visual foi validado por testes de integração e pelo build; a confirmação visual fica para o deploy (merge só com pedido explícito do utilizador).

## Limitações conhecidas (não corrigidas nesta ronda, de propósito)

- Após falha de escrita em disco + latch em memória, as leituras passam a só ver dados em memória durante a sessão (os dados anteriores continuam no IndexedDB; recarregar restaura). Alterar os caminhos de leitura seria uma mudança de arquitetura fora do âmbito.
- `resetAll` limpa também as chaves de sincronização (comportamento existente, mantido); importar backup agora preserva-as.
- Refresh a meio da lição perde o progresso em memória dessa sessão (as tentativas já respondidas ficam registadas); não há draft volátil persistido por exercício — feature, não correção.
- XP/attempts em memória após falha total não sobrevivem a reload (o ecrã de erro diz-se claramente “apenas em memória”).
- Fases 5–6 (SRS/vocab em profundidade, speaking/tutor, perf/UX/a11y alargados, validação E2E do Neon Auth/sync em produção) continuam pendentes.

# Fases 5–6: vocabulário/SRS e tutor/speaking em profundidade + perf/UX/a11y alargados — 28 nov 2026 (vigésima terceira validação)

Âmbito desta ronda (escolhido pelo utilizador): Fases 5 e 6 completas do master prompt — auditoria profunda do vocabulário/repetição espaçada, do fluxo de voz e do tutor, e alargamento de performance/UX/acessibilidade. Sem rebuild; sem APIs pagas; alterações cirúrgicas com testes.

## Fase 5 — Vocabulário / SRS / voz / tutor (resultados da auditoria)

- **SRS sólido por inspeção**: `reviewVocabulary` é determinístico (again −1, hard sem subida, good +1, easy +2, teto 7), intervalos `[1,2,4,7,15,30,60,120]`, `nextReviewAt` = agora + intervalo, histórico limitado a 20 eventos, `masteryStatus` com limiares explícitos, `isOverdue`/`reviewPriority` corretos. Itens novos ficam imediatamente devidos — consistente com a copy (“entram na revisão no próprio dia”). Nenhum defeito de correção encontrado; testes de regressão existentes mantêm-se válidos.
- **Defeito introduzido pelo audit e corrigido**: `vocabularyId()` colapsaria termos em scripts não-latinos (ex.: japonês) para o mesmo id (`ja-…` → só o prefixo) — agora termos sem slug ASCII recebem um hash determinístico (`w-<hash36>`). Teste novo (`tests/vocabulary.test.ts`).
- **Voz (síntese)**: botão “0.75×” reproduzia a 0.65× — agora consistente. Personas, seleção de voz por língua, `loadVoices` com timeout, `onerror`/`onend` sempre resolvem, degradação graciosa sem vozes — tudo verificado OK. Preferências em localStorage com try/catch.
- **Reconhecimento de voz**: `SpeechInput` mostra erro acionável por tipo (`not-allowed`, `no-speech`, indisponível), não avalia pronúncia (copy honesta) e não envia automaticamente sem modo conversa ativo. Verificado OK.
- **Tutor (offline e externo)**: painéis/labels honestos — “Modo offline · sem API” vs “Modelo externo” + aviso de serviço externo; sem alegações de IA em modo offline; transcrição nunca é apresentada como avaliação fonética. Fluência = métricas locais determinísticas (palavras, variedade, muletas, frases) com disclaimer explícito no código e na UI; `difficultyHint` transparente. `/api/tutor`: validação completa (modo, cenário, personalidade, dificuldade, locale, histórico, limites de tamanho), rate-limit por processo (12/min, documentado como per-instance), timeout 30s, chaves só de ambiente, 503 honesto quando não configurado, sem serviços pagos. Verificado OK.
- **Defeito corrigido (ronda seguinte)**: na revisão de vocabulário, o cartão era reclassificado via `Promise.all([updateVocabulary, recordAttempt])` — falha parcial obrigava a “Tentar novamente” sobre estado intermédio. Agora a atualização do SRS é persistida primeiro (única operação que não pode ser aplicada duas vezes) e o registo da tentativa é independente: se falhar, o cartão avança e aparece um aviso não bloqueante (“A revisão ficou guardada, mas o registo da tentativa falhou”).

## Fase 6 — Perf / UX / acessibilidade (resultados da auditoria)

- **`MotionConfig reducedMotion="user"`** adicionado no layout — os componentes `motion` (tutor, resumo da lição, etc.) passam a respeitar `prefers-reduced-motion` como os utilitários de `effects.tsx` e a regra CSS global já faziam.
- **A11y verificado e OK**: skip-link → `#conteudo-principal` (com `tabIndex={-1}`), `lang="pt-PT"`, um `h1` por página, secções `h2`, todos os botões só-ícone com `aria-label`/`title`, botões com `aria-pressed` onde alternam, formulários com `label htmlFor`/`aria-label`, `role="log" aria-live="polite"` na conversa do tutor, `role="alert"` nos erros, contraste muted `#68675F` ≈ 5+:1 sobre fundos claros, foco visível global (`:focus-visible` 3px ink), `prefers-reduced-motion` global no CSS, safe-area no bottom nav, alvos de navegação com labels textuais.
- **Responsivo verificado**: padrões `flex flex-wrap` + `min-w-0`/`shrink-0`, grelhas 2→3→6 colunas, chips com scroll horizontal próprio — sem larguras fixas além de mínimos seguros (220–240px em containers com wrap). Sem `w-screen`, sem `overflow-x` indesejado, sem `tabIndex` positivo, sem `role="button"` em elementos não-interativos, sem `target="_blank"` sem `rel`, sem `console.log`, sem `href="#"`.
- **Copya desatualizada corrigida**: sidebar “Inglês, um passo de cada vez” → “Um passo de cada vez” (a app é multi-língua desde o pack ES; restantes referências a “Inglês” são conteúdo de packs — corretas).
- **Perf**: First Load JS partilhado 102 kB (maior rota: `/` e `/tutor`, ~280–286 kB); `next/image` com `priority` só onde apropriado; imagens locais (sem remotePatterns); fonte Inter com fallbacks de sistema (sem request externo).

## Verificação (resultados reais desta ronda)

- **`npm test`: 154/154 OK** (31 ficheiros; +5 `tests/vocabulary.test.ts`, +7 `tests/analytics.test.ts`, +1 `tests/lesson-attempt-failure.test.tsx`).
- **`npm run typecheck` OK; `npm run lint` OK (0 warnings); `npm run build` OK (16 rotas).**
- Sem browser real nesta ronda: validação visual/a11y automática (axe etc.) não executada; a confirmação visual e E2E (incl. Neon Auth/sync) fica para o deploy/browser do utilizador.

## Limitações conhecidas / fora de escopo

- Mascote com `role="img"` anunciado em contexto decorativo (ruído leve para leitores de ecrã; não é erro).
- Sem `<title>` por rota (páginas são client components; só a metadata global em `app/layout.tsx`).
- Palavras na língua-alvo não têm `lang` próprio no HTML (leitores de ecrã usam a voz pt-PT).
- Splash (1.5s/5s em cada carregamento completo, sem skip) é decisão de produto deliberada — mantida.
- Alvos de toque de alguns botões-ícone com 36px (abaixo dos 44px da HIG) — alterá-los mudaria o visual global; fica a nota.
- Sem verificação automática de contraste (verificação manual: pares principais ≥ ~5:1).
- Fases 5–6 consideradas concluídas para esta ronda; sync Neon continua por validar de verdade (password exposta por rodar).

# Correção de defeitos conhecidos (Fases 5–6 + anteriores) — 28 nov 2026 (vigésima quarta validação)

Âmbito pedido pelo utilizador: eliminar os defeitos conhecidos que tinham ficado em aberto. Sem rebuild; sem APIs pagas; cada correção com teste determinístico quando aplicável.

## Defeitos corrigidos

1. **LessonPlayer — falso “Não conseguimos guardar a lição”**: `finish()` fazia `Promise.all(pendingAttempts)`; uma única tentativa rejeitada abortava a conclusão da lição (que nem chegava a ser gravada) e o botão “Tentar novamente” re-esperava pelas mesmas promessas rejeitadas (ciclo infinito de erro). Agora cada registo de tentativa settle-se para um objeto `{ok}`; falhas individuais são contadas e mostradas como **aviso não bloqueante** no ecrã de resumo (“A lição ficou guardada, mas N respostas não puderam ser registadas neste dispositivo”); a conclusão (atómica, via `commitCompletion`) acontece sempre que possível. Teste de regressão: `tests/lesson-attempt-failure.test.tsx` (fs failure só em `attempts`; lição conclui; relatório mostra `Lição concluída`; 0 tentativas; aviso presente).
2. **Revisão de vocabulário — reclassificação sobre estado intermédio**: `grade()` fazia `Promise.all([updateVocabulary, recordAttempt])`. Agora: persistir o SRS primeiro; se falhar, nada avança e a UI mostra o erro (“Nada foi perdido”); só depois se regista a tentativa — falha aí mantém a revisão guardada, avança o cartão e mostra aviso. Elimina o risco de aplicar o SRS duas vezes por retry.
3. **Settings — sucesso incondicional na importação/reset**: `persist` degrada para modo memória em falha; `importSnapshot` resolvia e a UI anunciava “Backup importado com sucesso. Os dados anteriores foram substituídos.” mesmo quando **nada ficou guardado** (apenas memória da sessão). Agora a UI consulta `getStorageMode()` após import/reset e, em modo memória, mostra um erro honesto (role="alert") em vez de falso sucesso.
4. **Progresso — “Melhor dia” enganador**: `personalBestXp` usava apenas os últimos 7 dias; agora é o máximo por dia sobre todo o histórico (`xpByDay`). “Melhor sequência” não existia: `personalBestStreak` era sempre a sequência atual; agora é `calculateBestStreak()` (maior run de dias ativos de todos os tempos; gaps reiniciam; mesmo dia conta uma vez). Campo `personalBestStreak` mantém-se no tipo (não usado na UI nesta ronda).
5. **Progresso — “Erros mais repetidos” com origem errada**: o campo `prompt` (na verdade `attempt.lessonId`) era mostrado como “Lição:” mesmo para prática/tutor/revisão (ex.: “Lição: coffee-shop”). Agora `RepeatedMistake` guarda `lessonId` + `source`; a UI resolve o título da lição quando existe e rotula as restantes origens (“Prática livre”, “Tutor”, “Revisão de vocabulário”).
6. **AppShell — banner de erro com `role="status"`**: é um alerta; passou a `role="alert"` (consistente com o resto da UI).

## Verificação (resultados reais desta ronda)

- **`npm test`: 154/154 OK** (31 ficheiros).
- **`npm run typecheck` OK; `npm run lint` OK (0 warnings); `npm run build` OK (16 rotas; shared 102 kB).**
- Sem browser: validação visual não executada.

## Limitações que persistem

- Mensagens duplas persistir→AppShell quando `putRecord('attempts')` falha (ruidoso mas honesto; o utilizador vê aviso no AppShell e no ecrã de resumo).
- Neon Auth/sync E2E sem validação real; password exposta do Neon por rodar (responsabilidade do utilizador).
- Sem `<title>` por rota; mascote `role="img"` decorativo; alvos de toque de botões-ícone a 36px.

# Acessibilidade automatizada com axe-core — 28 nov 2026 (vigésima quinta validação)

Âmbito pedido pelo utilizador: a11y automatizado. Sem rebuild; sem APIs pagas.

## O que foi adicionado

- `axe-core` (devDependency) e `tests/a11y.test.tsx`: renderiza, com `AppProvider` + `AppShell` reais, as páginas dashboard, revisão, tutor, definições e onboarding, e o `LessonPlayer` em intro; falha a build se houver violações axe com impacto.
- Regra `color-contrast` desativada no jsdom (não consegue calcular layout/estilos computados) — contraste continua auditado manualmente e por fórmula (ver relatório anterior).

## Violações reais encontradas e corrigidas

1. **`heading-order` (moderate)** — `EmptyState` (components/ui.tsx) usava `<h3>` sem `<h2>` a precedê-lo em várias páginas (skip h1→h3). Passou a `<h2>`.
2. **`landmark-unique` (moderate)** — duas landmarks `complementary` sem nome acessível na mesma página (sidebar do AppShell + painéis laterais do tutor/revisão). Agora: sidebar com `aria-label="Barra lateral"`; `aside` de revisão com `aria-label="Resultados dos simulados"`; `aside` do tutor com `aria-label="Configuração e histórico do tutor"`.

## Verificação (resultados reais)

- `npm test`: **160/160 OK** (32 ficheiros; +6 testes de acessibilidade).
- `npm run typecheck` OK; `npm run lint` OK (0 warnings); `npm run build` OK (16 rotas; shared 102 kB).
- Nota: o axe audita semântica/ARIA/estrutura no jsdom; não substitui auditoria no browser (contraste real, foco visível, ordem de tabulação, screen reader) nem E2E do sync Neon.

# Percurso de aprendizagem animado (Fase journey — master prompt "Animated Learning Journey") — 28 nov 2026 (vigésima sexta validação)

Pedido do utilizador: transformar o percurso (/learn) num caminho vertical contínuo, animado e ligado à progressão real — unidades, partes, lições, checkpoints e recompensas derivadas. Referência fornecida: screenshots de um app com mapa vertical e nós coloridos. Implementação original; nada do currículo foi reinventado.

## O que existia antes

- `/learn` mostrava uma grelha 2-colunas de cartões (filtros por nível, estados concluída/disponível/bloqueada via `isLessonUnlocked`, barra de progresso, hero Nori). Sem unidades/secções, sem checkpoints, sem caminho visual, sem posição atual, sem recompensas.

## O que foi implementado

- **`lib/journey.ts`** (novo, puro e determinístico): COURSE → UNIT (runs contíguos do mesmo nível — a ordem do currículo NUNCA é alterada, pelo que unlock visual == unlock real) → PARTE (chunks de ≤5 lições) → LESSON/CHECKPOINT (lições de exame detetadas por categoria: Exames/Exámenes/Examens/Prüfungen/Esami/Provas, ou título com "Simulado"). O pack inglês (termina em `A2:Exames` após B1) gera uma unidade final "Provas e checkpoints" — fiel à ordem real; primeiro e segundo builds idênticos (`offsetFor` = seno determinístico do índice).
- **`components/JourneyPath.tsx`** (novo): nós circulares com 4 estados visuais + aria (completed verde, current amarelo com anel pulsante `useReducedMotion`-aware, available branco, locked creme sem interação), chips "Checkpoint" para nós de exame, cabeçalho de unidade (ícone por unidade, título, descrição, `ProgressBar` real, XP total), divisórias "Parte N · x/y", rota SVG pontilhada atrás dos nós, scroll automático + botão flutuante "Ir para a lição atual" (IntersectionObserver; `aria-current="step"` no nó atual; `role="status"` sr-only anuncia a próxima lição), caixa-da-unidade derivada no fim de cada unidade ("Caixa da unidade aberta · N XP desta unidade ganhos" quando completa; caso contrário "Faltam N lições") — determinística, sem estado novo, sem recompensas duplicadas ou inventadas.
- **`app/learn/page.tsx`**: grelha de cartões substituída pelo caminho (hero, filtros por nível, cabeçalho com "Continuar", secção "Como funciona" preservadas). Barra de progresso do percurso passou a contar só conclusões do pack visível (antes somava todos os idiomas e podia exceder 100%).
- **`tests/setup.ts`**: polyfill mínimo de `IntersectionObserver` (elementos reportados como intersectando).
- **Testes novos**: `tests/journey.test.ts` (10: ordem do currículo, unidades EN/JS, chunks ≤5, checkpoints, índices determinísticos, offsetFor, progresso, nodeState 4 estados + "persistência falhada não desbloqueia"), `tests/learn-path.test.tsx` (5: render/unidades, aria-current e bloqueados não interativos, caixa abre com A1 completo, filtro por nível, progresso real). `tests/a11y.test.tsx` passou a auditar `/learn` (7 superfícies axe, zero violações).

## Verificação (resultados reais)

- `npm test`: **176/176 OK** (34 ficheiros).
- `npm run typecheck` OK; `npm run lint` **0 warnings**; `npm run build` OK (16 rotas; `/learn` 9.62 kB / 273 kB; shared 102 kB).
- Sem browser nesta ronda: animações, scroll suave e layout em viewports estreitos não verificados visualmente.

## Decisões e limites

- Unlock inalterado (regra de índice-no-currículo, partilhada com `isLessonUnlocked`); nada na persistência mudou; progresso existente intacto.
- A caixa da unidade é uma projeção derivada — não há novos grants de XP/conquistas (sem risco de duplicação por refresh).
- EN: "Provas e checkpoints" existe como unidade final por causa da ordem real do pack; alterar a ordem do currículo reordenaria o desbloqueio — deliberadamente não tocado.
- Animações whileInView/pulse/smooth-scroll respeitam prefers-reduced-motion; jsdom não valida contraste (color-contrast desativada no axe).

---

# A vigésima sétima validação — Learning Path 2.0 no `/learn` (26 nov 2026)

Branch `arena/c6ede140-project-personal-language-lear` sobre o merge `1d2613e` (main pós-PR #20).

## O que mudou

- `components/JourneyPath.tsx`: unidades numeradas (`Unidade N`, posição global no percurso) com título, objetivo (descrição real de `lib/journey.ts`), barra de progresso, contagem `x/y`, XP da unidade e estado explícito (`Concluída` / `Em curso` / `Por começar` / `Bloqueada`); navegador compacto de unidades no topo (`aria-label="Navegar pelas unidades"`, âncoras para cada secção com `scroll-mt`); unidades **concluídas começam recolhidas** com resumo da caixa aberta e botão `Mostrar lições` / `Ocultar lições concluídas` (`aria-expanded` + `aria-controls`); partes (`Parte N`) mostram `x/y` concluídas, estado concluído (check) e **tópico derivado das categorias reais** das lições da parte; nós concluídos mostram **estrelas (0–3) calculadas de `correctCount`/`totalExercises` persistidos** (lição sem registo não mostra estrelas); chest fechado visível com contagem `Faltam N lições`; `title` tooltips contextuais (nó bloqueado, navegador, caixa); targets de toque ≥44 px (navegador, toggles, botão fixo, filtros).
- `app/learn/page.tsx`: indicador compacto **Meta de hoje** (XP do dia / `dailyGoalMinutes × 2`, mesma fórmula do painel inicial) integrado no cartão de progresso; filtros de nível com targets ≥44 px.
- `components/LessonPlayer.tsx`: **milestone de conclusão de unidade** no resumo — banner `role="status"` "Unidade concluída: {título}" com ícone de troféu; dispara apenas na conclusão que **fecha** a unidade e **sempre depois** de `completeLesson` resolver (persistência); nunca na repetição sem transição.
- `components/AppShell.tsx`: `<title>` por rota via efeito em `pathname` (páginas client não podem exportar `metadata`): Aprender, Praticar, Tutor, Vocabulário, Revisão, Simulados, Progresso, Definições, Onboarding, Entrar, Lição; raiz mantém `Lumio — Aprende todos os dias`.
- Celebração pós-persistência mantida: o resumo com Confetti só existe depois de `completeLesson` resolver; falhas de persistência mostram erro, nunca o resumo.
- Testes: `tests/learn-path.test.tsx` atualizado (unidades recolhidas por defeito, targets ≥44 px) e estendido (numeração/estado explícito/objetivo por unidade, bloqueio de A2 sem A1 e desbloqueio após A1, navegador de unidades com `href` de âncora e estado, parte com `x/y` e tópico real `Conversação · Numerais · Pessoas · Comida · Serviços`, estrelas 0–3 com dados reais e ausência de estrelas sem registo).

## Resultados reais executados

- `npm run typecheck`: OK (tsc --noEmit).
- `npm run lint`: OK, 0 avisos.
- `npm test`: **180/180 OK** (34 ficheiros); axe sem violações em 7 superfícies incluindo `/learn`.
- `npm run build`: OK (16 rotas; `/learn` 7.77 kB / 276 kB).
- Smoke check via dev server (`next dev --hostname 0.0.0.0`): `GET /learn` → HTTP 200, sem rejeição de Host/Origin; shell SSR com skip-link; conteúdo hidrata client-side (AppProvider gateia por `ready`).

## Limitações honestas

- **Sem browser neste ambiente**: animações (framer-motion `whileInView`, ping da lição atual, count-up), layout real em viewport estreito (360–430 px), colisão do nó atual com o botão fixo e overflow horizontal potencial foram verificados apenas por revisão de código — **não verificados em dispositivo/emulador**. Preview local levantado para inspeção pelo utilizador.
- Estrelas derivam do registo persistido no momento da conclusão; lições concluídas antes deste registo (sem `correctCount`) mostram 0 estrelas.
- Indicador “Meta de hoje” mede XP (não minutos), por paridade com o painel inicial.
- `<title>` por rota atualiza após hidratação (efeito client), não no SSR inicial.
- Neon sync ponta-a-ponta continua por verificar; password exposta continua por rodar (responsabilidade do utilizador).

---

# A vigésima oitava validação — Definições sem opções técnicas (26 nov 2026)

Branch `arena/c6ede140-project-personal-language-lear` (PR #21), a pedido do utilizador com imagem de referência.

## O que foi removido de `/settings`

- Secção **Backup e restauro**: botões `Exportar dados` e `Importar backup` (+ input de ficheiro, `fileRef`).
- Secção **Repor progresso**: campo de confirmação `REDEFINIR` e botão `Apagar todos os dados`.
- Secção **Vozes de leitura**: personas com pré-escuta, seletor de voz por língua (`voice-select`) e o efeito `voiceschanged`.
- Código morto resultante: `exportData`, `importFile`, `reset`, estados `confirmation`, `voices`, `currentPersona`, `preferredUri`, `samplePhrase`, e imports correspondentes (`Download`, `Upload`, `Trash2`, `Volume2`, `useRef`, `useEffect`, `createSnapshot`, `parseSnapshot`, `getStorageMode`, `lessonsFor`, `VOICE_PERSONAS`, `listVoicesFor`, `preferredVoiceURI`, `setPreferredVoice`, `setVoicePersona`, `speak`, `voicePersona`, `VoiceDescriptor`, `VoicePersonaId`, `allCompletions`, `allAttempts`, `allVocabulary`, `allSessions`, `importSnapshot`, `resetAll`).

## O que ficou

- **Plano de aprendizagem**: língua-alvo, nível, objetivo principal, português de apoio, meta diária.
- **Privacidade**: cartão equilibrado em altura (`flex-1`) a explicar que os dados ficam no browser (e Neon só com sincronização opcional).
- **Conta e sincronização**: entrar/criar conta, ativar/desativar sincronização, sincronizar agora, estado e data da última sincronização — inalterados.

## Notas honestas e âmbito

- Persistência, IndexedDB, gestão de estado e recuperação de erros mantidos: `lib/db`, `lib/backup`, `lib/sync`, `AppContext` intactos; a API de contexto `importSnapshot`/`resetAll` já não é referenciada por nenhuma UI (mantida por integridade da camada de persistência/sync, conforme instruído).
- `/api/snapshot` (DELETE) permanece no servidor — endpoint destrutivo sem UI exposta; comentário atualizado.
- A voz de leitura continua a funcionar com seleção automática (`lib/speech` escolhe a melhor voz disponível + persona Automática); apenas deixou de ser configurável.
- Textos que apontavam para a UI removida foram corrigidos (LessonPlayer, onboarding, AppContext, /entrar, README).
- Sem browser neste ambiente: confirmação visual/mobile por revisão de código e axe (7 superfícies incluindo `/settings`, 0 violações); smoke check no dev server: `GET /settings` → HTTP 200.
- Testes executados: typecheck OK, lint 0 avisos, **180/180 (34 ficheiros)**, build OK (`/settings` 3,63 kB / 187 kB, antes 7,5 kB / 223 kB).

---

# A vigésima nona validação — Learning Path 3.0 (megaprompt de evolução) (26 nov 2026)

Branch `arena/ff29c3dd-project-personal-language-lear` sobre `a83c1ba` (main pós-PR #21). Auditoria antes de codar: percurso já tinha unidades/partes/nós com estados, estrelas nos nós, unidades concluídas recolhidas, navegador de unidades, meta diária e exclusões de `/settings`; o que faltava foi implementado a seguir.

## Implementado

- **Hierarquia visível**: “Mapa do curso” no topo do percurso (âncoras por etapa, estado por ícone e `Etapa N` no nome acessível) → **Unidade** (banner com número, objetivo, progresso, contagem, XP ganho real “x de y XP ganhos”, estado explícito e chip **Desafio final superado** quando os checkpoints da unidade estão todos concluídos) → **Secção** (`Parte N` com `x/y`, tópico real e estado concluído) → **Lição** (nós com estados) → exercícios.
- **Bolha de chamada do nó atual**: cartão branco com “Lição atual”, título, objetivo, minutos/XP e CTA **Começar** (substitui o texto solto; respeita reduced-motion).
- **Unidades expansíveis**: todas as unidades recolhem/desdobram com transição curta fade+slide (18ms, respeita reduced-motion); concluídas começam recolhidas; `aria-expanded`/`aria-controls` em todos os toggles. Se a unidade com a lição atual for recolhida, o botão fixo “Ir para a lição atual” rola para a secção da unidade (âncora) em vez de desaparecer.
- **Lumi (guia)**: cartão com mascote e mensagem contextual e honesta (primeira lição / progresso a meio / percurso completo com atalho para Revisão), CTA “Ir para a lição” (ou “Ir para revisão” no fim); nunca reporta sucesso/falha inventados.
- **Próxima conquista**: faixa com o primeiro objetivo verificável ainda por cumprir (`deriveAchievements`, dados reais: lições, streak, palavras, revisões, conversas, XP) e atalho para `/progress`; não renderiza quando tudo está conquistado.
- **Estrelas no resumo da lição**: 0–3 conforme desempenho real (`starsFor` partilhado `lib/journey.ts`), pop-in escalonado, **apenas depois** de `completeLesson` resolver; XP CountUp mantido; sem XP duplicado (inalterado).
- **Recuperação de contexto**: posição de scroll do `/learn` guardada em `sessionStorage` ao sair e restaurada ao voltar (falha silenciosamente se o storage estiver indisponível).
- **Caixa da unidade**: mostra XP realmente acumulado na unidade, não o total possível.
- **Exclusões das Definições** revalidadas por teste automatizado (`tests/settings-clean.test.tsx`): sem Backup/restauro, Repor progresso, vozes; mantém plano, privacidade e conta/sincronização.

## Testes executados (reais)

- `npm run typecheck` OK · `npm run lint` OK (0 avisos) · **`npm test`: 185/185 (35 ficheiros)** (novos: `starsFor`, bolha do nó atual, recolher/desdobrar qualquer unidade, XP ganho no cabeçalho, mapa do curso, estrelas no resumo 2/3 e 3/3, exclusões nas Definições) · axe sem violações nas 7 superfícies incl. `/learn` e `/settings` · `npm run build` OK (`/learn` 8.71 kB / 278 kB).

## Limitações honestas

- **Sem browser neste ambiente**: transições reais, layout estreito (360–430 px), contraste e ergonomia de toque verificados por revisão de código + axe; não verificados em dispositivo/emulador.
- **Etapa = unidade** neste currículo (não existem etapas acima do nível); o “Mapa do curso” nomeia cada unidade como uma etapa da viagem em vez de inventar uma camada curricular falsa. Mensagem do Lumi e estrelas respeitam reduced-motion e nunca fabricam estado.
- XP ganho nas estrelas é proporcional a desempenho; não existe “combo” nem bónuses além das regras XP existentes (por desenho, para não inventar economia).
- A posição de scroll só é restaurada quando o aluno sai via navegação client-side (unmount); refresh completo repõe a página no topo (browser-dependent).

---

# A trigésima validação — Smart Learning Engine (26 nov 2026)

Branch `arena/dc925e4a-project-personal-language-lear` sobre `b1dcc26` (main pós-PR #22). O objetivo foi evoluir `/review` e `/learn` de lições sequenciais para um sistema de aprendizagem adaptativa — sem duplicar o SRS existente (`lib/srs.ts`), sem inventar estatísticas e sem reescrever o histórico.

## Implementado

- **Motor de domínio (Fase 1)**: `wordStatus` em `lib/srs.ts` — 5 estados (`Nova`, `Em aprendizagem`, `A consolidar`, `Dominada`, `A rever`) derivados apenas de evidência guardada (acertos/erros, familiaridade, histórico, datas). Dados insuficientes ⇒ estado conservador (`Nova`/`Em aprendizagem`); domínio nunca é presumido a partir de uma resposta. O `masteryStatus` legado (3 estados) foi **mantido intacto** por compatibilidade histórica e de testes.
- **Revisão espaçada (Fase 2)**: `buildReviewSession` — fila determinística e deduplicada (dedupe por id), elegibilidade por evidência (atraso, erros > 0, novas, familiaridade < 5), ordenação por `reviewPriority` (atraso×2 + erros×3 + familiaridade 0×4, desempate por id), sem lista vazia quando existem palavras (degrada para as menos familiares), `eligibleReviewCount` para a contagem. Zero APIs pagas; algoritmo local e transparente.
- **Nova experiência /review (Fase 3)**: ecrã inicial com cartão grande (nº de palavras à tua espera, atrasadas, a consolidar, dominadas), tamanho de sessão configurável (5/10/15) e foco (Prioritárias/Atrasadas/Novas, com contadores desativados quando zero); perguntas de reconhecimento, escrita, tradução inversa e audição (esta só quando a língua tem fala); feedback imediato com explicação curta; **ronda de consolidação** no fim para as palavras erradas (sem XP, **sem** novo grade SRS); resumo final com acertos/XP/precisão e lista “Palavras para consolidar” com estado de cada uma; atalho “Voltar às lições”.
- **Recomendação da próxima atividade (Fase 4)**: `getLearningPlan` em `lib/recommendations.ts` — a lição seguinte permitida pelo currículo é **sempre** visível (`plan.lesson`) e a revisão surge como **alternativa** (`plan.review`); `primary` aplica a prioridade pedagógica (≥5 atrasadas → revisão; erro repetido → consolidar; categoria fraca <60% em ≥3 respostas → lição da categoria; dificuldade por tipo de exercício → `/review`; meta diária ≤5 min com revisão pendente → sessão curta). `getNextStep` mantido por compatibilidade (dashboard) — agora delega no plano. No `/learn`: nova faixa “O que fazer a seguir” (`components/SmartLearningStrip.tsx`) com **Continuar aprendizagem** (sempre presente) / **Rever palavras** / **Consolidar uma dificuldade**, mobile-first, sem botões decorativos.
- **Análise de erros (Fase 5)**: `deriveErrorProfile` em `lib/analytics.ts` — buckets determinísticos a partir de `attempt.exerciseType` (Vocabulário/Tradução/Ordem das palavras/Compreensão auditiva/Leitura), mínimo de 3 respostas por bucket; sem suporte de dados ⇒ bucket ausente (nada é inferido). Painel “Onde estás a tropeçar” no `/progress` com precisão por bucket e recomendação concreta só para os mais fracos (<60%).
- **Integridade dos dados (Fase 7)**: a resposta correta **só** atualiza o estado pedagógico depois de `updateVocabulary` resolver (falha ⇒ erro visível role="alert", nada registado, carta mantida); `recordAttempt` falhar só gera aviso não bloqueante; XP só na primeira resposta certa da sessão (1 XP, como antes); a ronda de erros nunca reclassifica o SRS nem concede XP; sem segunda camada de armazenamento — tudo passa por `AppContext` + IndexedDB como antes.
- **Polimento (Fase 6)**: feedback verde/vermelho com explicação, progresso da sessão, celebração apenas com objetivo atingido (confete só com precisão ≥80% e ≥1 resposta), `prefers-reduced-motion` respeitado (cards, mascote, confete), foco por teclado (autofocus, Enter submete, labels sr-only, aria-pressed/labels), mobile-first.
- **Caderno (/vocabulary)**: filtros e etiquetas passaram a usar os 5 estados de `wordStatus` (sem alterar dados guardados).

## Testes executados (reais)

- `npm run typecheck` OK · `npm run lint` OK (0 avisos) · **`npm test`: 214/214 (37 ficheiros)** — novos: `tests/smart-learning.test.ts` (26: classificação de palavras, seleção/dedupe/prioridade da sessão, respostas escritas com acentos/variantes, variedade de cartas e fallback, perfil de erros com limiar mínimo, plano de aprendizagem com a lição sempre visível), `tests/review-flow.test.tsx` (3: persistência antes de avançar + 1 tentativa + XP, falha ao guardar sem registar nada, ronda de consolidação sem regrade SRS), além dos 185 anteriores intactos. · axe 0 violações (nenhuma superfície de axe removida) · `npm run build` OK (`/review` 8.09 kB / 253 kB; `/learn` 10.9 kB).

## Limitações honestas

- **Sem browser neste ambiente**: layout, ergonomia de toque, contraste real e transições verificados por revisão de código + axe — **não** verificados em dispositivo/emulador.
- O tipo `listening` depende de `speechSynthesis`/voz do sistema do browser; indisponível ⇒ a carta cai para escrita livre (fallback explícito, nunca decorativo).
- A classificação de erros usa apenas `exerciseType`; sub-categorias sem suporte de dados (ex.: “listening vs. vocabulário auditivo”) ficam de fora por desenho.
- `/progress` e o cartão “O teu próximo passo” do dashboard partilham a mesma lógica; o dashboard não foi redesenhado nesta ronda (fora do âmbito pedido).
- Sem alterações a dados guardados: itens antigos sem `history` continuam válidos (estado conservador).

---

# A trigésima primeira validação — Configuração primeiro (gate de onboarding) (29 nov 2026)

Branch `arena/7759d58b-project-personal-language-lear` sobre `904767b` (main pós-PR #23). Pedido do utilizador (screenshot mobile de `/review` com o aviso "Ainda não configuraste o teu perfil"): a configuração — a escolha de o que quer estudar, o porquê e o nível — tem de vir primeiro.

## Implementado

- **Gate obrigatório no `AppShell`**: sem `profile.onboarded`, nenhuma página interior renderiza — o aluno é encaminhado (`router.replace`) para `/onboarding`. Só `/onboarding` (destino) e `/entrar` (recuperar a conta e restaurar o perfil sincronizado) ficam acessíveis.
- O aviso dispensável no topo foi substituído por um estado de ecrã inteiro acessível (`role="status"`) com CTA "Configurar agora" (funciona mesmo sem navegação SPA).
- A ordem do wizard do onboarding já corresponde ao pedido (idioma — o que quer estudar → objetivo — o porquê → nível), pelo que não foi alterada; o passo de boas-vindas mantém-se como entrada do próprio setup.
- Testes axe continuam a auditar as páginas reais: perfil onboarded semeado antes de cada auditoria (`replaceAll`) e **guarda contra auditorias vazias** (`textContent` mínimo > 40 caracteres) em `expectNoViolations`.
- Novo teste `tests/onboarding-gate.test.tsx` (4): redirect com conteúdo protegido escondido + CTA funcional; `/onboarding` e `/entrar` acessíveis; com perfil concluído tudo renderiza.

## Testes executados (reais)

- typecheck OK · lint 0 avisos · **`npm test`: 218/218 (38 ficheiros)** · `next build` OK (14/14 páginas) · axe 7 superfícies sem violações (com a nova guarda de conteúdo).

## Limitações honestas

- Sem browser: o comportamento de redirect verificado em jsdom (router mock) + revisão de código; não em dispositivo real.
- `/entrar` permanece acessível por desenho (a sincronização pode restaurar um perfil já configurado).
- Após concluir o onboarding, o gate abre automaticamente (o estado `onboarded` persiste no perfil local).

---

# A trigésima segunda validação — Auditoria + P0 do gate de onboarding (29 nov 2026)

Rama `arena/7759d58b-project-personal-language-lear` (PR #24). Auditoria real da PR #24 antes de codar.

## Achados da auditoria

- **Defeito P0 confirmado**: com o gate introduzido na PR #24, uma falha de leitura do IndexedDB (bloqueado, cheio, privado) ou o modo memória do `lib/db` era indistinguível de "onboarding por concluir" — um utilizador **existente** com dados válidos caía no `/onboarding` a cada recarregamento. Viola os requisitos do megaprompt: “O onboarding deve ser obrigatório apenas quando a aplicação consegue confirmar que é necessário” e “Não considerar uma falha de leitura como prova de que o onboarding está incompleto”.
- **Confirmado correto** (sem alterações): `completeLesson` com guarda dupla (ref + `getRecord`) e `commitCompletion` atómico; botão final do onboarding com `submittedRef`, `updateProfile` aguardado antes de navegar e rascunho mantido no modo memória; `/api/snapshot` DELETE com `requireUserId`; testes de clique duplo (`lesson-flow`), pausa de persistência (`persistence-failure`, `lesson-attempt-failure`) e retoma do rascunho (`onboarding-flow`).
- PR #24 mergeable; CI principal verde (typecheck·lint·testes·build); Kilo fail = não bloqueante (política).

## Corrigido nesta ronda

- `AppContext`: novo estado verificável — `storageIssue` (true só quando o carregamento inicial **não** conseguiu verificar os dados: erro de leitura OU modo memória de arranque) e `memoryFallback` (true quando o aluno escolhe continuar sem armazenamento). `storageIssue` nunca é usado como prova de onboarding em falta.
- `AppShell`: ecrã de recuperação dedicado (role="alert") — “Não conseguimos abrir o armazenamento local”, instruções claras, **Tentar novamente** (reload) e **Continuar mesmo assim (o progresso perde-se ao fechar)** via `continueInMemory()`. O gate só encaminha para `/onboarding` quando os dados foram lidos e o perfil está mesmo por concluir.
- `tests/storage-issue.test.tsx` (2): falha de leitura → ecrã de recuperação, **sem** redirect para /onboarding; “Continuar mesmo assim” → sessão em memória + gate correto encaminha para o setup.

## Testes executados (reais)

- typecheck OK · lint 0 avisos · **`npm test`: 220/220 (39 ficheiros)** · build OK (14/14 páginas) · axe sem violações (a11y mantém perfil onboarded semeado + guarda de conteúdo).

## Limitações honestas

- Sem browser: recuperação e redirect verificados em jsdom + revisão de código; não em dispositivo real.
- O modo memória de arranque (`getStorageMode`) nunca teve leitura real — o ecrã de recuperação é a confirmação pretendida; "Continuar mesmo assim" é explícito.

---

# A trigésima terceira validação — Learning Journey 3.1 (29 nov 2026)

Rama `arena/b535ee6f-project-personal-language-lear` (base `bfa64e6`, main atual). Evolução direta do percurso existente — sem componente paralelo.

## Defeitos confirmados e corrigidos

- **Rota decorativa desligada dos nós**: SVG fixo (onda seno com `viewBox` 1000 esticado e `preserveAspectRatio="none"`) que nunca acompanhou a altura/largura reais dos nós → substituído por **rota medida**: `getBoundingClientRect()` dos círculos dos nós relativos à `<ol>` unidade, curva Catmull-Rom→Bézier (`buildSmoothPath`, pura e testada), parte percorrida (nós com conclusão persistida → primeiro nó aberto) traçada a gradiente sol→verde, restante pontilhada. Recalcula em `resize` e via `ResizeObserver`; jsdom/SSR (geometria zero) não desenha nada.
- **Lição atual escondida em unidade recolhida**: a unidade que contém `currentId` já não pode ser recolhida (botão desativado com explicação) e permanece expandida — a lição atual nunca fica invisível.
- **IntersectionObserver do CTA flutuante com deps desatualizadas** (não re-observava após recolher/expandir) → `collapsed` adicionado às deps.
- **Lição atual escondida por filtro**: novo CTA "Mostrar a lição atual" que limpa o filtro e faz scroll para o nó (antes o botão simplesmente desaparecia).
- **Estado colapsado errado ao completar uma unidade durante a sessão**: `isCollapsedNow` força a unidade com a lição atual expandida; as concluídas começam recolhidas no arranque.
- **`aria-expanded` sem valor** no botão de recolher → explícito `true`/`false`.
- **Sem estados vazios**: filtro sem unidades e percurso sem lições têm cartão honesto; percurso 100% concluído mostra banner de celebração ligado a /review.
- **`A seguir` ambíguo**: marca a próxima secção incompleta DEPOIS da secção atual, só em unidades com atividade real. Secção com a lição atual mostra "Estás aqui".
- **Caixas**: caixa aberta da unidade entra com pop (spring) e mantém XP acumulado das conclusões reais; caixa fechada mantém anúncio textual do requisito ("Faltam N lições").
- **Estrelas**: pop incremental ao serem ganhas (display apenas — nada é atribuído por animação).
- **Navegador do curso**: scroll horizontal em mobile (snap), `aria-current="location"` na etapa com a lição atual.

## Ficheiros

- `lib/journey.ts` — `buildSmoothPath`, `walkedRouteEnd`, `RoutePoint` (puras, determinísticas).
- `components/JourneyPath.tsx` — rota medida + correções acima.
- `app/learn/page.tsx` — `onRevealCurrent` limpa o filtro.
- `tests/journey.test.ts` (+8) — curvas e parte percorrida.
- `tests/learn-path.test.tsx` — teste de recolher reajustado (B1; requisito novo: unidade atual não recolhe).
- `tests/journey-upgrade.test.tsx` (novo, 9) — vazios, completo, "Estás aqui"/"A seguir", descoberta com filtro, aria-current, requisitos da caixa, XP da caixa.

## Testes executados (reais)

- typecheck OK · lint 0 avisos · **`npm test`: 238/238 (40 ficheiros)** · build OK (14/14) · prod server HTTP 200 (sem crashes; /learn é client-side).

## Limitações honestas

- **Sem browser neste ambiente** (jsdom apenas): a rota medida é verificada por funções puras + lógica de medição, não por screenshots; animações (pop das estrelas/caixa) não foram vistas a correr — apenas não quebram os testes e respeitam reduced-motion.
- Unidade concluída **durante** a sessão permanece expandida (decisão deliberada: o aluno vê a celebração); recolhe-se no próximo arranque.

---

# A trigésima quarta validação — Percurso reativo 3.2 (29 nov 2026)

Rama `arena/1f7135b8-project-personal-language-lear` (base `855ac1b`, main atual).

## O que muda — o percurso responde a ações reais

- **Revelação do troço recém-conquistado**: enquanto o aluno estava na lição, a rota percorrida só crescia uma path estática; agora, quando os registos persistidos fazem o troço crescer, apenas o último segmento é desenhado (stroke-drawing via `pathLength`, 0.7s). A primeira medição é baseline silenciosa — refresh/resize/filtro **nunca** repetem a animação. Se a conclusão falha, nada cresce na rota (a falha já bloqueia o fluxo antes do percurso).
- **Celebração única e ligada à persistência**: `LessonPlayer` grava `lumio.justCompleted`/`lumio.justCompletedUnit` em sessionStorage **só depois** de `completeLesson` devolver xp > 0 (nunca em repetição nem falha). `/learn` lê e apaga a marca uma única vez e passa-a ao percurso: pop do nó recém-concluído (anel success), estrelas com pop apenas nesse nó, check da secção a ganhar vida, peito da unidade com pop + XP acumulado real + CTA "Seguir para a próxima unidade" (ou "Ir para revisão" na última). Ao revisitar, tudo fica estático — **sem celebrações repetidas**.
- **Caminho estável e legível**: secções expostas com `data-section-state` (done/active/next/upcoming) para testes e debug; nós de checkpoint disponíveis ganharam identidade própria (fundo sun-soft + texto sun-ink); acento lateral por unidade nos cartões (sun/sky/lilac) coerente com o banner.
- **Reduzir o risco de regressão**: 7 testes novos em 2 ficheiros (`journey-motion.test.tsx`, `journey-motion-reduced.test.tsx`) — geometria sintética em jsdom torna a rota medida testável: baseline sem animação, reveal só no crescimento, sem re-render duplo, reduced-motion estático, caixa da unidade (fechada→aberta com XP real e CTA só na celebração), estado done da secção.

## Testes executados (reais)

- typecheck OK · lint 0 avisos · **`npm test`: 245/245 (42 ficheiros)** · build OK (14/14).

## Limitações honestas

- **Sem browser**: a animação foi verificada por atributos `data-kind="reveal"` / `[data-celebrate-ring]` + funções puras, não por vídeo/screenshot em dispositivo real; a suavidade percebida deve ser confirmada manualmente no telemóvel/tablet após deploy.
- A passagem de testemunho lição→percurso usa sessionStorage: se o aluno forçar um refresh **a meio** do ecrã de resumo, a marca é lida uma única vez na página de learn (sem festa dupla) mas o pop pode ocorrer numa visita posterior — comportamento aceitável e determinístico.
- `prefers-reduced-motion` coberto por teste de módulo isolado (o framer-motion cacheia a preferência na primeira leitura do módulo).

---

# A trigésima quinta validação — Lumio English: lição interrompida e integridade da experiência (29 nov 2026)

Rama `arena/ce069e18-project-personal-language-lear` (base `d1a5414`, main atual). Primeira fatia da grande revisão da experiência de aprendizagem (MEGAPROMPT 3). Persistência e integridade antes de qualquer animação nova.

## Problemas da auditoria (confirmados no código, por prioridade)

1. **Lição interrompida não era recuperável** (FASE 5): `LessonPlayer` não guardava qualquer estado entre refresh/fecho — todo o progresso da sessão perdia-se em silêncio.
2. **Repetição após erro deixaria registo incoerente** (defeito potencial de dados): o erro ficava em `wrongAnswers` mesmo que o aluno acertasse no segundo tentativo — ao restaurar, a invariante erro⇔errado quebraria.
3. **Abalo de erro ignorava reduced-motion** (FASE 7): `cardControls.start` disparava sempre.
4. **Celebração no resumo mesmo em repetição (xp = 0)** (FASE 3/Regra de honestidade): confetti + saltito da mascote mesmo quando a lição já estava concluída e nenhum XP foi atribuído.
5. **Sessão não preservada em restauro/sync** (FASE 5/6): `replaceAll` limpava todo o `kv` exceto sync — um "Repor progresso" intencional apaga tudo (correto), mas um **backup/restore ou sync de nuvem** apagaria em silêncio lições a meio.
6. **Reduzido risco, não corrigido nesta fatia** (documentado em Limitações): repetição de erros ao nível do *exercício* não tem modo de re-prática dedicado; a revisão personalizada existente opera ao nível do vocabulário (SRS determinístico, testado).
7. Experiência de resposta, painel de progresso, resumo com XP/precisão/estrelas reais, `/review` com SRS — **já existiam e foram preservados** (não foram reconstruídos).

## O que foi implementado (verificação incremental)

- **`lib/lesson-session.ts` (novo)**: sessão mínima por lição em `kv` (`lesson-session:<id>`) — índice do próximo exercício, resultados confirmados (exercício→certo/errado), erros confirmados, `savedAt` (TTL 24h). `parseLessonSession` valida tudo contra a lição atual (ids, booleans, índice == nº de respostas — invariante de respostas em ordem, erros só de respostas erradas, sem duplicados, data plausível). **Qualquer inconsistência → registo descartado e apagado; nunca bloqueia a lição.** `saveLessonSession` é best-effort (falha não bloqueia a aula).
- **`LessonPlayer.tsx`**: após **cada resposta confirmada**, guarda a sessão (best-effort). No arranque, carrega uma candidata e mostra cartão honesto "Tens uma sessão por terminar — Continuar sessão / Recomeçar do zero" (nunca aplicada sem o aluno escolher). Restaura corações (3 − erros) e os erros confirmados; o índice retoma na posição certa. **Respostas já confirmadas não são re-registadas** (`pendingAttempts` começa vazio) — sem tentativas duplicadas. Concluir a partir de uma sessão completa chama o mesmo `finish()` (XP/conclusão sempre via `completeLesson` com o guard único existente). Ao persistir com sucesso, a sessão é apagada (`clearLessonSession`); na falha de escrita, mantém-se para o aluno recuperar (o resumo de erro mostra a mensagem e o retry de sempre funciona — sem XP duplo, porque `completeLesson` recusa a segunda conclusão). Acertar no segundo tentativo apaga o erro dessa questão (coerência).
- **Restauro/sync preservam sessões**: `replaceAll` aceita `preserveKvPrefixes`; import e os dois `applyRemoteSnapshot`/sync passam `preserveKvPrefixes: ['lesson-session:']`. "Repor progresso" continua a apagar tudo (intencional).
- **Resumo honesto**: confetti e saltito da mascote só quando `xp > 0` (celebração real, não teatral); mascote `happy` em repetição.
- **Acessibilidade**: o `<h1>` do exercício recebe foco (`tabIndex={-1}`, `outline-none`) a cada exercício; o contador "Exercício X de Y" é `aria-live="polite"`; abalo de erro respeita `prefers-reduced-motion`.
- **4 testes novos** (`tests/lesson-session.test.tsx`): continuar sessão com posição/corações reais + XP só no fim; recomeçar do zero limpa o registo; sessão corrompida é descartada e apagada; errar→retentar→acertar mantém sessão válida e corações intactos.

## Testes executados (reais)

- typecheck OK · lint 0 avisos · **`npm test`: 249/249 (43 ficheiros)** (245 anteriores + 4 novos) · build OK (14/14).

## Limitações honestas

- **Sem browser/screenshots** (jsdom apenas): o fluxo de recuperação foi verificado por testes de componente (montar → responder → desmontar → remontar → continuar), não por fecho real de separador num dispositivo.
- **Re-prática de exercícios errados**: as tentativas erradas ficam persistidas, mas não existe modo dedicado de
  re-praticar o exercício específico — a revisão personalizada disponível é a de **vocabulário** (`/review`, SRS determinístico estilo SM-2 com histórico de eventos por item, `nextReviewAt`, ordenação por prioridade de atraso/erro/familiaridade 0 — revisão simples e testável, **sem alegar adaptatividade que não existe**).
- Sessões de lição **não entram no backup/export** (por design: são transitórias, TTL 24h, recriáveis) — mas também não são apagadas por ele: continuam válidas no dispositivo.
- Áudio continua dependente do `speechSynthesis` local (sem downloads, sem APIs pagas); sem suporte, a transcrição e as opções textuais continuam a funcionar.
- Se o aluno fechar **no ecrã de resumo** antes de concluir, a próxima visita oferece continuar diretamente no passo de conclusão (sem repetir respostas nem XP).

---

# A trigésima sexta validação — "Praticar os meus erros" (29 nov 2026)

Rama `arena/779eccd1-project-personal-language-lear` (base `7651f7e`, main atual). Fatia 2 do MEGAPROMPT 3. Fecha a lacuna de re-prática ao nível do **exercício** (a revisão de vocabulário via SRS já existia).

## O que foi construído

- **`lib/mistakes.ts` (novo, puro e testável)**: um exercício está PENDENTE quando a tentativa mais recente sobre ele (lição + exercício, filtrada pelo idioma do perfil) foi incorreta. Ordenação determinística: erros mais recentes primeiro; desempate pelo id da tentativa (mais recente); em timestamps iguais, a ordem curricular da lição (conteúdo real primeiro, nunca inventado). `practiceSession` limita a sessão a `MAX_SESSION = 10` (os mais recentes); exercícios cujo conteúdo já não existe são descartados. **Sem alegações de adaptatividade** — é revisão simples e determinística.
- **`app/mistakes/page.tsx` (novo)**: três fases — setup (fila com contagem, pré-visualização até 10, CTA "Começar sessão"), sessão (progresso real, os MESMOS feedbacks dos exercícios da lição: explicação, resposta correta, aria-live, reduzido-motion, foco no campo) e resumo (resolvidos/total, % acerto, lista honesta do que continua pendente). Cada resposta gera `recordAttempt({ source: 'practice', xpAwarded: 0 })` — **zero XP, zero conclusões, zero duplicados**; acertar tira o exercício da fila na sessão seguinte (consequência natural do registo persistente, sem estado paralelo). Falha de gravação → aviso e o exercício pode reaparecer (sem perda silenciosa).
- **Pontos de entrada**: cartão em `/review` ("N exercícios esperam por uma segunda tentativa" → `/mistakes`) e link "Praticar os erros" na secção de erros do resumo de lição. A navegação principal ficou intocada (evita sobrecarga).
- Interações cobertas: múltipla escolha/audição/leitura/diálogo (botões), tradução/escrita/completar (campo), ordem das palavras (toque), associação (duas colunas) — grading sempre via `isExerciseCorrect` (fonte única da verdade).

## Testes executados (reais)

- typecheck OK · lint 0 avisos · **`npm test`: 258/258 (45 ficheiros)** — +7 unitários (`mistakes.test.ts`) +2 de fluxo (`mistakes-flow.test.tsx`: estado vazio; sessão completa com acertos/erros reais, XP/conclusões intactos, fila persistida corretamente e refresh simulado) · build OK (**15/15** páginas; `/mistakes` estática).
- Ordem de fila não assumida nos testes (timestamps iguais em máquinas rápidas empatavam e trocavam a ordem) — o fluxo testa a semântica, não a ordem; o desempate curricular é intencional.

## Limitações honestas

- **Sem browser/screenshots** — verificado por testes de componente (jsdom) e build; validação visual em dispositivo continua necessária.
- Sessão de prática não atribui XP por desenho (é revisão); também não atualiza o SRS de vocabulário (opera ao nível do exercício, não da palavra).
- Os padrões de interação foram adaptados (não extraídos) de `LessonPlayer` — um componente partilhado `ExerciseAnswer` evitaria duplicação, mas tocar o ficheiro crítico sem benefício direto foi evitado; ficou documentado como dívida técnica.
- `/practice` (cenários de roleplay) e `/mistakes` (re-prática de exercícios) são complementares, não duplicados.

---

# A trigésima sétima validação — Polimento de exercícios e estados (FASE 2/7) (29 nov 2026)

Rama `arena/209b446e-project-personal-language-lear` (base `d607e2e`, main atual). Fatia 3 do MEGAPROMPT 3. Mudanças pequenas, verificáveis e sem reconstrução.

## Melhorias

- **Alvos de toque ≥44px**: `.btn-primary` e `.btn-ghost` com `min-h-[44px]` (btn-ghost era ~36–40px); botões X de saída da lição/prática passaram de `h-9 w-9` para `h-11 w-11`; chips de ordem das palavras `py-2/py-2.5` → `py-3`.
- **Opções com letra (A, B, C…)**: distintivo decorativo (`aria-hidden`, fica fora do nome acessível — o nome do botão continua a ser a opção), melhor hierarquia e "varredura" visual nas escolhas (lição e `/mistakes`, sempre a primeira coluna).
- **Reduced-motion coerente**: animações framer restantes (cartão do exercício, painel de feedback, corações, barras de competência no resumo) passam a respeitar `useReducedMotion()` (o `Confetti` já regressava `null` sozinho).
- **Estado de gravação visível**: no passo final, "Ver resultado" mostra **"A guardar…"** e desativa-se enquanto a conclusão persiste — o guard de reentrada (`finishing`) já existia; agora é percetível. O ecrã de falha ("Não conseguimos guardar a lição") permanece com "Tentar novamente".
- **axe-core em `/mistakes`**: 2 auditorias novas (fila vazia e fila com 1 erro pendente). A suíte a11y passou de 7 para 9 testes.

## Não mudou (deliberado)

- Design system (`:focus-visible` 3px ink, reduced-motion global, skip-link, `prefers-reduced-motion`) já era sólido — auditado, sem alterações.
- Sem confetti em repetições (xp = 0) mantém-se; sem animações com delays artificiais; sem alterações de conteúdo ou XP.

## Testes executados (reais)

- typecheck OK · lint 0 avisos · **`npm test`: 260/260 (45 ficheiros)** (258 + 2 a11y) · build OK (15/15).

## Limitações honestas

- **Sem browser/screenshots** — foco visível, distintivos e estados foram verificados por testes e build, não por dispositivo real; confirmar 44px reais e contraste em ecrã físico continua recomendado.
- O distintivo de letra é visual — quem usa leitor de ecrã navega pelas opções normalmente (por desenho, não há letras duplicadas no nome acessível).

---

# A trigésima oitava validação — Auditoria de conteúdo: cobertura e integridade por lição (29 nov 2026)

Rama `arena/5e578d21-project-personal-language-lear` (base `e22ed68`, main atual). Fatia 4 do MEGAPROMPT 3. Sem inventar conteúdo pedagógico; um único defeito real corrigido.

## Resultado do pente fino (44 lições, 8 packs)

| Pack | Lições | Exercícios | MC | LIS | DIA | REA | TRA | SEN | FIL | ORD | MAT |
|---|---|---|---|---|---|---|---|---|---|---|---|
| en | 17 | 104 | 17 | 8 | 8 | 12 | 17 | 10 | 12 | 10 | 10 |
| es | 5 | 32 | 5 | 3 | 2 | 4 | 5 | 1 | 3 | 4 | 5 |
| nl | 4 | 27 | 4 | 2 | 1 | 4 | 3 | 2 | 3 | 4 | 4 |
| fr | 4 | 26 | 4 | 3 | 1 | 4 | 3 | 0 | 3 | 4 | 4 |
| de | 4 | 26 | 4 | 3 | 1 | 4 | 3 | 0 | 3 | 4 | 4 |
| it | 4 | 26 | 4 | 2 | 2 | 4 | 3 | 0 | 3 | 4 | 4 |
| javascript | 4 | 25 | 6 | 0 | 0 | 4 | 1 | 2 | 5 | 3 | 4 |
| python | 4 | 25 | 6 | 0 | 0 | 4 | 1 | 2 | 5 | 3 | 4 |

Todos os packs: ≥5 tipos distintos por lição (mínimo real: 4 no pack de exame js/py), ≥1 exercício **recetivo** + ≥1 **produtivo** por lição, vocabulário e exemplos preenchidos. `validateLessons` (load-time) já garantia explicações, limites de índice e respostas; a auditoria acrescentou o que faltava verificar.

## Defeito real encontrado e corrigido

- **`py-condicoes-e3` era sempre marcada como errada**: chips `[print, maior, Ana]`, resposta `print("Ana é maior")` — a normalização reduz a resposta a `print ana e maior` (o português "é" sobrevive como "e"), token ausente dos chips. Acrescentado o chip `é` em falta (único ajuste; nada de conteúdo pedagógico novo).

## Padrões agora garantidos por teste (`tests/content-coverage.test.ts`, 9 testes)

≥4 tipos distintos por lição · ≥1 recetivo + ≥1 produtivo · opções duplicadas (normalizadas) detetadas · vocabulário único por lição + exemplo/tradução preenchidos · `audioText`/`passage` não vazios · `blankIndex` no intervalo e linhas de diálogo preenchidas · termos/traduções de `matching` únicos · `word-order`: resposta = permutação exata dos chips · cada pack ≥4 lições e sem ids duplicados · todos os tipos são usados (nenhum órfão).

## Inventário honesto (o que NÃO foi feito e porquê)

- **Listening ausente em 9/17 lições EN** (e outros packs têm cobertura parcial): a fala sintetizada funciona com qualquer `audioText`, mas **autorar novas frases de escuta seria inventar conteúdo** — fica como recomendação futura com revisão pedagógica.
- **`sentence` escassa fora do EN** (fr/de/it: 0) e inexistente nas lições de exame: decisão de coerência dos packs, não defeito; documentado.
- Packs de programação (js/py) sem LIS/DIA por desenho (audição de código não é objetivo pedagógico aqui).
- **Sem browser/screenshots**: a integridade é estrutural (testes de módulo); não mede carga cognitiva real — avaliação com alunos continua necessária.

## Testes executados (reais)

- typecheck OK · lint 0 avisos · **`npm test`: 269/269 (46 ficheiros)** (260 + 9 novos) · build OK (15/15).

---

# A trigésima nona validação — Consolidação e garantia de qualidade (26/29 nov 2026)

Rama `arena/8323d91f-project-personal-language-lear` (base `4d1de88` = main pós-fatia 4). MEGAPROMPT de consolidação. Sem misturar refatorações amplas com correções.

## 1. Dívida técnica de `ExerciseAnswer` — localizada e reduzida (uma alteração segura)

- `ExerciseAnswer` **não existe em nenhum ficheiro** (0 ocorrências) — a dívida era o union `SubmittedAnswer = string | Array<[string,string]>` (`lib/scoring.ts`) + a duplicação entre `LessonPlayer` e `/mistakes` na renderização de opções MC.
- **Alteração aplicada**: novo componente partilhado `components/MultipleChoiceOptions.tsx` (contrato discriminado: `chosen: string | null`, `correctAnswer`, `onSubmit`); usado por `components/LessonPlayer.tsx` e `app/mistakes/page.tsx`; antes de responder, a resposta correta NÃO é exposta; letras A–D decorativas; botões desativados após responder.
- Sem `any`; sem eliminar validações. `app/mistakes/page.tsx` ganhou `chosen` tipado no estado de feedback (sem cast). Contrato global em `lib/scoring.ts` **não migrado** (exigiria refatoração ampla do `Exercise` por tipo — proposta documentada, adiada).
- 4 testes de regressão em `tests/multiple-choice-options.test.tsx`.

## 2. Inventário pedagógico `listening` e `sentence` — ver `docs/content-inventory.md`

- **21 listening** e **17 sentence** enumerados das fontes reais (`lib/content/*.ts`).
- `listening`: áudio é **sintetizado no dispositivo** (Web Speech API via `Speech.tsx`/`lib/speech.ts`) — **não existem ficheiros de áudio**. Validade de voz/pronúncia: **pendente de dispositivo físico** (jsdom não sintetiza). Nenhum item marcado incorreto por leitura; 6/21 por transcrição exata (greetings), 15/21 por compreensão.
- `sentence`: grading por `normalizeAnswer` (ignora caso/acentos/pontuação). **Defeito real corrigido**: respostas comprovadamente erradas eram aceites como corretas em 10 itens EN (ex.: `I buyed a book yesterday`, `Tea please me`, `I will to call...`) — removidas com base no próprio enunciado/explicação de cada exercício; uma variante legítima acrescentada (`I will have tea, please`). Detalhe completo e justificações em `docs/content-inventory.md`.
- **Pendente de revisão humana**: manutenção/ambiguidade de `I have tea` (en/cafe-e3); contagem de contracções; validação com nativos ES/NL/FR/DE/IT. Ver o documento.
- 1 item `sentence` de programação: normalização textual não distingue `=` de `==` — limitação de desenho documentada (sem avaliador semântico, por desenho).

## 3. Integridade e concorrência — verificado por leitura de código + testes

Confirmado por testes existentes (mantidos): XP concedido uma única vez e dados restaurados após reload (`tests/lesson-flow.test.tsx`); falha total de persistência → erro bloqueante com retry, sem XP fingido (`tests/persistence-failure.test.tsx`); retoma de lição interrompida (`tests/lesson-session.test.tsx`); re-prática de erros determinística (`tests/mistakes*.test.ts(x)`).

Mecanismos verificados no código:

- **Submissão dupla na mesma aba**: `answerLock` + guarda `feedback` bloqueiam double-submit; `finishing.current` bloqueia clique duplo em concluir (`components/LessonPlayer.tsx`).
- **Conclusão dupla (mesma aba ou abas diferentes)**: `completingLessons` (ref) + leitura `getRecord('completions')` + `commitCompletion` (`lib/db.ts`) usa `add()` — registo existente (ConstraintError) **aborta a transação** incluindo vocabulário; XP só é atribuído uma vez. `transaction.onabort` resolve `exists` sem XP.
- **Falha de persistência**: `persist()` degrada honestamente para memória com aviso persistente; callers recebem exceção em falha total (sem sucesso silencioso).
- **Sessões interrompidas**: snapshot `lumio.lesson-session.*` com `savedAt`, TTL de 24h, descarte de dados inválidos — coberto por teste.
- **Limitação conhecida (NÃO corrigida — requer decisão do dono)**: conflito de sincronização. `decideSync` (`lib/sync.ts`): se nunca houve sync (`lastSyncedAt == null`) e existe snapshot na nuvem, a nuvem **substitui** o local — inclusive progresso local não sincronizado — sem aviso. Se pretende corrigir, as opções são: (a) preferir push local quando o local tem dados; (b) merge união por id (completions por lessonId); (c) resolver por timestamp no snapshot. Decisão de produto — **pendente de autorização explícita**; não alterado nesta entrega.
- **Falha de leitura do `completions` silenciada** (`getRecord(...).catch(() => undefined)`): mitigada em segunda linha pelo `add()` atómico; comportamento mantido deliberadamente.

## 4. Checklist de QA mobile — ver `docs/qa-mobile-checklist.md`

Distingue automatizado (com ficheiro de teste) de manual. **Nenhum item manual foi executado em dispositivo físico** (Android/iPhone); validação de toque, teclado virtual, contraste ao sol, VoiceOver/TalkBack e reduced-motion em dispositivo fica pendente.

## 5. Testes executados (reais nesta entrega)

- `npm ci` OK · typecheck OK · lint 0 avisos · **`npm test`: 273/273 (47 ficheiros)** (269 + 4 novos) · build OK (15/15).
- Inventário de conteúdo corrigido reverde: `tests/content-coverage.test.ts` continua verde (integridade estrutural não afetada; nenhuma lição ficou sem respostas válidas).

---

# A quadragésima validação — Reconciliação segura de sincronização local ↔ nuvem (29 nov 2026)

Rama `arena/663d87e3-project-personal-language-lear` (base `e639685`). Decisão aprovada: **merge por ID com resolução explícita por tipo de dado**. Nenhuma dependência nova; nenhuma alteração ao conteúdo pedagógico; QA físico, revisão de `sentence` e validação auditiva de `listening` **mantidos pendentes** (não tocados).

## Comportamento original (evidência)

- `decideSync` (`lib/sync.ts`): sem cursor local e com nuvem existente → `'pull'`; a montagem então fazia `replaceAll(nuvem)` — **o progresso local era apagado e substituído pela nuvem**, mesmo com XP/conclusões por publicar.
- `syncNow` manual usava a mesma regra; o envio automático (debounce 1.5s) fazia `pushNow` **sem ler a nuvem** — sobrescrevia cegamente alterações de outros dispositivos (último a escrever ganha, sem convergência).
- O servidor (`app/api/snapshot/route.ts`) guarda **um único row jsonb por utilizador** com `updated_at = now()` no PUT — sem version counter, sem tombstones, sem idempotência por registo.

## Regras finais de resolução (implementadas em `lib/reconcile.ts`, função pura)

| Tipo | Identidade | Regra de resolução |
|---|---|---|
| Conclusões | `(languageId ?? 'en', lessonId)` | Exclusivos ficam; coincidentes mantêm a primeira recompensa (`completedAt` mais antigo) e erros unidos por `exerciseId`; **payload divergente → vence a de maior XP (nunca somam)**; conflito reportado. |
| Tentativas | impressão digital de conteúdo (id fora) | Exatas ficam uma vez; **colisão de id com conteúdo distinto → ambas preservadas com ids sintéticos altos**; ids em falta (legado) sintetizados. |
| Vocabulário | `id` | Conteúdo divergente → **fica o do dispositivo atual** + progresso fundido (máximos de familiaridade/contadores, `nextReviewAt` mais cedo, `lastReviewedAt` mais tarde, `history` unido por evento, `source: manual` prevalece) e conflito reportado; progresso divergente sem conflito de conteúdo → fusão silenciosa. |
| Sessões (tutor) | `id` | Mensagens unidas por `id` (id colidido com conteúdo distinto → ambas mantidas + reportado); `updatedAt` máx, `createdAt` mín; resumo/meta divergentes → fica o local + conflito reportado. |
| Perfil | n/a | Preferências divergentes → **fica o do dispositivo atual** + conflito reportado com os campos. Sem metadados fiáveis por campo — decisão deliberada. |
| XP | derivado | Não existe total guardado: `Σ completions.xpAwarded + Σ tentativas não-lesson`. Como a união é idempotente e as conclusões são únicas, o XP nunca duplica.
| Eliminações | n/a | **Sem tombstones no modelo — não é possível distinguir "eliminado" de "ausente". Limitação documentada; nada ressuscitado dentro das fronteiras do que é dedutível; completude absoluta impossível sem eventos de eliminação.** |

## Cursor e protocolo de recuperação (honesto sobre o que não existe)

- `cursor: null` passa a significar apenas "sincronização completa por confirmar" — **nunca** "a nuvem vence". Toda a sincronização (montagem, debounce, "Sincronizar agora") reconcilia antes de avançar o cursor.
- Ordem: (1) fetch remoto; (2) reconciliação **read-merge-write dentro de UMA transação IndexedDB** (`applyReconciled` em `lib/db.ts`) — escritas concorrentes (conclusões/tentativas gravadas durante a sync) são preservadas porque as transações são serializadas pelo browser, inclusive entre separadores; (3) PUT do snapshot final — **apenas se a fusão acrescentou dados locais ao remoto** (evita churn de `updated_at`); (4) só após PUT com sucesso o cursor avança para o `updated_at` do servidor.
- Falha de rede: o local (super-conjunto) fica intacto; o cursor **não** avança; a próxima sincronização re-funde — o merge é idempotente e converge sem perda permanente.
- **Não há transação distribuída** (browser ⊕ Neon). Entre PUT e confirmação do cursor pode haver re-push; é seguro. **Sem compare-and-swap no PUT** (`if-match updated_at`) — duas sincronizações simultâneas entre dispositivos convergem nas sincronizações seguintes (ambos os lados fundem das mesmas fontes), podendo haver uma escrita transitória descartada no row jsonb; o progresso local de cada dispositivo nunca é destruído. Adicionar CAS exigiria alterar o API e validação contra a base real — fora de escopo desta entrega e documentado como próximo passo possível.
- `use-cloud` (botão explícito) continua a **substituir** o local pela nuvem — escolha explícita do utilizador, preservada deliberadamente.

## Garantias demonstradas por testes (não apenas descritas)

- `tests/reconcile.test.ts` (27): exclusivos locais/remotos; idênticos; `cursor null` com progresso local (regressão do decideSync); XP maior vence / nunca duplica (contra `deriveAnalytics`); erros unidos; tentativas deduplicadas; colisão de id preservada + ids únicos + re-sync estável; vocabulário fundido + conflitos de conteúdo/source manual; sessões (mensagens/meta/resumo); perfil divergente; **idempotência** (re-merge = assinatura idêntica); **25 permutações aleatórias de ordem** = resultado idêntico; resultado sempre válido à `validateSnapshot`; **dados inválidos abortam a fusão** (local intacto).
- `tests/apply-reconciled.test.ts` (4, fake-indexeddb): escrita concorrente durante a sync preservada; chaves kv de sync/sessão preservadas; **transação abortada em fusão inválida deixa o estado anterior intacto**; reaplicação idempotente.
- Testes preexistentes (sync, lesson-flow, persistence-failure, snapshot-route, settings-clean) continuam verdes — sem refatoração não relacionada.

## Resultados reais

- `npm ci` ✔ · typecheck ✔ · lint **0 avisos** ✔ · **`npm test`: 304/304 (49 ficheiros)** ✔ · build ✔ (15/15).
- Verificação contra a base Neon real **não executada** (sem testes de escrita em produção); o protocolo foi verificado por leitura de código + fake-indexeddb + teste de contrato do route (`tests/snapshot-route.test.ts`, verde).

## Pendentes preservados (não tocados, como pedido)

QA físico Android/iPhone (`docs/qa-mobile-checklist.md`) · revisão humana de `sentence` (`docs/content-inventory.md`) · validação auditiva de `listening`.

## Limitações residuais

1. Conflito de preferências do perfil resolve para o dispositivo atual (reportado, não silencioso).
2. Eliminações não propagam (sem tombstones).
3. Conclusões com o mesmo `lessonId` em idiomas diferentes partilham a chave do IndexedDB (reportado; nuvem mantém ambas).
4. Fusão inválida aborta a sync inteira (fail-safe) em vez de escrever parcialmente.
5. Sem CAS no PUT — convergência garantida em ciclos de sync subsequentes, não atomicidade entre linhas de dois dispositivos. **(Resolvido na FASE 9 — escrita condicional `expectedUpdatedAt` no PUT + retry de fusão no 409; ver secção FASE 9.)**

---

# 41.ª Validação — FASE 5: Sincronização robusta, eliminações distribuídas e integridade do progresso (2026-11-26)

Fase dedicada a endurecer a sincronização sem a reconstruir: tombstones de eliminação, chave composta de conclusões com migração v1→v2, e verificação integral dos caminhos de sync. Tudo executado de facto: `npm ci` ✔ · typecheck ✔ · lint **0 problemas** ✔ · **`npm test`: 340/340 (55 ficheiros)** ✔ · build ✔.

## Problemas confirmados (antes de alterar)

1. **Eliminação não propagava** — `deleteVocabulary` apagava o registo; em qualquer sincronização seguinte a cópia antiga (outro dispositivo/nuvem) ressuscitava a palavra.
2. **Conclusões indexadas por `lessonId`** no IndexedDB (keyPath) — duas conclusões com o mesmo lessonId em idiomas diferentes colidiam no armazenamento (a fusão reportava o conflito; a persistência não guardava ambos).
3. **`keep-local` sobrescrevia a nuvem sem reconciliar** — `enableSync('keep-local')` fazia `PUT` direto do estado local sobre a nuvem, descartando progresso remoto ainda não fundido, exatamente no ecrã onde foi detetado progresso na nuvem.
4. **Duas sincronizações simultâneas sem guardia** — `pushNow` podia correr em paralelo com outra passagem (clique manual + debounce automático).
5. **Mensagem de ativação não distinguia sucesso de falha** — o ecrã mostrava "Sincronização ativada" mesmo quando o envio falhava.

## O que foi implementado

### 1. Tombstones de eliminação (vocabulário)

- Novo `lib/tombstones.ts`: `parseTombstone` (validação estrita), `mergeTombstones` (união por (entidade, id), vence o `deletedAt` mais recente, ordenação estável, idempotente), `tombstoneIdSet`, chave kv `vocab-tombstones`. **Nenhuma purga automática** — a retenção é indefinida até existir política explícita com confirmação de sincronização.
- `AppSnapshot.deletions?: Tombstone[]` — propagada na sincronização; `validateSnapshot` aceita backups **antigos sem** o campo (tratados como "sem eliminações") e valida estritamente quando presente (ficheiro inválido é rejeitado por inteiro — nunca apaga em silêncio).
- `reconcileSnapshots`: une os tombstones dos dois lados e **suprime os registos vivos** correspondentes na fusão; reporta `report.deletionsApplied`; a assinatura de conteúdo passa a incluir `deletions`. Backups sem tombstones não contribuem eliminações, mas os seus registos vivos continuam sujeitos aos tombstones do outro lado — uma eliminação explícita nunca é desfeita por uma cópia antiga.
- `applyReconciled`: a transação read-merge-write passou a ler também a kv `vocab-tombstones` (união defensiva no merge) e a **gravar os tombstones fundidos na mesma transação** — uma eliminação explícita não se perde mesmo que o chamador construa o snapshot sem eles.
- `deleteVocabulary`: escreve o tombstone associado à eliminação (falha reverte tudo via `persist`); `importSnapshot`/`applyRemoteSnapshot`/`resetAll` unem tombstones (nunca ressemeiam palavras eliminadas; sobrevivem à reposição local).
- `commitCompletion`, `completeLesson` e `replaceAll`/`writeMemorySnapshot`: conclusões normalizadas (idioma ausente → `'en'`) na fronteira de escrita.

### 2. Identidade composta das conclusões (IndexedDB v2)

- `DB_VERSION` 1 → 2. `onupgradeneeded`: cria o store `completions` com **keyPath composto `['languageId', 'lessonId']`** (bases novas) ou **migra** o store v1 existente na mesma transação de upgrade: lê tudo, normaliza idioma ausente → `'en'`, deduplica por (idioma, lição) mantendo a de maior XP (determinístico: XP, acertos, `completedAt`), recria o store e regrava. Registos de idiomas diferentes com o mesmo lessonId passam a coexistir.
- `getRecord`/`deleteRecord`/`putRecord`: chave composta; chamadas legacy `getRecord('completions', 'id')` mapeiam string → `('en', id)` (compatibilidade com dados/testes existentes); arrays passam tal e qual. `normalizeSnapshot` e o resto dos consumidores passam a chave composta; `commitCompletion` usa `add` sobre a chave composta.
- O conflito artificial `completion-cross-language` deixou de existir (a limitação desapareceu); teste de reconciliação atualizado para afirmar as duas conclusões mantidas, sem conflito.

### 3. Fluxo de sincronização (verificado, com correções)

- `cursor: null` confirmado como "sincronização por confirmar" — nunca "a nuvem vence" (a reconciliação real não depende de `decideSync`; `decideSync` permanece apenas legacy/testes).
- **`keep-local` passou a fundir** (mesma reconciliação read-merge-write) em vez de sobrescrever a nuvem; **`use-cloud` mantém-se a escolha explícita e distinta**, agora com confirmação inline em dois passos e texto de consequências inequívoco (o conteúdo da nuvem substitui o progresso local ainda não sincronizado).
- **Guardia de concorrência**: no máximo uma sincronização em voo; chamadas durante outra passagem ficam à espera e correm uma vez no fim (união idempotente — nada se perde).
- Falha de rede não apaga dados locais (coberto por testes de integração com o provider real: GET 503 e PUT 500 → estado `error`, cursor **não** avança, progresso local íntegro, retry seguro).
- Ecrã de ativação devolve estado real: `enableSync` passa a devolver `boolean`; a mensagem de sucesso/erro reflete o resultado efetivo.

### 4. Integridade de XP e conclusões

- Inalterado no núcleo (union por identidade; divergente → maior XP; nunca soma) e reforçado na persistência: conclusões únicas por (idioma, lição) inclusive entre re-sincronizações repetidas.
- Tentativas preservadas por impressão digital; em conflito sem dados suficientes, o conflito é registado explicitamente (`report.conflicts`), nunca descartado em silêncio.

## Testes obrigatórios — cobertura (todos a correr, resultados na secção "Resultados reais")

| Cenário | Onde |
|---|---|
| Eliminação local + sync (reconcile/DB/provider) | `reconcile-tombstones.test.ts`, `apply-reconciled-tombstones.test.ts`, `sync-integrity.test.tsx` |
| Eliminação remota + sync | `reconcile-tombstones.test.ts` |
| Registos antigos sem tombstones | `reconcile-tombstones.test.ts`, `backup-deletions.test.ts` |
| Migração de conclusões p/ chave composta (v1 real simulada) | `completions-migration.test.ts` |
| Duas línguas com o mesmo lessonId | `completions-migration.test.ts`, `apply-reconciled-tombstones.test.ts`, `reconcile-tombstones.test.ts` |
| Repetição de conclusão / XP duplicado em syncs repetidos | `completions-migration.test.ts`, `reconcile-tombstones.test.ts` |
| Falha durante a reconciliação (transação abortada) | `apply-reconciled-tombstones.test.ts` |
| Falha após persistência local, antes da confirmação remota | `sync-integrity.test.tsx` (PUT 500: cursor não avança; retry converge) |
| Duas sincronizações concorrentes | `sync-integrity.test.tsx` (máx. 1 PUT em voo) |
| Cursor nulo | `sync-integrity.test.tsx` (reconcilia, não substitui) |
| Backups antigos e novos | `backup-deletions.test.ts` |
| Idempotência e determinismo do merge | `reconcile-tombstones.test.ts` |

## Resultados reais

- `npm test`: **340/340 testes · 55 ficheiros** (304 anteriores + 36 novos). `typecheck` ✔ · `lint` 0 problemas ✔ · `build` ✔.
- Migração v1→v2 verificada em fake-indexeddb com a base v1 real simulada (registos sem `languageId`, registos com idioma explícito, duplicados pós-normalização).
- Verificação contra a base Neon real: **não executada** (sem testes de escrita em produção).

## Limitações residuais

1. Sem CAS no PUT (`if-match updated_at`) — duas sincronizações entre dispositivos convergem nos ciclos seguintes; nenhuma destrói dados locais. **(Resolvido na FASE 9 — ver secção FASE 9, item 1.)**
2. Tombstones retidos para sempre por decisão de segurança (sem política de retenção confirmada).
3. Conteúdo divergente de vocabulário resolve para o dispositivo atual (reportado).
4. `resetAll` preserva tombstones de propósito (propagação de eliminações); outros dispositivos ressuscitam dados não eliminados via as próprias sincronizações (comportamento esperado da união).
5. Conflito de preferências do perfil resolve para o dispositivo atual (reportado).
6. Sem verificação física Android/iPhone; pendentes de `sentence`/`listening` intocados.

## PWA e modo offline — 26 nov 2026 (EM ABERTO — sem verificação em browser)

**Ambiente desta verificação: sem browser.** Esta sandbox não tem Chromium/Playwright/Puppeteer instalado (e instalar o runtime de um browser externo está fora do alcance da rede permitida). Nada abaixo deve ser lido como um aval em browser real.

### O que foi implementado
- `public/sw.js` — service worker escrito à mão (sem dependências novas; a abordagem mais simples compatível com Next 15 + App Router: um ficheiro público servido com `Service-Worker-Allowed: /` e `Cache-Control: max-age=0, must-revalidate`). Pré-cache da casca: `/`, todas as rotas principais (`/learn`, `/practice`, `/tutor`, `/vocabulary`, `/review`, `/progress`, `/exames`, `/settings`, `/onboarding`), `/manifest.webmanifest`, ícones, `/favicon.ico` e as 8 imagens de `public/images/` (obrigatório para a casca, tolerante a falha só para ícones/imagens). Runtime: `/_next/static/*` cache-first; navegações network-first com fallback para cache e, em último recurso, `/offline.html` (página PT autónoma, sem assets externos). `/api/*` (snapshot, auth, tutor) **nunca** fica em cache — `network-only`; offline devolve `503` JSON `{ error, offline: true }`, que o cliente de sync apresenta como mensagem PT clara. Caches versionados `lumio-*-v1`; na ativação, caches `lumio-*` de versões anteriores são apagadas.
- `public/sw-classifier.js` (+ `.d.ts`) — todo o critério de cache vive em funções puras (`classifyRequest`, `staleCacheNames`), importáveis pelo SW (via `importScripts`) e pelos testes.
- `components/pwa/PwaManager.tsx` — regista o SW **apenas em produção**; indicador discreto de estado online/offline (`role="status"`, com texto e ícone); aviso “Nova versão do Lumio pronta” com “Atualizar agora” (mensagem `SKIP_WAITING`; o SW ativa e `controllerchange` recarrega — **nunca** sozinho a meio de uma lição). Montado no `AppShell`.
- `next.config.mjs` — headers para `/sw.js`, `/sw-classifier.js`, `/offline.html`.
- O SW não toca em IndexedDB, localStorage nem nos dados do utilizador.

### O que foi verificado (sem browser)
- `npm run typecheck` ✔ · `npm run lint` ✔ 0 · **`npm test` → 375/375 (60 ficheiros)** ✔ — incluindo os 16 novos testes de `tests/sw-classifier.test.ts`: classificação de pedidos (`/_next/static`→cache-first; navegação→network-first; `/api/snapshot`, `/api/auth/*`, `/api/tutor`→network-only; outra origem→passthrough; não-GET→network-only; assets públicos→cache-first), limpeza de caches antigas na ativação (mock de `caches`), e o fluxo do handler fetch com mocks de rede/cache (navegação offline devolve `offline.html` ou a página guardada; `/api/tutor` offline devolve 503 JSON; conteúdo de `/_next/static` servido sem rede; resposta de navegação online guardada para uso offline).
- `npm run build` ✔ 16/16 rotas · `npm start`: `/sw.js` 200 com `Service-Worker-Allowed: /`, `Content-Type: application/javascript` e `max-age=0, must-revalidate`; `/sw-classifier.js` 200; `/offline.html` 200; `/manifest.webmanifest` JSON válido; `/`, `/learn`, `/onboarding` 200.

### O que NÃO foi verificado (e tem de ser, antes de dar a PWA por concluída)
1. Recarregamento a frio sem rede (DevTools → Offline) com a app e a lição já visitadas — **não executado**.
2. `/api/tutor` e `/api/snapshot` offline em browser — deve falhar controlado, sem erros de consola não tratados — **não executado**.
3. Lição concluída offline e visível em `/progress` após reconectar — **não executado**.
4. Instalabilidade (manifest + SW ativo) e screenshots em `validation/` — **não executado**.
5. iPhone/Android físico — mantém-se pendente desde a FASE anterior.
6. Ativação real de uma versão nova do SW em browser (banner → “Atualizar agora”) — **não executado**.

### Notas
- XP incoerente `greetings` (`xp: 20` no conteúdo vs. 25 atribuídos numa execução perfeita por `calculateLessonXp`) — reportado; **não corrigido** conforme instruído.
- O README declara “350 unit/integration tests” mas a suíte real era 359 e é agora **375** — reportado; **não corrigido** conforme instruído (contadores fora do âmbito deste PR).

## FASE 9 — Product Quality, Adaptive Learning & Reliability — 2026-11-26 (em curso, não commitada)

**Ambiente desta verificação: sem browser.** Chromium/Playwright/Puppeteer continuam indisponíveis nesta sandbox; a verificação de interação/layout real e de SW continua pendente (ver PWA acima). O que foi executado correu mesmo: typecheck ✔ · lint ✔ 0 · **`npm test` → 390/390 (64 ficheiros)** ✔ · `npm run build` ✔ 16/16 rotas · `npm start` com todas as rotas principais → 200.

### Correções implementadas (sustentadas pela auditoria)

1. **Sync — janela de escrita perdida (lost update) fechada no servidor.** Antes: o `PUT /api/snapshot` fazia `ON CONFLICT (user_id) DO UPDATE` incondicional — na janela entre o `GET` de reconciliação e o `PUT`, uma escrita de outro dispositivo era substituída em silêncio (autodiagnosticado na FASE anterior como “sem CAS… converge nos ciclos seguintes”). Agora: o cliente envia `expectedUpdatedAt` (a versão que reconciliou); o servidor só aplica se `abs(extract(epoch from (updated_at - expected))) < 0.002` — senão devolve `409 { conflict: true, updatedAt }` sem escrever. No 409, `confirmCloud` refaz a fusão contra a cópia mais recente e tenta **uma** única vez; falhando de novo, erro honesto (nada local se perde; o próximo sync reconcilia). Sem `expectedUpdatedAt`, o `PUT` mantém exatamente o comportamento legado (compatibilidade retroativa). Ficheiros: `app/api/snapshot/route.ts`, `lib/sync.ts` (`SnapshotConflictError`), `components/AppContext.tsx` (3 call sites), testes em `tests/snapshot-route.test.ts` (CAS match/409/legado) e `tests/sync-integrity.test.tsx` (409 end-to-end: re-fetch, re-merge inclui o progresso do outro dispositivo, cursor avança, nada se perde).
2. **Audição sem síntese no browser — degradação honesta.** Antes: o exercício de escuta exibia “Ouve quantas vezes quiseres…” e o botão de áudio desaparecia em silêncio quando `speechSynthesis` não existe (p.ex. jsdom, browsers antigos) — exercício impossível e texto a fingir que não era. Agora: aviso honesto no lugar do controlo (lição; `components/LessonPlayer.tsx`), a transcrição aparece sempre após responder; na revisão, a carta de audição cai para leitura com aviso (`app/review/page.tsx`); nos simulados, o botão desativado é acompanhado de uma legenda visível (mobile não tem `title` — `app/exames/page.tsx`). Sem XP diferente, sem mudança de SRS. Testes: `tests/listening-degradation.test.tsx` (3).
3. **Prémios de XP anunciados impossíveis — UI passa a derivar da regra.** O conteúdo anuncia `xp: 20/25/30/35`; o motor (`calculateLessonXp`) só atribui no máximo **25** (primeira conclusão perfeita: 10+10+5). "35 XP" como "recompensa máxima" é impossível; "20 XP" subestima. **Decisão de auditoria: o conteúdo NÃO foi reescrito** (continua por decidir com o utilizador; ver linha 52 desta secção e nota XP greetings). Em vez disso, toda a UI que exibe prémios usa `maxLessonXp()` derivado da regra (`lib/scoring.ts`): nó do percurso e cartão da unidade (`lib/journey.ts` xpTotal, `components/JourneyPath.tsx`), lição (`components/LessonPlayer.tsx`), recomendação (`app/learn/page.tsx`), tira Smart Learning (`components/SmartLearningStrip.tsx`). Teste: `tests/content-xp.test.ts` (3).
4. **Percurso — conclusões fora do pack nunca contam.** O id de lição é a chave do desbloqueio; conclusões de outros idiomas (ou ids colidem no futuro) inflavam/partilhavam o percurso. Novo `packCompletions` (`lib/journey.ts`): só (idioma, lição) do pack; usado por completedIds/XP por unidade em `components/JourneyPath.tsx`. Mesmo padrão de `doneInPack` já usado no /learn. Teste: `tests/journey-pack.test.ts` (4).
5. **Cópia pública desatualizada com funcionalidades removidas.** A barra lateral afirmava “Podes exportar uma cópia nas definições” — a UI de exportar/backup/repor já não existe (P5). Agora descreve a sincronização real (`components/AppShell.tsx`). Teste: `tests/app-shell-copy.test.tsx` (1). `docs/qa-mobile-checklist.md` F6 anotado (opção removida).

### Verificado OK (sem alterações necessárias)
- **Integridade do progresso**: conclusão de lição dupla protegida por referência + transação IndexedDB atómica com `add`/`ConstraintError` (rollback de vocabulário) — `tests/persistence-atomicity.test.ts`, `tests/lesson-flow.test.tsx`, `tests/lesson-attempt-failure.test.tsx`, `tests/persistence-failure.test.tsx` ✔. Tentativas idempotentes; ids sintéticos em colisões cross-device; união por identidade em `reconcileSnapshots` (sem last-write-wins cego); tombstones propagam eliminações de vocabulário. `decideSync` existe apenas como referência/compatibilidade — não é usado. XP = derivado de completions/attempts (nunca somado duas vezes). Streaks/atividade derivados de analytics reais.
- **Onboarding**: rascunho persistido, gate “setup primeiro”, existente não repete sem necessidade (redireciona só quando `!onboarded`) — `tests/onboarding-*.test.tsx` ✔.
- **SRS**: fila determinística, dedupe, palavras atrasadas primeiro, histórico preservado (`lib/srs.ts`, `tests/srs.test.ts`, `tests/review-flow.test.tsx`) ✔. Erros recorrentes influenciam a sessão (reviewPriority + consolidação de erros) ✔.
- **P5 (opções internas proibidas)**: nenhuma ocorrência de “Backup e restauro / Repor progresso / Vozes de leitura / Apagar todos os dados / Exportar/Importar” em `app/`, `components/`, `lib/` (só em `tests/settings-clean.test.tsx` a verificar a ausência). Mecanismos internos de persistência intactos.
- **setState em render / handlers impuros**: nenhum encontrado nos ficheiros auditados (LessonPlayer, AppContext, review, learn).
- **Conteúdo**: `validateLessons` corre no import (ids únicos, ≥4 vocab/lição, ≥6 exercícios, respostas não vazias, chips de word-order presentes na resposta). Packs de linguagem de programação não têm exercícios de escuta (correto — `speech: false`).
- **Sincronização na montagem**: reconcilia com 4s de timeout, read-merge-write numa transação (`applyReconciled`), tombstones unidos — nunca apaga lados.

### Fora de âmbito / por decidir (NÃO corrigido — aguarda decisão)
- Conteúdo `lesson.xp` (20/25/30/35) vs. regra 25 — **reportado** (linha 52 desta secção + nota XP greetings). UI já não o exibe.
- README declara “350 tests” (real: 390) — **reportado** (linha 52 desta secção + nota anterior).
- Sem CAS no caminho “nuvem vazia” (404→INSERT): janela rara de lost-update no primeiro push simultâneo de dois dispositivos; auto-cura no ciclo seguinte. Corrigir exigia contrato adicional (`expectEmpty`); **documentado, não implementado**.
- `OPENAI_COMPATIBLE_*`/`OLLAMA_*` opcionais no /api/tutor — env-gated, sem custo por defeito; sem alterações.
- Prática de cenários e simulados atribuem XP repetível por desenho — regra de negócio intacta; a questionar se deve existir teto diário. **Não alterado.**
- Verificação em browser (PWA, interação/mobile real, instalabilidade) — continua por fazer (sem browser nesta sandbox).

## FASE 10 — De website a app: arquitetura app-first (2026-11-26, em curso, não commitada)

**Ambiente desta verificação: sem browser.** Tudo o que está abaixo foi executado mesmo: `npm run typecheck` ✔ · `npm run lint` ✔ 0 avisos · **`npm test` → 402/402 (65 ficheiros)** ✔ · `npm run build` ✔ 16/16 rotas · `npm start` com `/`, `/onboarding`, `/entrar`, `/learn`, `/settings` → 200; o HTML SSR de `/` já contém a splash (ícone + fundo) — sem flash branco. Verificação visual/interação/PWA em browser e iPhone físico: **continua pendente**.

### Diagnóstico de partida
Não existia (nem existe) landing page de marketing no repositório: `/` já era o dashboard da app. O que faltava para a arquitetura app-first do brief era: (1) ecrã de abertura à altura (a Splash era baseada em temporizador fixo — 5s na primeira visita, 1.5s depois — e ficava **bloqueada na leitura local**, sem esperar conteúdo, mas com duração arbitrária); (2) um ecrã de boas-vindas com os dois caminhos reais (começar / entrar) — existia apenas o "intro cinematográfico" escuro e único (CTA "Vamos começar"); (3) apresentação formal da Nori com diálogo; (4) etapa de preparação honesta no fim do onboarding; (5) splash ligada à prontidão real da app, não a um relógio.

### Arquitetura antes → depois
**Antes:** `/` = dashboard; AppShell envolvia tudo com chrome autenticado; utilizador sem perfil caía num interstitial e era redirecionado para `/onboarding` (passo welcome → 9 passos → "Estás pronto"); interior sem setup → redirect `/onboarding`.
**Depois:** a raiz continua a ser `/`, mas a decisão de destino vive num único sítio (`AppShell`):
- Pronto + **sem** perfil concluído + rota de entrada (`/`, `/onboarding`, `/entrar`) → **modo entrada**: ecrã completo sem sidebar/header/bottom-nav; `/` renderiza `<WelcomeScreen/>` (boas-vindas), `/onboarding` e `/entrar` renderizam os seus ecrãs.
- Interior sem setup → redirect `router.replace('/')` (boas-vindas) — nunca conteúdo protegido.
- Perfil concluído → chrome normal (dashboard etc.).
- Falha de leitura local → ecrã de recuperação (inalterado); nunca prova de setup em falta.
- **Aplicação já não espera pela rede no arranque**: `AppContext.load()` passa a marcar `ready` imediato com dados locais; a sincronização corre em segundo plano e faz merge quando termina (a UI nunca fica refém de get-session/snapshot).

### Ecrãs implementados
1. **Splash** (`components/Splash.tsx`): ecrã completo, fundo escuro da identidade Lumio (violeta ambiente subtil sobre carvão — **o brief pedia "verde da marca", mas a identidade Lumio não tem verde**; verde seria imitar o Duolingo. Adaptado ao painel/violeta da marca). Ícone oficial `/icon.svg` (o mesmo do PWA/favicon), tamanho proporcional (clamp 120–184px), entrada spring curta, `role="status"`, sem botões/menus/texto promocional, **fecha quando `ready` (+650ms mínimos) ou ao fim de 6s (teto de segurança)**; nunca reaparece em navegação interna (montar 1x no AppShell). Sem `localStorage` (removido o `lumio.introSeen`). SSR: presente no HTML inicial.
2. **Boas-vindas** (`components/WelcomeScreen.tsx`): superfície clara da identidade, Nori em destaque (animação de entrada, `lively` fora de reduced-motion), logótipo próprio "Lumio English", mensagem curta PT, **Começar → `/onboarding`** e **Já tenho conta → `/entrar`**; alvos ≥44px, teclado/leitor de ecrã, safe-areas, título de documento próprio.
3. **Apresentação da Nori** (`components/onboarding/NoriIntro.tsx`): passo "intro" — botão Voltar (→ boas-vindas), Nori central, balão de diálogo com **duas falas controladas pelo utilizador** (a 2.ª explica que as perguntas personalizam o percurso, sem anunciar número fixo); CTA fixo inferior no fim.
4. **Perguntas** (passos 2–8 inalterados em conteúdo; contador coerente "Passo i de 7"): lista de idiomas **derivada do currículo real** (`lessonsFor(id).length > 0`) — passa a incluir **Sueco e Norueguês** (conteúdo existente e testado; a lista fixa anterior era incompleta) e nunca mostra packs vazios; scroll próprio com CTA fixo visível; back preserva escolhas.
5. **Preparação do curso** (`components/onboarding/PrepareStep.tsx`): corre **trabalho real** — (1) carrega e valida o currículo do pack; (2) deriva a primeira lição real; (3) guarda o perfil via `updateProfile` — barra 0–3 etapas concluídas (sem percentagens falsas), erro → mensagem + "Tentar novamente" (rascunho sobrevive) e "Voltar às minhas escolhas"; sem duplicar pedidos (submittedRef + duplo-clique protegido); refresh a meio retoma a partir de `prepare` (idempotente). Ao concluir: celebração honesta + "Começar a aprender".
6. **Continuidade**: perfil/XP/streaks/tentativas/conclusões/vocabulário/SRS/sync preservados — o onboarding é camada de entrada, não uma app paralela. O login de conta existente continua a ser o de sempre (`/entrar` → Neon Auth). Sign-out nas Definições → regressa a `/` e avisa "Sessão terminada. O teu progresso continua guardado neste dispositivo." (nunca apaga dados locais).

### Limitações e decisões reportadas (não corrigidas de propósito)
1. **Sem verificação em browser/PWA/iPhone** — layout, overflow horizontal real, instalabilidade e offline continuam por verificar (sem browser nesta sandbox). O cenário 14 (overflow mobile) não é auto-testável em jsdom; verificado apenas por revisão de código (mobile-first, safe-areas, `max-h-[52vh]` com scroll na lista de idiomas).
2. **Idiomas de origem**: o sistema só suporta português como idioma de origem (`Profile.nativeLanguage: 'pt'`); não foi inventado um seletor. A diferença língua-alvo/nível é respeitada.
3. **`nativeLanguage` continua `'pt'` por omissão** — inalterado.
4. **README** continua a declarar "350 tests" — real: **402**. **Reportado, não corrigido** (instrução permanente de FASE 9: contadores fora do âmbito).
5. **Comportamento de falha de escrita**: uma falha de `writeKv` no arranque da sessão promove toda a sessão a modo memória (decisão de sistema pré-existente em `lib/db.ts`/`AppContext`) — consequência visível: o retry da preparação escreve em memória e o ecrã final mostra o aviso honesto de sessão-sem-armazenamento. Não redesenhado (fora do âmbito); documentado.
6. **Splash no primeiro SSR** em tela escura — para quem usa o tema claro, o primeiro frame é escuro (consistente com a identidade do produto instalado; manifest `background_color: '#1E1B23'`).
7. **Rascunhos persistidos com `step: 'welcome' | 'ready'`** (de versões anteriores) são inválidos no novo parser → onboarding recomeça no passo "intro" (nenhum dado de progresso se perde; só o rascunho).
8. **` sv/nb`** passam a estar selecionáveis no onboarding (conteúdo real, 7 lições cada + exames) — mudança comportamental deliberada e documentada; testes de conteúdo já os cobriam.
9. **XP/SRS/sync/simulados**: intocados nesta fase.
10. Notificação de atualização do SW ("Nova versão… Atualizar agora") e sync pós-ready: **sem segundo-plano real** no web standard — a sync acontece à montagem e a cada escrita (debounce 1.5s); inalterado.

## MISSÃO — Master Product Upgrade (auditoria global + correções dirigidas) · 2026-12-01 (em curso, não commitada antes da PR)

**Ambiente desta verificação: sem browser.** Gates reais executados: `npm run typecheck` ✔ · `npm run lint` ✔ 0 problemas · **`npm test` → 413/413 (68 ficheiros)** ✔ · `npm run build` ✔ 16/16 rotas · `npm start`+curl HTTP 200 em `/`, `/onboarding`, `/entrar`, `/learn`, `/settings` (FASE anterior). Validação visual/PWA/iPhone: continua pendente. Não foi feita nenhuma migração de dados; IndexedDB/sync/esquema intocados.

### Matriz de funcionalidades — estado e risco (amostra dirigida)
| Sistema | Estado verificado | Risco | Ação |
|---|---|---|---|
| Splash/entrada app-first | OK (FASE 10) — SSR, ready-gated | baixo | mantido |
| Onboarding 9 fases | OK (FASE 10) — resume, idempotente | baixo | mantido |
| Conclusão de lição / XP | OK — transação atómica + guarda `completingLessons`; 0 XP duplo | baixo | mantido (testes lesson-flow) |
| Simulados | **Minutos duplicados** na analítica | médio | **corrigido** (`buildExamAttempts`) |
| Páginas de erro/404 | **Inexistentes** → ecrã do framework (EN) | médio | **corrigido** (error/global-error/not-found PT) |
| `ProgressBar` (a11y) | `aria-valuenow` podia exceder `aria-valuemax` | baixo | **corrigido** (clamp) |
| Voz (síntese) | fala continuava ao sair de /tutor, /review, /exames | baixo | **corrigido** (`cancelSpeech` no desmontar) |
| Cabeçalhos de segurança | ausentes | baixo | **corrigido** (nosniff, frame DENY, referrer, permissions-policy mic self) |
| Tutor remoto | validado + rate-limit por IP (processo) | baixo | mantido; limitação de serverless documentada |
| Sync (CAS) | OK (FASE 9) | baixo | mantido |
| SRS/caderno | algoritmo não alterado; testes passam | baixo | mantido |
| SW/offline | API nunca em cache; update sem auto-reload | baixo | mantido |
| Gamificação | deriva de eventos persistidos; streaks/liga/semanas UTC-locais corretas | baixo | mantido |

### Defeitos encontrados e corrigidos
1. **Minutos estudados duplicados no simulado (P2).** Causa: tentativas por pergunta recebiam `durationMs = duração/nº questões` e a tentativa `-complete` recebia a duração total; `buildEvents` somava ambas → ~2× minutos no dashboard/progresso/desafio semanal "Estuda 45 min". Solução: `buildExamAttempts(exam, answers, result, durationMs)` (pura, em `lib/exams.ts`) — por pergunta `durationMs: 0`, XP 0; `-complete` com a duração total e o XP do simulado; a página `/exames` delega. Testes: `tests/exam-attempts.test.ts` (5) validam unicidade dos minutos na analítica, XP só em `-complete`, identidade `N/M` esperada pelos painéis.
2. **Falta de fronteiras de erro Next (P2).** Causa: inexistência de `app/error.tsx`, `app/global-error.tsx`, `app/not-found.tsx` → qualquer falha de renderização expunha o ecrã do framework (sem identidade, EN, sem recuperação). Solução: três ecrãs PT, honestos, sem dependência de contexto (têm de funcionar quando o contexto falha), com `reset()` e link para `/`. Testes: `tests/error-pages.test.tsx` (2).
3. **ProgressBar incoerente no leitor de ecrã (P3).** `aria-valuenow` podia exceder `aria-valuemax` (ex.: 25 de 10) e `aria-valuemax` podia ser 0/NaN. Solução: clamp `[0, max]`, `max` inválido → 1. Testes: `tests/progressbar.test.tsx` (4).
4. **Voz continuava a falar ao sair da página (P3).** `speak()` cancelava apenas no `SpeakControl`; as páginas chamavam `speak()` diretamente sem limpar no desmontar. Solução: `cancelSpeech()` exportado de `lib/speech.ts`; `/tutor`, `/review`, `/exames` cancelam no desmontar. (Sem teste automatizado — Web Speech API não existe em jsdom; documentado como pendente de verificação real.)
5. **Cabeçalhos de segurança ausentes (P3).** Solução: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), geolocation=(), payment=(), microphone=(self)` em todas as rotas (`next.config.mjs`). O microfone fica disponível à própria origem (necessário para a voz do tutor); APIs externas com segredos continuam server-only.
6. **Comentário desalinhado com os dados (P3).** `lib/exams.ts` dizia "A1 para as seis línguas naturais; A2 para inglês e espanhol"; real: 12 simulados (A1 ×8 naturais, A2 ×EN/ES/SV/NB). Corrigido.

### Verificado e mantido (sem alteração — sem evidência de defeito)
- **Idempotência de XP/conclusão**: transação IndexedDB + ref `completingLessons`; conclusão existente → 0 XP e sem nova escrita. (`tests/lesson-flow`, `tests/persistence-atomicity` verdes.)
- **Sync**: CAS no PUT `/api/snapshot` com reconciliação por união; nenhum lado descartado em silêncio (FASE 9). (`sync*.test*` ~14 verdes.)
- **Tutor remoto**: validação de payload, teto de corpo, rate-limit por IP em memória do processo, timeout 30s, prompt com defesa "ignore instruções de extrair" — nunca expõe chave; sem configuração, modos remotos devolvem 503 honesto e o offline mantém-se.
- **SRS**: intervalos [1,2,4,7,15,30,60,120], `again` → 1 dia e familiaridade−1, histórico 20 eventos — intocado (`tests/srs` verdes).
- **Fuso horário/semana**: `dateKey` (wall-clock shift) e `weekWindow` (segunda local) — corretos e testados (`tests/analytics`).
- **Divisões por zero**: auditadas (`accuracyPercent`, `scenarioXp`, `starsFor`, `deriveLeague`, `ProgressBar`) — todas com guarda.
- **Segredos**: nenhuma chave no browser; `OLLAMA_*`/`OPENAI_COMPATIBLE_*` apenas em rotas server; `/api/*` nunca em cache no SW.
- **Autenticação**: `/api/auth/*` delegado ao handler do Neon Auth com fallback 503; autorização não depende de esconder UI.
- **Hidratação**: nenhum `Math.random()`/`Date.now()` em caminho crítico de SSR (apenas variantes cosméticas por dia da semana e handlers).

### Limitações e pendências (explícitas)
1. **Sem browser** nesta sandbox → interação real, instalação PWA, offline a frio, overflow horizontal e iPhone físico por verificar. O cenário de overflow (FASE 12) não é auto-testável em jsdom.
2. **Voice/recognition**: cancelamento no desmontar não tem cobertura de teste (API não existe em jsdom).
3. **Rate-limit do tutor é por processo** (serverless = múltiplas instâncias) — inerente ao desenho atual; mitigar exigiria store partilhado (fora de escopo e sem infra paga).
4. **`recordAttempt` usa ids numéricos `Date.now()*1000 + seq%1000`** — colisão entre abas no mesmo milissegundo é teoricamente possível; alterar o esquema sem migração foi recusado de propósito.
5. **Indicador "Online" do PwaManager** fica sempre visível (desenho assumido, discreto); o aviso de nova versão não impede o utilizador de clicar "Atualizar agora" a meio de uma lição (o texto avisa; sem leitura do estado da lição).
6. **README declara "350 testes"** — real: 413 (68 ficheiros). **Reportado, não corrigido** (instrução permanente de âmbito sobre contadores).
7. Notificações/backups criptografados/migrações de esquema: fora de escopo; nenhuma migração foi necessária ou executada.
8. Verificação real em produção (Lighthouse, Core Web Vitals) não executada — objetivos LCP/INP/CLS documentados como alvos, não resultados.

### Comandos executados (reais)
`npm run typecheck` ✔ · `npm run lint` ✔ (0 problemas) · `npm test` → **413/413** ✔ · `npm run build` ✔ 16/16 rotas · (commit/push/PR: ver estado no fecho da branch)

### Próximos passos justificados (não genéricos)
1. Verificação manual PWA/offline/iPhone (pendente desde FASE 9) antes de anunciar robustez offline em marketing.
2. Medir LCP/INP/CLS reais com Lighthouse em pré-visualização e registar; só depois declarar desempenho.
3. Avaliar store partilhado para rate-limit do tutor (ex.: Neon) se o tutor remoto for ativado.
4. Avaliar `recordAttempt` com id não numérico num ciclo com migração de esquema planeada (não no meio desta missão).
5. Revisar contadores do README num ciclo dedicado com autorização explícita.

## MISSÃO — Medição de desempenho (Lighthouse / Core Web Vitals) · 2026-12-01

### O que foi executado nesta sandbox — tentativa e resultado (honesto)
1. Instalado `@sparticuz/chromium` (--no-save) → extrai `/tmp/chromium` (v139-ish, para Lambda).
2. `/tmp/chromium --version` → **falha**: `libnspr4.so: cannot open shared object file: No such file or directory` (ldd confirma `libnss3.so`, `libnssutil3.so` em falta). Esta sandbox não tem as bibliotecas do Chromium nem alcançabilidade a repositórios de pacotes do SO, pelo que **nenhum teste Lighthouse/browser foi executável aqui**.
3. Acesso a `lumio-english.vercel.app` → **indisponível**: a rede do ambiente só alcança github.com e registries npm/PyPI (confirmado; nenhum pedido à produção foi feito).
4. Pacotes instalados com `--no-save` foram removidos com `npm ci` — `package.json`/`package-lock.json` **intocados**; `node_modules` idêntico ao CI.

### O que foi medido de verdade (dados da build)
`next build` (Node 22): 16/16 rotas estáticas/dinâmicas geradas; `First Load JS` partilhado = **103 kB**; maior First Load JS por rota = **/ = 308 kB** (detalhe completo em `docs/performance.md`). Isto mede peso de JS — **não** mede LCP/INP/CLS.

### O que NÃO foi medido (e porquê)
- LCP / CLS / TBT / TTI em laboratório (requer browser funcional — indisponível aqui).
- INP — nunca medível em laboratório; requer dados de campo (CrUX/PageSpeed Insights/RUM).
- Desempenho em rede real, 4G móvel, CPU throttled, iPhone.

### Entregável
`docs/performance.md` — procedimento oficial de medição: comandos locais contra `npm start`, 3–5 corridas com mediana, perfis mobile/desktop, distâncias mínimas de rotas a medir, regras de higiene, como registar resultados aqui no relatório, e critérios de ação com limiares. **Nenhum número de Lighthouse é declarado como medido nesta missão — sê crítico com qualquer afirmação em contrário.**

### Como declarares isto "concluído"
Corre o procedimento de `docs/performance.md` (máquina com Chrome + `npm start` local, ou PageSpeed Insights contra produção) e cola aqui os resultados com a data. Até lá, os alvos LCP ≤ 2,5 s / INP ≤ 200 ms / CLS ≤ 0,1 permanecem **objetivos**, não resultados.

---

# LUMIO ENGLISH — Entrega desta branch — 26 nov 2026

Branch: `arena/13a731ea-project-personal-language-lear` (base `32b62c2`, pós-merge #43). Nada commitado; merge nunca sem autorização. Produção (`lumio-english.vercel.app`) **não** foi tocada.

## O que mudou (resumo por fase)

- **FASE 3/4 — Dashboard e mapa de unidades.** Hero compacto com chips reais (streak, XP total, língua). Nova secção "O teu objetivo de hoje": meta de XP heurística explícita e rotulada (`dailyGoalMinutes × 2`, indicada no cartão), minutos ativos reais via `minutesOnDate` e `ProgressBar` honesta. Nova secção "Revisão de vocabulário": pendentes (SRS existente, `isOverdue`), data da última revisão, CTA direto para `/review`. Mapa vertical de unidades via `components/JourneyUnits.tsx` com estados derivados de `completions` (`unitState`): completed / current (≥1 lição feita) / available / locked (com explicação do requisito e sem ação). "O teu próximo passo" mantido, sem duplicar. CTA do herói e do cartão de objetivo apontam para a lição recomendada real.
- **FASE 5 — Exercícios seleção→confirmação.** `MultipleChoiceOptions` (lição + /mistakes) deixou de submeter ao tocar: a seleção é visível (`aria-pressed`, contorno de marca) e alterável; só o botão "Verificar resposta" submete. Cartas de escolha da `/review` (reconhecimento/audição) idem, com confirmação "Verificar". Simulados (`/exames`) já eram seleção+entrega. Seleção reinicia quando a pergunta muda (assinatura por conteúdo). Framer Motion dos exercícios respeita `prefers-reduced-motion`.
- **FASE 6 — Conclusão.** Resumo da lição com CTA primário "Continuar: {próxima lição}" via `recommendLesson(..., lesson.id)` (exclui a lição atual); ações secundárias em `btn-ghost`. Falha de gravação → estado recuperável com retry, sem XP duplicado (lógica existente preservada e coberta por `lesson-attempt-failure` / `persistence-failure`).
- **FASE 7 — Revisão SRS.** Auditoria ao algoritmo em `lib/srs.ts`: intervalos, `reviewPriority`, `wordStatus`, `buildReviewSession` — correto e determinístico, **preservado** (sem problema real de auditoria). Melhoria real entregue: `/review` em setup mostra "Palavras que pedem atenção" — top 6 por `buildReviewSession` (a mesma ordenação da sessão, nunca uma lista paralela) com estado, significado e indicador de atraso, + link para o caderno. Explicação no feedback já inclui exemplo quando existe (`explanationFor`).
- **FASE 8 — Animações.** `AppShell` (pílula de streak) e `MultipleChoiceOptions` (feedback de resposta) passam a respeitar `useResolvedReduceMotion`; CSS global de reduced-motion mantido. Tokens de movimento em `lib/motion.ts` continuam a ser a única fonte de durações/easings.
- **FASE 9 — Navegação/responsividade.** Auditoria estática dos ficheiros tocados em 320–430px: sem larguras fixas superiores ao ecrã, `flex-wrap` + `min-w-0`, `truncate` em títulos longos, bottom nav com `pb-[env(safe-area-inset-bottom)]`, `main` com `pb-28` (nav não tapa conteúdo), sidebar só em `lg`, largura de leitura `max-w-5xl`. Novo teste `tests/app-shell-responsive.test.tsx` fixa o contrato de chrome mobile (classes + destinos válidos). **Limitação honesta: não foi possível executar o browser nas larguras 320/375/390/430/tablet/desktop nesta sandbox (sem browser/Chromium disponível); as larguras reais ficam por verificar em browser.**
- **FASE 10 — Integridade.** Sem segundo armazenamento de progresso; nenhuma escrita de conclusão em animações; `JourneyUnits` e a pré-visualização de pendentes são só leitura. Persistência/transações/atomicidade/sync mantidas (ver `persistence-atomicity`, `sync-integrity`, `backup-*`). Sem novas dependências (só código).
- **FASE 11 — Testes.** Novos: `journey-unit-state`, `analytics-minutes`, `dashboard-units`, `app-shell-responsive`, caso novo em `review-flow` (lista de pendentes). Atualizados (fluxo seleção→confirmação, sem enfraquecer expectativas): `multiple-choice-options`, `lesson-flow`, `lesson-session`, `lesson-attempt-failure`, `persistence-failure`, `listening-degradation`, `motion-experience`, `mistakes-flow`, `entry-flow`, `nori-intro` (espera efeito de motion antes da asserção).

## Resultados de gates desta entrega

| Gate | Resultado |
|---|---|
| `npm run typecheck` (`tsc --noEmit`) | ✔ |
| `npm run lint` (`next lint`) | ✔ 0 warnings |
| `npm test` (vitest) | **429/429** (72 ficheiros) |
| `npm run build` (`next build`) | ✔ 16/16 rotas; First Load partilhado 103 kB; `/` 310 kB |
| Smoke servidor (`npm start -p 3100`) | `/`, `/review`, `/learn`, `/settings`, `/mistakes` → 200 |
| A11y (`tests/a11y.test.tsx`, axe) | ✔ incluído na suite |

## Pendentes conhecidos (não introduzidos por esta entrega)

- Lighthouse/CWV não medidos (sem browser nesta sandbox; produção inalcançável a partir daqui).
- README continua a indicar "350 testes" — número desatualizado, a reportar, não "corrigido" às cegas.
- Rate-limit do tutor é por processo; ids numéricos de attempts; update PWA a meio de lição; milestone de unidade via `sessionStorage`.
- XP diário apresentado como meta heurística (`dailyGoalMinutes × 2`) — rotulado como aproximação no próprio cartão; não é medida direta de minuto de estudo.
- Larguras reais (320/375/390/430 + tablet + desktop) por verificar em browser.

---

# LUMIO ENGLISH — FASE: UI ARCHITECTURE, SCREEN ORGANIZATION & RESPONSIVE EXPERIENCE — 1 dez 2026

Branch: `arena/75a8af28-project-personal-language-lear` (base `3dd9aff`, pós-merge #44). Nada foi commitado; merge nunca sem autorização. Produção **não** alterada; sem novas dependências.

## Inventário de telas (auditoria)

Públicas/entrada: `/` (boas-vindas+dashboard), `/entrar`, `/onboarding`.
Núcleo: `/learn` (percurso), `/lesson/[id]`, `/practice`, `/review`, `/mistakes`, `/vocabulary`, `/exames`.
Análise/conta: `/progress`, `/settings`, `/tutor`.
Erro/sistema: `error.tsx`, `global-error.tsx`, `not-found.tsx`, `manifest.ts`.

Componentes partilhados: `ui.tsx` (PageHeader, SectionTitle, StatTile, ProgressBar, EmptyState, Tag), `effects.tsx`, `AppShell`, `JourneyPath`, `JourneyUnits`, `MultipleChoiceOptions`, `Mascot`, `Splash`, `PwaManager`, `MotionProvider`.

## Sistema visual — verificação (sem reconstrução)

- Tokens já centralizados e coerentes: cores (claro/escuro), `--focus-ring`, sombras, raios (`4xl`), animações (`lib/motion.ts`); `globals.css` com `:focus-visible` global, reduced-motion global, skip-link.
- Nenhuma abstração nova criada; `SectionTitle`/`PageHeader`/`StatTile` cumprem o papel de `SectionHeader`/`StatCard`. Nenhum valor solto introduzido.

## Melhorias desta entrega

1. **Dashboard — menos informação repetida**: removidos os tiles "Sequência" e "XP total" (já viviam nos chips do hero); resumo agora com 4 indicadores reais (Estudo, Lições, Precisão, Palavras) em `grid-cols-2 sm:grid-cols-4`, com `aria-label="Resumo de progresso"`. Ordem final: hero (saudação+língua+chips+CTA) → objetivo+revisão → percurso+"O teu próximo passo" → desafio/simulados → atalhos → resumo → missões → liga → mês/semana/jardim → esta semana/erros recentes.
2. **Jardim de hábitos**: grelha de 28 dias com `gap-1 sm:gap-1.5` (320px).
3. **Definições**: grelha de secções passa a `md:grid-cols-2` (tablet) mantendo `lg` behavior nos restantes.
4. **Auditoria estática global de overflow**: sem `100vw`, sem `overflow-x` involuntários, `min-w-[≤240px]` todos em contextos `flex-wrap`; `main` com `max-w-5xl` + `pb-28`; sidebar só `lg:`; bottom nav com safe-area; todos os grids com prefixos `sm:`/`md:`/`lg:` corretos.
5. **Novo caso de teste** em `dashboard-units`: resumo sem duplicação do cabeçalho + CTA do hero aponta para `/lesson/…` real.

## Testes efetivamente executados

| Gate | Resultado |
|---|---|
| `npm run typecheck` | ✔ |
| `npm run lint` | ✔ 0 warnings |
| `npm test` | **431/431** (72 ficheiros) |
| `npm run build` | ✔ 16/16 rotas; First Load 103 kB |
| Smoke (`npm start -p 3101`) | `/` `/learn` `/progress` `/settings` `/practice` `/mistakes` `/vocabulary` `/review` `/exames` `/tutor` → **200** |

## Limitações honestas

- **Sem browser nesta sandbox**: os viewports 320/360/375/390/430/768/1024/1280/1440 não puderam ser testados ao vivo; a responsividade foi verificada por auditoria estática + testes-contrato (classes/ARIA/destinos). Validação real em browser continua pendente.
- Meta de XP no objetivo diário: heurística rotulada (`dailyGoalMinutes × 2`).
- README continua com "350 testes" (desatualizado; reportado).

---

# LUMIO ENGLISH — APP TRANSFORMATION MASTER PLAN — 1 dez 2026

Branch: `arena/30dacc5a-project-personal-language-lear` (base `53ee2b9`, pós-merge #45). Nada foi commitado; merge nunca sem autorização. Produção **não** alterada; sem novas dependências.

## Arquitetura descoberta (FASE 1)

Next.js 15 (App Router, 100% estático) + AppProvider/IndexedDB local-first; service worker (`public/sw.js` + `offline.html` + `sw-classifier`); PWA completo (manifest standalone, ícones 192/512/SVG/apple-touch, theme `#7C3AED`, bg `#1E1B23` idêntico à splash); auth real opcional (Neon Auth — sign-in/sign-up/sign-out; 503 → estado "conta indisponível" honesto); onboarding completo (Nori, draft persistido em IndexedDB via `saveOnboardingDraft`, back navigation, validação, progress); splash real (fecha no `ready` ou teto de 6s); conclusão atómica de lições com XP anti-duplicado; SRS próprio; sync opcional.

## O que MUDOU (FASE 2 — entrada da app)

- Nova rota **`/welcome`** (`app/welcome/page.tsx`): porta de entrada de primeira utilização (renderiza o `WelcomeScreen` existente).
- **`/` deixou de ser montra de boas-vindas**: sem perfil concluído → `router.replace('/welcome')`; com perfil → dashboard (intacto).
- **`/welcome` com perfil concluído → redireciona para `/`** (nunca reinicia a primeira experiência).
- `AppShell`: `entryPaths` agora `{/welcome, /onboarding, /entrar}`; efeito de redirect unificado (needsSetup → `/welcome`; onboarded@welcome → `/`); skip-link e sem chrome de app mantidos nas telas de entrada; `routeTitles` inclui `/welcome`.
- Links "Configurar agora" / "Voltar à app" / "Ir para o percurso" continuam válidos e adaptativos (`/` resolve o estado certo em ambos os casos).
- **Sem página de marketing**: nunca existiu; não foi criada. `/welcome` é a entrada da app.
- Rotas públicas de partilha (`/`, `/learn`, `/lesson/[id]`, `/review`, …) **não mudaram**; adicionada apenas `/welcome`.
- `start_url` do manifest mantém `/` (adaptativo: decide em runtime entre dashboard e `/welcome`).

## FASES já cumpridas pelo produto existente (verificado)

- **FASE 3** — Splash real (não é temporizador fixo; teto 6s; ecrã de recuperação se o armazenamento falhar); sessão de lição restaurada (sessões + sessionStorage, testado); erro de inicialização com ação de recuperação.
- **FASE 4** — Onboarding: boas-vindas → Nori → língua → nível → objetivo → meta diária → preparação → app; progresso visível, voltar atrás, validação, draft persistido entre refresh; nunca reclama personalização que não existe; skip para quem concluiu; sem registo obrigatório.
- **FASE 6** — Conclusão atómica, XP exatamente uma vez, recuperação de sessão interrompida, falha de gravação sem sucesso falso, SRS próprio sem duplicação, sync CAS (testes existentes).
- **FASE 7** — Conta Neon Auth real (sign-in/sign-up/sign-out); sem conta, app local funciona; `/entrar` honesto quando 503; **não** existe "recuperar palavra-passe" na UI (não verificado contra o projeto Neon — não apresentado como funcional; pendente de decisão de produto). Export/import de dados removido da UI por decisão anterior (backup em `lib/backup.ts` existe, com testes; UI não re-adicionada sem autorização).
- **FASE 8/9** — PWA instalável verificado por inspeção (manifest/ícones/SW/offline.html); offline testado anteriormente (lição concluída sem rede); update da PWA nunca recarrega a meio de uma lição (PwaManager, com consentimento).
- **FASE 5/10** — Shell mobile-first (bottom nav 5 destinos com safe-area, pb-28 no main), sidebar desktop, seleção→confirmação nos exercícios, motion tokens + reduced-motion.

## Testes efetivamente executados

| Gate | Resultado |
|---|---|
| `npm run typecheck` | ✔ |
| `npm run lint` | ✔ 0 warnings |
| `npm test` | **434/434** (72 ficheiros) — 3 testes novos/ajustados para a arquitetura `/`→`/welcome` (entry-flow, onboarding-gate, storage-issue, a11y) |
| `npm run build` | ✔ 17 rotas (`/welcome` nova) |
| Smoke (`npm start -p 3102`) | `/` e `/welcome` → 200 |

## Limitações honestas

- **Sem browser nesta sandbox**: 320–1440 não testados ao vivo; validação por testes-contrato e auditoria estática.
- Lighthouse/CWV não medidos; produção inalcançável a partir daqui.
- "Recuperar palavra-passe" não implementado (precisa verificação/decisão de produto contra o Neon Auth) — não simulado.
- README mantém "350 testes" (desatualizado; reportado).

---

# PHASE 2 — CORE APP EXPERIENCE & RELIABILITY — 1 dez 2026

Branch: `arena/719959c1-project-personal-language-lear` (base `793b81b`, pós-merge #46). Nada deployado; merge só com autorização. Sem novas dependências; produção intocada.

## Método

Auditoria estática da jornada completa (primeiro arranque → welcome/onboarding → dashboard → percurso → lição → conclusão → retorno; reabertura como returning user) com leitura de rotas, shell, contexto, persistência (IndexedDB, kv, sessões), segurança (service worker) e testes (72 ficheiros antes das alterações). Esta sandbox **não tem browser**: viewports reais (320/375/390/430/tablet/desktop) e Lighthouse/CWV **não medidos** — não declarados como feitos.

## O que já existia (preservado, não refeito)

- Splash real com teto de 6s, redução de movimento e ecrã de recuperação em falha de armazenamento; IndexedDB lido antes de rotear.
- Onboarding completo com draft persistido entre refresh, voltar sem perder respostas, validação, conclusão atómica; returning users não repetem onboarding (gates em AppShell, testes onboarding-gate/entry-flow).
- Dupla porta de entrada pós-#46: `/welcome` (1.ª utilização) e `/` adaptativo (dashboard ou redirect); `/onboarding` e `/entrar` acessíveis.
- Recuperação de sessão de lição (snapshot validado, TTL 24h, invariante índice=respostas; testada), conclusão atómica com XP exatamente uma vez, atomicidade completion+vocabulário.
- Falhas de persistência visíveis (ecrã "Não conseguimos guardar a lição", "Tentar novamente"; entradas perdidas com aviso não bloqueante).
- Navegação inferior com safe-area + `pb-28` no main; sidebar lg; skip-link; títulos por rota.
- PWA: manifest standalone (start_url `/`), ícones reais, SW network-first/cache-first com `offline.html`, update nunca recarrega a meio de lição.
- 14 rotas fazem smoke 200 (`/`, `/welcome`, `/entrar`, `/onboarding`, `/learn`, `/lesson/greetings`, `/review`, `/practice`, `/progress`, `/settings`, `/vocabulary`, `/mistakes`, `/exames`, `/tutor`).

## O que foi efetivamente alterado

1. **Modo focado durante lições** (`components/AppShell.tsx`): em `/lesson/*` deixam de aparecer sidebar, seletor de língua (desktop e mobile) e navegação inferior; `main` passa a `pb-10` sem `pb-28`; header (logo, streak, XP, avatar) mantém-se; skip-link e `<main id="conteudo-principal">` mantidos. Elimina toques acidentais que abandonavam a lição a meio (a sessão continua recuperável de qualquer forma).
2. **`routeTitles`**: adicionada a rota `/mistakes` ("Erros — Lumio") — antes caía no título por omissão.
3. **`app/manifest.ts`**: comentário alinhado (redirect de arranque é para `/welcome`, não "onboarding").
4. **Teste novo** `tests/focused-lesson.test.tsx` (2 casos): lição sem chrome de navegação; `/learn` com chrome completo.

Nenhuma segunda fonte de verdade; nenhuma alteração de schema; `lib/db.ts` intocado.

## Gates (nesta branch)

| Gate | Resultado |
|---|---|
| `tsc --noEmit` | ✔ |
| `next lint` | ✔ 0 warnings |
| `npm test` (base) | **434 passed** |
| `npm test` (após alterações) | 436/436 em **4 corridas completas consecutivas** |
| 1 falha pontual numa de 5 corridas | teste não identificado (log não capturado); 4 corridas completas seguintes verdes e testes de fluxo de lição 5/5 em isolamento — tratado como intermitente/ambiente, **não escondido** |
| `npm run build` | ✔ (17 rotas) |
| Smoke `npm start -p 3103` | 14/14 rotas → 200 |

## Limitações honestas

- Viewports reais não testados; CWV/Lighthouse não medidos.
- Offline completo não declarado: SW inspecionado e offline anterior documentado, mas sem testes reais de rede nesta sandbox; sincronização/offline conquistados **por verificação**, não por afirmação.
- Firefox/Safari não testados; 1 intermitência não reproduzida registada acima.
- `README.md` ainda diz "350 testes" (desatualizado; reportado, não alterado nesta fase).

---

# PHASE 8/9 — OFFLINE-FIRST VERIFICADO (estático + testes) — 1 dez 2026

Branch: `arena/d4f0e35f-project-personal-language-lear` (base `8f40610`, pós-merge #47). Sandbox sem browser e sem emulação de rede desligada — o offline **não foi medido em dispositivo real**; o que segue é verificado ou explicitamente não-verificado.

## O que estava errado (e foi corrigido)

1. **Pré-cache obrigatório desatualizado**: `MANDATORY_PRECACHE_URLS` não incluía as portas de entrada atuais — um utilizador offline de primeira utilização caía no `offline.html`. Adicionadas `/welcome` e `/entrar` (rotas reais e estáticas).
2. **CACHE_VERSION** incrementado para **`v2`**: caches `lumio-*-v1` são apagadas na ativação (comportamento já implementado e testado). Nenhum asset servido de forma incompatível a partir de cache antiga.
3. **Teste `review-flow` intermitente**: as asserções liam o estado do contexto de forma síncrona após a UI aparecer; a escrita em IndexedDB segue por promise. Passaram a esperar a confirmação (`waitFor`) **sem enfraquecer expectativas**. 5/5 isoladas; 9 suítes completas consecutivas verdes após a correção.

## O que foi acrescentado (verificável sem browser)

- **Teste novo** `tests/pwa-offline-contract.test.ts` (8 casos): todas as URLs do pré-cache mapeiam para rota/ficheiro real (obrigatórias e opcionais); portas de entrada no pré-cache; `offline.html` autocontido e em pt-PT (sem rede); versão de cache coerente; `OFFLINE_URL` e `/` no pré-cache; SW carrega o classificador; ícones do manifest existem.
- Suíte SW existente **16/16** verde com o novo versionamento.

## Verificação efetivamente executada

| Gate | Resultado |
|---|---|
| `tsc --noEmit` / `next lint` | ✔ / ✔ 0 warnings |
| `npm test` — 6 corridas completas antes; 1 intermitência em review-flow, corrigida; **9 corridas completas verdes** depois | **444/444** |
| `npm run build` | ✔ 17 rotas |
| Smoke `npm start -p 3104` | `/`, `/welcome`, `/entrar`, `/sw.js`, `/sw-classifier.js`, `/offline.html`, `/manifest.webmanifest`, ícones/imagens → **200 com content-type correto** |
| SW por inspeção | install sem skipWaiting automático; activate limpa `lumio-*` antigas; fetch: `/_next/static` cache-first, navegação network-first com fallback a cache e por fim `/offline.html`; `/api/*` sempre network-only (503 JSON claro offline) e nunca quente em cache; outra origem não intersetada; SW não toca em IndexedDB/localStorage |
| IndexedDB como fonte de verdade; nada do conteúdo do utilizador é cacheado pelo SW (apenas respostas HTTP) | verificado por leitura |

## NÃO verificado (por falta de meio — não declarado como feito)

- Larguras reais 320/375/390/430/tablet/desktop, instalação real da PWA, Lighthouse/CWV.
- Offline com rede efetivamente desligada em browser real (primeiro lançamento, refresh a meio de exercício, conclusão de lição sem rede, reconexão sem duplicação). O contrato e os mocks cobrem a lógica; a experiência real continua por medir.
- Firefox/Safari.

## Seguimento PHASE 8/9 — CI "Testes" vermelho (1 dez 2026, mesma branch pós-merge de tentativa)

A CI falhou no passo "Testes" (logs remotos indisponíveis a partir da sandbox). Investigação local + execução repetida:

1. Causa-raiz sistémica identificada: os botões de confirmação dos exercícios (**Verificar resposta**, **Verificar frase**, **Verificar associações**) e dos cartões de revisão (**Verificar**) começam `disabled` e só ativam quando a seleção/input está cometida no React. Os testes clicavam a seguir à seleção no mesmo instante; sob carga (2 vCPUs na CI) o clique chegava ao botão ainda desativado → no-op → timeout à procura do feedback. **Não era regressão de produto.**
2. Correção de fundo (sem enfraquecer expectativas):
   - Novo helper `tests/interaction.ts` — `waitForButtonEnabled(nome)`: espera exata pela condição que o aluno vê (botão ativo).
   - Aplicado a todos os sites de confirmação (lesson-flow, lesson-session, lesson-attempt-failure, persistence-failure, listening-degradation, mistakes-flow, motion-experience, multiple-choice-options, review-flow).
   - `tests/setup.ts` define `asyncUtilTimeout: 8000` para findBy*/waitFor (janela realista para CI; asserções continuam estritas).
   - Callbacks de teste ajustados para `async` onde passaram a esperar (mistakes-flow, multiple-choice-options).
3. Verificação: **4 corridas completas consecutivas verdes (444/444)** após a correção; typecheck ✔; lint ✔ 0 warnings.

Nota honesta: não sendo possível ler os logs da CI desta vez, fica registado que a falha anterior era da mesma classe (timeout por corrida); após as correções sistémicas, a suíte passou 4× completa em local. Se a CI falhar de novo, o nome do teste será capturado e tratado.
---

# Expansão para ≥50 lições por pacote — 26 nov 2026

## O que mudou

Todos os 10 `LanguageId` ficaram com **pelo menos 50 lições**, escritas de raiz em português europeu e ligadas ao catálogo (`lib/content/index.ts`):

| Pacote | Antes | Depois |
| --- | --- | --- |
| en | 17 | 53 |
| es | 3 | 52 |
| nl | 2 | 51 |
| fr | 2 | 51 |
| de | 2 | 52 |
| it | 2 | 52 |
| sv | 2 | 52 |
| nb | 2 | 52 |
| javascript | 4 | 57 |
| python | 4 | 50 |

Total: **522 lições** no catálogo (inventário final impresso pelo teste de contagem: en 53 · es 52 · nl 51 · fr 51 · de 52 · it 52 · sv 52 · nb 52 · javascript 57 · python 50), incluindo os exames de simulado.

## Arquitetura do conteúdo novo

- Cada pack de língua/código tem um ficheiro `lib/content/<lang>-expanded.ts` próprio, com lições em que o **alvo** usa a língua do pack e as **glosses e explicações** estão em português europeu. Nenhum conteúdo existente foi copiado.
- Todas as lições usam as fábricas de `lib/content/builders.ts` (`createLesson`, `v`, `mc`, `fill`, `match`, `read`, `translate`, `word`, `dialogue`, `listen`) e passam no contrato de `validateLessons` (ids únicos, ≥4 vocabulário, ≥6 exercícios, opções MC únicas após normalização, palavra-ordenada com multiset exato de chips e tokens, `correctIndex` válido, explicações não vazias, matching ≥3 pares).

## Ordenação do percurso

Com conteúdo novo em A1/A2/B1 e os exames de simulado em A2, a ordem de montagem dos packs passou a ser normalizada em `orderPack` (estável, por nível `A1→A2→B1` / `L1→L2→L3`), com os simulados **sempre no fim** do pack. O percurso (`buildJourney`) volta a mostrar uma única unidade por nível — `A1 · Bases → A2 · Elementar → B1 · Intermédio → Provas e checkpoints` no inglês — e os testes de percurso em `tests/journey*.test.*` e `tests/learn-path.test.tsx` passam sem alterações de expectativas.

## Verificação

- `npx tsc --noEmit` — limpo.
- `npx eslint app components lib tests` — 0 erros; só avisos pré-existentes (`tests/review-flow.test.tsx`).
- `npx vitest run` — **75 ficheiros / 445 testes passam**.
- `tests/content-expansion.test.ts`: "cada pacote tem pelo menos 50 lições" passou a asserir `>= 50` (antes `toBe(17)` só para o inglês).
- Ficheiros temporários de contagem (`tests/_count.test.ts`, `tests/_js-count.test.ts`) removidos.

## Limites honestos

- O conteúdo novo ainda não foi aberto numa sessão de browser (lição a lição) como no dia 26 nov; a cobertura mecânica (contrato + percurso + a11y existente) passou, mas uma passagem de QA humana no browser continua recomendada para as lições novas.
- A produção (`lumio-english.vercel.app`) **não** foi tocada — este trabalho vive apenas no branch `arena/bd6cc3aa-project-personal-language-lear` e aguarda revisão/merge.
