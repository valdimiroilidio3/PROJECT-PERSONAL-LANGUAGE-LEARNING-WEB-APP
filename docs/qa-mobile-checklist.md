# Checklist de QA mobile — Lumio English

Data: 2026-11-29 · Âmbito: fluxo principal (Início → Percurso → Lição → Resumo → Revisão/Erros), 44 lições e packs de exame.
Regra de ouro: **nada nesta lista foi executado num dispositivo físico ainda.** O que é automático está indicado com o ficheiro de teste; o resto é manual e está por executar.

## A. Já coberto por testes automatizados (executar `npm test`)

| Área | Verificação | Ficheiro |
|---|---|---|
| Reduced-motion (percurso) | troço novo sem animação de reveal; estático | `tests/journey-motion-reduced.test.tsx` |
| Reduced-motion (conteúdo) | cartão/feedback/corações/barras sem animação | código gated por `useReducedMotion()`; comportamento coberto por `tests/journey-motion*.test.tsx` + build |
| Acessibilidade automática (axe) | Início, /learn, /review, /tutor, /settings, /mistakes (2) | `tests/a11y.test.tsx` |
| Retoma de lição interrompida | continuar/recomeçar, posição e corações reais, dados inválidos descartados | `tests/lesson-session.test.tsx` |
| Conclusão/XP sem duplicados | conclusão dupla, XP único, reload | `tests/lesson-flow.test.tsx` |
| Re-prática de erros | fila pendente determinística, persistência após refresh | `tests/mistakes.test.ts`, `tests/mistakes-flow.test.tsx` |
| Persistência/falha | ecrã de erro, "Tentar novamente" sem duplicar | `tests/persistence-failure.test.tsx` |
| Conteúdo (integridade) | opções únicas, permutação de chips, explanation, vocab único | `tests/content-coverage.test.ts` |

## B. Toque e precisão das áreas interativas (MANUAL — por executar)

1. Num telemóvel Android e num iPhone (Safari e Chrome), abrir https://lumio-english.vercel.app e iniciar uma lição.
2. Tocar cada botão de opção com a ponta do dedo: nenhum toque perdido; nenhuma selecção dupla.
   - Esperado: o botão visível ≥44×44px (opções, chips de ordem, CTA "Verificar", botões X h-11 w-11).
3. Tocar nas opções de `matching` alternadamente (termo → tradução): cada par associa sem exigir mira precisa.
4. Scroll vertical até ao fim da lição: os botões não saem do ecrã; o teclado virtual (perguntas de escrita) não cobre "Verificar resposta".
   - Esperado (A confirmar): input focado mantém-se visível; em iOS pode exigir scroll manual — registar.
5. Em paisagem (tablet): o cartão da lição permanece legível, sem scroll horizontal do body.

## C. Scroll e teclado virtual (MANUAL — por executar)

1. Pergunta de tradução: focar o campo → o teclado abre; escrever uma resposta longa (2 linhas) → a página não salta nem oculta o botão.
2. "Verificar resposta" permanece alcançável sem fechar o teclado (ou o fluxo tolera o fecho com submit via teclado "return").
3. Após responder, limpar resposta/backspace não reinicia a questão.
4. Sair da lição (botão X) e voltar: a lição retoma onde ficou (sessão persistida) sem recarregar — ver secção F.

## D. Contraste e legibilidade (MANUAL — por executar)

1. Texto secundário (`text-muted`, ~#6b6b66 sobre #f7f5ef) em 13px no telemóvel: legível à luz do dia.
2. `sun-ink` sobre `sun-soft` (badges): legível.
3. Feedback de erro vermelho (`danger-soft`/`danger`): legível e distinguível de sucesso sem depender só da cor (há ícone X/Check).
4. Distintivos A/B/C nas opções: contraste suficiente do flash `border-current` em estado desativado.
5. Ecrã externo com alto contraste (Windows HC) — conhecida limitação: a app não tem modo HC; registar comportamento.

## E. Foco visível e navegação por teclado (MANUAL — por executar)

1. Tab por toda a lição: skip-link visível no 1.º Tab; foco 3px ink visível em opções, Chips, CTAs, links.
2. No exercício de escolha, Tab percorre opções; Enter ativa; feedback aparece e o foco passa logicamente (verificar ordem: heading do exercício recebe foco ao avançar).
3. Botão X e "Limpar resposta" alcançáveis por Tab.
4. Leitores de ecrã (VoiceOver/TalkBack): opções anunciadas pelo texto exato; distintivo A/B/C NÃO anunciado; “Exercício X de Y” lido ao avançar; feedback lido via `aria-live="polite"`; XP no resumo lido.
5. Contador de corações lido como “N corações restantes”.

## F. Persistência, interrupção e retoma (MANUAL + automático parcial)

1. Começar lição, responder a 2 questões, **fechar a aba** (sem sair pelo botão). Reabrir a lição:
   - Esperado: cartão “Tens uma sessão por terminar”, posição/corações/erros restaurados; responder ao resto conclui 1 vez só.
2. O mesmo com **refresh** (F5/pull-to-refresh): mesma recuperação.
3. Responder à última questão e fechar ANTES de "Ver resultado": ao reabrir, oferece concluir sem repetir respostas (XP/conclusão uma vez).
4. Modo memória (IndexedDB indisponível): concluir lição → aviso honesto “fica apenas em memória” — sem XP fingido.
5. Repetir lição já concluída: resumo mostra xp = 0 e nota “não atribui XP duplicado”; sem confetti/salto da mascote (xp = 0).
6. (Removido em FASE 9) "Repor progresso" já não existe na interface pública — não há esta opção para verificar. A persistência/recuperação é coberta por `tests/persistence-atomicity.test.ts` e `tests/persistence-failure.test.tsx`.
7. Importar backup/sync: sessões em curso naquele dispositivo mantêm-se.

## G. Conclusão de lições e XP (MANUAL + automático parcial)

1. Concluir lição nova: resumo mostra XP real (contagem animada até ao valor), estrelas = precisão real, unidade abre no percurso se aplicável.
2. Conferir no /progresso: total de XP e nº de conclusões batem certo com o resumo.
3. Ver sessão de re-prática (/mistakes): respostas erradas persistem como tentativas; acertar retira o exercício da fila; XP não aumenta.
4. Conclusão numa lição de exame: histórico de simulado reflete a tentativa.

## H. Movimento reduzido (MANUAL — por executar)

1. Definir `prefers-reduced-motion: reduce` no SO/browser (ou DevTools → Rendering → emulate).
2. Percurso: troço novo aparece sem stroke-drawing; caixa da unidade sem pop; estrelas sem pop.
3. Lição: cartão sem fade-up (aparece direto), painel de feedback sem spring, corações sem escala, barras de competência instantâneas, confete ausente em todas as contagens (animada=0).
4. Resumo com xp = 0: mascote `happy` sem salto; com xp > 0 mas reduced-motion: sem confete rain.
5. Nenhuma animação excede ~1s; nada de atrasos artificiais bloqueando interação.

## Como reportar

Registar dispositivo, SO, browser, passo, esperado vs. observado, e se é bloqueante. Nenhum item da secção B–H foi ainda executado em dispositivo físico — preencher após a sessão de QA.
