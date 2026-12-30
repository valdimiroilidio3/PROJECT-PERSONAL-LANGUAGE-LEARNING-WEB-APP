# Avatar Engine 2.0 — auditoria inicial

Esta auditoria descreve o código existente, não uma implementação concluída do motor 2.0.

## Personagens e formatos

- `components/Mascot.tsx` apresenta a loba Nori. `lib/mascot-scenarios.ts` enumera 55 cenários; `public/images/mascote/` contém 55 WebP animados, 55 WebP estáticos e um PNG de recurso. São imagens quadradas 256 × 256, pré-renderizadas, não modelos com partes independentes em runtime. Os movimentos e expressões são partilhados entre cenários; os nomes não garantem 55 atuações distintas. Os originais 4K foram entregues separadamente e não são necessários à app.
- `components/Avatar.tsx` apresenta iniciais do nome ou a Nori como recurso. Não existe uma seleção de personagem de perfil identificada no código auditado.
- `lib/tutor/characters.ts` define personagens textuais do tutor com nome, papel e emoji; `app/tutor/page.tsx` apresenta esses emoji. Não foram encontrados retratos ou animações próprios dessas personagens. Não substituir todas pela Nori, pois representam pessoas diferentes.
- As oito ilustrações JPG `public/images/nori-{garden,journey,league,learn,lesson,practice,progress,review}.jpg` são cenas antigas de Nori, distintas do lobo atual. Aparecem em conteúdo, estados vazios ou metadata; trocar por um lobo isolado mudaria a composição e pode perder informação da cena.
- `public/offline.html` contém SVG inline do antigo robô; ícones do site e manifest têm variantes SVG/PNG/ICO do lobo. Esses ícones não são personagens animadas. O diretório `assets/` contém materiais originais e ZIPs entregues separadamente, fora do conjunto de assets necessários ao site.
- Não foram identificados assets Lottie, Rive ou spritesheets no diretório público. Framer Motion já está instalado e é usado em transições de interface; a mascote usa troca de WebP e não tem rig em runtime.

## Pontos de utilização

| Contexto | Implementação verificada |
| --- | --- |
| Boas-vindas e onboarding | `WelcomeScreen`, `onboarding/NoriIntro`, `onboarding/PrepareStep`, `app/onboarding/page.tsx`: Nori e reações de preparação/erro. |
| Navegação, perfil e carregamento | `AppShell`, `Avatar`, `app/settings/page.tsx`: imagem pequena ou iniciais; carregamento/erro usam Nori. |
| Início, exercícios e resultado de lição | `LessonPlayer`: saudação, cenário por tipo de exercício, reação à classificação e resumo após `completeLesson`. Ilustração JPG também no início. |
| Revisão e vocabulário | `app/review/page.tsx` usa Nori em revisão e resumo e JPG em estado vazio; `app/vocabulary/page.tsx` usa JPG em estado vazio. |
| Percurso, início e progresso | `HomeJourney`, `JourneyPath`, `app/page.tsx`, `app/learn/page.tsx`, `app/progress/page.tsx`: Nori em cartões/percurso; JPGs adicionais no início e percurso. |
| Prática e tutor | `app/practice/page.tsx` usa JPG de cena; `app/tutor/page.tsx` usa emoji das personagens textuais. |
| Offline e partilha | SVG do robô em `public/offline.html`; JPG de jornada em `app/layout.tsx` para Open Graph. |

## Eventos e limitações

- Em `LessonPlayer`, a reação correta/incorreta surge após `gradeExercise`/`gradeText` e antes da persistência assíncrona da tentativa. O resumo só aparece após `completeLesson` resolver; não transformar cliques em confirmação de gravação. O fluxo também distingue falhas de tentativa de falha de conclusão.
- A página de revisão apresenta resultado de acordo com a precisão. A página de progresso usa uma animação de evolução decorativa, não uma prova de subida de nível. O cálculo de sequência em `lib/streak.ts` não constitui por si só um evento confirmado a celebrar. Não foram identificados eventos fiáveis ligados à mascote para subida de nível ou atualização de sequência.
- `Mascot` escolhe cenário e movimento por props, espera a saída da splash, respeita movimento reduzido e tem fallback WebP estático/PNG. Não existe ainda máquina de estados com prioridades, interrupções, duração, callback de conclusão ou regressão explícita a idle. WebP pré-renderizado não permite sincronizar olhar, mãos e boca de forma independente.
- As imagens existentes podem servir de fallback e para reações contextuais curtas. Não provam qualidade 2.5D/3D consistente, animações individuais para todas as personagens, piscar natural variável, nem enquadramento seguro em todos os ecrãs. É necessário criar ou adaptar assets apropriados antes de prometer esses resultados.
- As ilustrações de cena e os emoji do tutor devem ser avaliados individualmente; uma substituição automática causaria inconsistência ou perda de identidade. As variantes busto/meio corpo só fazem sentido com assets próprios e margens verificadas.

## Verificação pendente por fase

1. Comparar visualmente os assets e medir margens em ecrãs móveis e desktop, incluindo cenas, tutor e estados de erro; conservar capturas anterior/posterior.
2. Definir uma linguagem visual comum e produzir assets originais compatíveis; verificar animação articulada real e espaço para membros, sem deformar.
3. Implementar estados e interrupções com eventos únicos, duração e fallback, sem bibliotecas duplicadas; testar visibilidade, movimento reduzido e falhas.
4. Ligar apenas a eventos reais, com testes de sucesso, falha, repetição e persistência.
5. Validar responsividade, consola e desempenho em browsers reais. Até essas verificações, os critérios de aceitação completos não estão cumpridos.
