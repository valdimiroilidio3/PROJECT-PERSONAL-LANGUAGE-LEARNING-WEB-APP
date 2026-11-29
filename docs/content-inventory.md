# Inventário de exercícios `listening` e `sentence` (Lumio English)

Data: 2026-11-29 · Fonte: `lib/content/*.ts` (módulo carregado e validado em load-time) · Verificação: `lib/scoring.ts` (`normalizeAnswer`, `isExerciseCorrect`) · Cobertura estrutural: `tests/content-coverage.test.ts`.

## Como ler os ratings

- **OK** — verificado por leitura direta (enunciado ↔ áudio/resposta ↔ explicação consistentes; sem duplicados; índice válido; grading confirma o conteúdo).
- **OK (variante de contrato)** — respostas alternativas ilegítimas encontradas e REMOVIDAS nesta entrega; ver “Alterações aplicadas”.
- **PENDENTE HUMANA** — aceitável, mas requer decisão de um(a) professor(a)/nativo(a); não foi alterado por não ser inequivocamente errado.

## `listening` (21 exercícios)

Áudio é **sintetizado no dispositivo** via Web Speech API (`components/Speech.tsx` → `lib/speech.ts`, `speechSynthesisSupported()`). **Não há ficheiros de áudio nem serviços pagos** — a validade depende (a) do texto (`audioText`, verificado) e (b) da disponibilidade da síntese no dispositivo (ver QA mobile). Quando a síntese não existe, `SpeakControl` devolve `null`: o aluno fica sem pista auditiva — limitação documentada, listada no QA como bloqueante de verificação.

| ID | Idioma | Questão | Formato | Rating |
|---|---|---|---|---|
| en/greetings-e6 | EN | O que ouviste? | A (transcrição) | OK |
| en/numbers-time-e3 | EN | A que horas sai o comboio? | B (conversão “quarter past nine”→9:15) | OK (revisão textual) |
| en/food-drinks-e2 | EN | O que a pessoa pediu? | B | OK |
| en/cafe-e6 | EN | O que o empregado perguntou? | B (opções em PT) | OK |
| en/directions-e1 | EN | O que deves fazer primeiro? | B | OK |
| en/travel-e4 | EN | De que plataforma sai o comboio? | B | OK (option[1] = correta) |
| en/plans-e4 | EN | Qual é o plano? | B | OK (option[1] = correta) |
| en/en-formal-email-e7 | EN | O que confirma a mensagem? | B | OK |
| es/es-saludos-e6 | ES | O que ouviste? | A | OK |
| es/es-comida-e2 | ES | O que a pessoa pediu? | B | OK |
| es/es-exam-avisos-e7 | ES | De que via sai o comboio? | B | OK |
| nl/nl-begroetingen-e6 | NL | O que ouviste? | A | OK |
| nl/nl-exam-omroepen-e1 | NL | De que via parte o comboio? | B | OK |
| fr/fr-salutations-e6 | FR | O que ouviste? | A | OK |
| fr/fr-restaurant-e5 | FR | O que a pessoa pediu? | B | OK |
| fr/fr-exam-annonces-e1 | FR | De quanto é o atraso do voo? | B | OK |
| de/de-begruessungen-e6 | DE | O que ouviste? | A | OK |
| de/de-einkauf-e6 | DE | O que a assistente perguntou? | B (option[1] = correta) | OK |
| de/de-exam-durchsagen-e1 | DE | Quanto atrasa o comboio? | B | OK |
| it/it-saluti-e6 | IT | O que ouviste? | A | OK |
| it/it-exam-annunci-e1 | IT | Quanto atrasa o comboio? | B | OK |

Formato A (opções = transcrição exata): 6. Formato B (compreensão com conversão/parafráse): 15. Em todos: opções únicas normalizadas, `correctIndex` válido, explicação preenchida (garantido em CI), explicação consistente com o áudio (verificado manualmente por leitor). **Nenhum item requer revisão humana pendente.** Ausência de `listening` em 9/17 lições EN é decisão de inventário (ouvir ≠ copiar opções em lições de produção), documentada — novas frases exigirão revisão pedagógica, não inventário automático.

## `sentence` (17 exercícios)

Grading: `isExerciseCorrect` com `normalizeAnswer` (case/acentuação/pontuação/apóstrofos ignorados). Pontuação nunca decide acertos; ordem das palavras decide.

| ID | Idioma | Prompt | Respostas aceites (estado atual) | Rating |
|---|---|---|---|---|
| en/food-drinks-e6 | EN | Pedir água (educada) | Can I have some water? · Can I have water? | OK (corrigido) |
| en/cafe-e3 | EN | Pedir chá (educada) | I’ll have tea, please · I will have tea, please · I have tea | OK + **PENDENTE HUMANA**: `I have tea` (ambíguo: afirmação geral vs. pedido) |
| en/shopping-e6 | EN | Perguntar por tamanho maior | Do you have a bigger size? | OK (corrigido) |
| en/travel-e3 | EN | Bilhete simples p/ Lisboa | A single ticket to Lisbon, please | OK (corrigido) |
| en/past-experiences-e6 | EN | Algo comprado ontem | I bought a book yesterday | OK (corrigido) |
| en/health-e4 | EN | Dizer que a cabeça dói | My head hurts | OK (corrigido) |
| en/small-talk-e3 | EN | Dizer que está ocupado | I’m busy today · I am busy today | OK (corrigido) |
| en/plans-e3 | EN | Dizer que vai ligar amanhã | I will call you tomorrow | OK (corrigido) |
| en/opinions-e3 | EN | Opinião com razão | I think it is useful because it saves time | OK (corrigido) |
| en/interview-e4 | EN | Ponto forte | My main strength is communication | OK (corrigido) |
| es/es-comida-e6 | ES | Pedido educado | Quiero agua, por favor · Quiero un vaso de agua | OK |
| nl/nl-eten-e7 | NL | Pedido educado | Ik wil water, alsjeblieft · Een glas water, alsjeblieft | OK |
| nl/nl-winkelen-e7 | NL | Pedir para experimentar | Kan ik dit proberen? · Ik wil dit proberen. | OK |
| javascript/js-funcoes-e5 | JS | Função ola(nome) | 2 variantes equivalentes (espaços) | OK (limitado)* |
| javascript/js-arrays-e6 | JS | nomes.map maiúsculas | arrow · function() — equivalentes | OK (limitado)* |
| python/py-condicoes-e5 | PY | Condição idade > 17 | com e sem “:” final | OK |
| python/py-ciclos-e6 | PY | Ciclo for + print | corpo na mesma linha · indentado (\n) | OK |

\* Em código, a normalização ignora pontuação/espaços: `=` vs `==` **não** é distinguido — limitação de desenho do grading textual para código, documentada (não é defeito de dados; exige verificação semântica que a app não faz, por desenho, sem inventar avaliador).

### Alterações aplicadas nesta entrega (e porquê — justificável pelo próprio enunciado/explicação do exercício)

Removidas respostas **gramaticalmente erradas ou contraditórias** que eram aceites como corretas:

- en/food-drinks-e6 — `I want water` (não é **educada**; enunciado exige educação).
- en/cafe-e3 — `Tea please me` (sem sentido).
- en/shopping-e6 — `You have bigger size?`, `Have a bigger size?` (faltam auxiliar/sujeito; lição ensina `Do you have…`).
- en/travel-e3 — `One ticket Lisbon`, `I want single ticket` (telegráfico/incompleto contra o enunciado “frase completa”).
- en/past-experiences-e6 — `I buyed a book yesterday` (irregular: **bought**), `I have bought a book yesterday` (present perfect com “yesterday”).
- en/health-e4 — `My head hurt` (sem -s no presente), `I hurt my head yesterday` (pretérito ≠ enunciado “dói” no presente).
- en/small-talk-e3 — `I busy today` (sem verbo), substituído `I am busy today thanks` por `I am busy today`.
- en/plans-e3 — `I will to call you tomorrow` (depois de “will” não vai “to” — a própria explicação diz isso), `I am call tomorrow`.
- en/opinions-e3 — `I think is useful…`, `I think it useful…` (falta oração, contra a própria explicação).
- en/interview-e4 — `My main strength communication` (falta “is”), `I am strong main` (ordem inválida).

Acrescentada variante legítima de contracção: en/cafe-e3 — `I will have tea, please` (= “I’ll have…”). Nenhuma resposta pedagogicamente correta foi removida.

### Pendências de revisão humana (não bloqueiam)

1. **en/cafe-e3** — manter `I have tea`? Decide um professor: pode ser aceite como resposta curta aceitável ou eliminada por ambiguidade.
2. **Contracções noutros itens** — foram normalizadas para as formas ≠ contracção/exacção; não foi exaustivamente verificada cada contracção imaginável — decisão do autor do conteúdo.
3. **Validação com falantes nativos** — ES/NL/FR/DE/IT foram lidos por mim (revisão textual); conferir com nativos continua recomendado.
