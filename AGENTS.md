# Regras verificadas

| Regra | Mecanismo |
| --- | --- |
| Conclusões de outro idioma não desbloqueiam nem alteram recomendações do percurso. | `packCompletions` e `isUnlockedInPack` em `lib/lesson-progress.ts`, usados por `lib/analytics.ts` e `lib/journey.ts`; regressão em `tests/progression.test.ts` e `tests/journey-pack.test.ts`, executadas por `npm test` na CI. |

A identidade histórica sem `languageId` é inglês. Para estado visual de uma unidade, reutiliza as funções de `lib/journey.ts`; para decisões de desbloqueio, usa `isUnlockedInPack` com IDs já filtrados ao pack. Os testes não impedem, por si só, todos os novos consumidores de ignorarem o filtro.
