# Lumio — auditoria e plano de transformação

## Linha de base (antes de alterar código)

- Next.js 15 App Router, React 19, TypeScript, npm (`package-lock.json`), Tailwind, Framer Motion e IndexedDB; autenticação Neon Auth e snapshot PostgreSQL opcionais. `DESIGN_SYSTEM.md`, `components/ui.tsx`, tokens Tailwind e CSS global são a base visual existente.
- Rotas: entrada/onboarding, início, aprender, lição, prática, revisão, erros, vocabulário, tutor, simulados, progresso, perfil e definições; APIs de autenticação, tutor e snapshot. `components/AppContext.tsx` coordena dados, `lib/db.ts` gere IndexedDB, `lib/content/*` e `lib/types.ts` definem currículo/tipos. `lib/db.ts` contém migração IndexedDB v1→v2; a API cria `lumio_snapshot` se necessário. Não foi aplicada qualquer migração remota.
- Testes antes de alterações: 98 ficheiros, 551 testes passaram em execução serial. Build de produção passou. As primeiras execuções simultâneas de testes e build ultrapassaram 180 s sob contenção de recursos; a repetição serial passou. Os testes axe em jsdom emitem avisos de canvas não implementado e não substituem inspeção visual/contraste no browser.
- A auditoria baseia-se em leitura de código e testes automatizados, não em testes visuais de dispositivos ou numa conta/Neon de produção. As afirmações abaixo não garantem funcionamento em produção.

## Inventário e riscos

| Área | Estado observado e limitações |
| --- | --- |
| Navegação | Rotas existentes e navegação móvel/desktop; a barra móvel atual usa Início, Aprender, Revisão, Vocabulário e Progresso. Tutor e prática são acessíveis por outros caminhos; não corresponde às cinco categorias propostas. O pedido anterior do utilizador mantém a página inicial apenas com o percurso: não alterar sem nova autorização. |
| Percurso/conteúdo | Lições e objetivos existentes, incluindo inglês A1–C1; não existe evidência de validação curricular completa, critérios de domínio ou correspondência formal CEFR. Há 54 lições de inglês. Contextos de história das 50 últimas são por tema/tipo, não histórias individuais verificadas. |
| Exercícios | Tipos existentes em `lib/types.ts` e avaliação local em `lib/scoring.ts`; há respostas alternativas e tolerância limitada. Nem todos os tipos pedidos têm implementação distinta; avaliação não é autoritativa no servidor. |
| Conclusões | `commitCompletion` usa transação IndexedDB e identidade idioma/lição, com proteção contra repetição local; não é prova contra manipulação do cliente ou atribuição independente em dispositivos offline. XP de revisão/prática resulta de tentativas locais e requer auditoria anti-farming. |
| Sincronização | Snapshot por utilizador autenticado, reconciliação e escrita condicional existentes. **Defeito crítico confirmado por leitura:** após GET 404, um PUT sem versão usa UPSERT incondicional; dois dispositivos podem ambos ler vazio e o segundo apagar silenciosamente os dados do primeiro. Um timestamp inválido também cai nessa via. O cursor temporal atual usa tolerância de 2 ms e não é versão estritamente monotónica; ainda exige desenho/migração seguros. |
| Segurança de dados | Snapshot validado quanto à estrutura, mas XP, resultados e conclusões são fornecidos pelo cliente. A API não comprova tentativas nem calcula pontuação; não existe garantia de integridade competitiva. Necessita protocolo de eventos/avaliação no servidor, com compatibilidade offline e migração planeada. |
| Vocabulário | Repetição espaçada, datas, contagens e histórico limitados já existem. Familiaridade e número de acertos não distinguem reconhecimento de evocação/contexto; domínio não representa uma prova completa de conhecimento. |
| Tutor/voz | Tutor offline e modos opcionais externos; chave apenas no servidor, validação de pedidos e limitação em memória. Limite por processo não garante limite distribuído nem controlo de custos, e texto gerado não é referência gramatical validada. Voz depende de capacidades do browser e das regras de privacidade documentadas; sem prova de avaliação de pronúncia. |
| Offline | Service worker, armazenamento local e UI de erro existem; funcionamento real por navegador/rede e sincronização pendente requerem ensaio manual. Fallback de memória não é durável. |
| Backup | Validação e substituição transacional local existem; importação continua a confiar nos valores semânticos aceites. |
| Métricas | Métricas locais de atividade/progresso existem; não há prova de instrumentação validada de retenção, custos ou avaliação comparável de aprendizagem. |
| Estados, acessibilidade e design | Componentes, foco e movimento reduzido existem; testes axe são parciais. WCAG 2.2 AA, teclado, contraste real, teclado virtual e ecrãs móveis/desktop continuam por inspecionar manualmente. |

## Plano sequencial e critérios

1. **Linha de base e auditoria:** inventariar arquitetura, riscos, testes/build e dependências; não alterar dados ou migrar. Concluída quanto à inspeção estática e linha de base, com limitações acima.
2. **Integridade:** corrigir primeiro a corrida de criação de snapshot, rejeitar cursores inválidos e permitir recuperação por reconciliação; testar primeiro upload simultâneo, erro e ausência de perda. Tornar a revisão temporal monotónica nas novas escritas; em seguida conceber XP autoritativo, sem prometer compatibilidade offline antes de existir protocolo transacional testado.
3. **Navegação e exercícios:** depois de estabilizar dados, validar IA/foco/redução de movimento e testar em móvel/desktop; manter rotas, progresso e a instrução anterior de início apenas com o percurso. Qualquer alteração de formato de conteúdo requer confirmação prévia.
4. **Currículo e SRS:** inventariar e validar objetivos, respostas e evidência pedagógica antes de acrescentar conteúdo; distinguir reconhecimento de evocação. Não declarar certificação.
5. **Tutor e fala:** contexto curricular minimizado, limites distribuídos e validação de saída; fallback offline e consentimento para qualquer envio de áudio. Documentar fornecedores/custos.
6. **Gamificação, métricas e offline:** recompensas idempotentes e auditáveis, métricas com privacidade/consentimento, estados de sincronização verificáveis e testes reais em rede lenta e browsers.

Após cada fase: testes relevantes, build de produção e revisão visual móvel/desktop quando disponível; documentar falhas, sem afirmar cobertura visual não executada. Não há autorização para merge ou publicação nesta tarefa.

## Primeira correção de integridade (fase 2, parcial)

A leitura inicial já não converte erros de rede ou autorização numa nuvem vazia: mostra o erro e conserva os dados locais. O primeiro PUT só cria quando a linha não existe; uma criação concorrente recebe 409 e indica ao utilizador que tente novamente. Na tentativa seguinte, a app volta a ler e a reconciliar os dados; durante a ativação, deve voltar a tentar ativar a sincronização. Um PUT com versão só atualiza uma linha existente; eliminações entretanto efetuadas não são revertidas por escrita antiga. Cursores inválidos são rejeitados. A comparação passa a usar a precisão em milissegundos exposta pela API, e a próxima versão avança pelo menos um milissegundo por atualização. A implementação não altera a estrutura da tabela nem exige migração.

Verificação após a correção: 58 testes direcionados passaram; typecheck, lint (um aviso preexistente) e build passaram. Na execução completa, 555/556 passaram: `tests/entry-flow.test.tsx` falhou uma asserção de estado após entrada, mas os nove testes do ficheiro passaram na repetição isolada; não se declara a suite completa verde. Testes de SQL usam mocks; não foi feito ensaio concorrente numa base PostgreSQL real. Clientes antigos podem mostrar erro de sincronização e precisam atualizar a app; não há alteração de protocolo para conferir autenticidade das pontuações. Mesmo com revisão monotónica, não se comprova integridade de XP no servidor; não há resolução automática de todos os conflitos nem garantias após eliminação e recriação simultânea por clientes antigos. Fases restantes não estão concluídas.

## Configuração e custos

Variáveis já documentadas no README: `DATABASE_URL`, `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET`, e, opcionalmente, `OLLAMA_BASE_URL`/`OLLAMA_MODEL` ou `OPENAI_COMPATIBLE_BASE_URL`/`OPENAI_COMPATIBLE_MODEL`/`OPENAI_COMPATIBLE_API_KEY`. Base de dados, alojamento e fornecedor externo podem ter custos; não foram ativados novos serviços nem alteradas credenciais.
