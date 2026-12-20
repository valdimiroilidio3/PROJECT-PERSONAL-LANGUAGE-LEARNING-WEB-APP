import { validateSnapshot } from './backup';
import { mergeTombstones, tombstoneIdSet } from './tombstones';
import type {
  AppSnapshot,
  Attempt,
  LessonCompletion,
  LessonMistake,
  Profile,
  ReviewEvent,
  TutorMessage,
  TutorSession,
  VocabularyItem,
} from './types';

/**
 * Reconciliação determinística de snapshots (local ↔ nuvem).
 *
 * Substitui a antiga regra "a nuvem vence quando é mais recente" por uma
 * união por identidade estável, tipo a tipo. Princípios:
 *
 *  1. Nada é descartado em silêncio. Coincidências mantêm um registo;
 *     conflitos reais são resolvidos por regras explícitas e reportados
 *     em `report.conflicts`.
 *  2. XP nunca é duplicado: as conclusões são únicas por (idioma, lição)
 *     e o XP é derivado delas — não existe um total separado para somar.
 *  3. Sem timestamps de dispositivos como autoridade única em conflitos —
 *     só como desempate determinístico dentro das regras.
 *  4. A função é pura (exceto `exportedAt`), o que a torna segura para
 *     repetir: merge(merge(a, b), b) ≡ merge(a, b).
 *  5. Em conflito sem metadados fiáveis (ex.: preferências do perfil),
 *     o dispositivo atual vence e o conflito é reportado explicitamente.
 *
 * Eliminações e identidade composta (FASE 5):
 *  - Eliminações explícitas de vocabulário propagam-se por tombstones
 *    (`snapshot.deletions`): unidos por (entidade, id), nunca purgados.
 *    Um registo vivo cujo id tenha tombstone é removido da fusão — voltar
 *    "por magia" noutro dispositivo já não acontece. Backups sem tombstones
 *    apenas não contribuem eliminações; os seus registos vivos continuam
 *    sujeitos aos tombstones do outro lado.
 *  - O armazenamento IndexedDB indexa conclusões pela chave composta
 *    (idioma, lição) desde a versão 2 (com migração dos dados existentes),
 *    portanto o mesmo lessonId em idiomas diferentes persiste sem perdas.
 *
 * Limites conhecidos (documentados, não escondidos):
 *  - Tentativas com o mesmo `id` mas conteúdo distinto (colisão entre
 *    dispositivos) são ambas preservadas; às duplicadas são atribuídos
 *    ids sintéticos altos, preservando os originais.
 */

const SEED = '\u001f';
const DEFAULT_LANG = 'en';

const lang = (value: string | undefined): string => value ?? DEFAULT_LANG;
const cmpStr = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
const cmpNum = (a: number, b: number): number => (a < b ? -1 : a > b ? 1 : 0);
const minStr = (a: string, b: string): string => (a <= b ? a : b);
const maxStr = (a: string, b: string): string => (a >= b ? a : b);
const maxNullable = (a: string | null | undefined, b: string | null | undefined): string | null => {
  if (!a) return b ?? null;
  if (!b) return a;
  return maxStr(a, b);
};

export type ConflictKind =
  | 'profile-different'
  | 'completion-payload'
  | 'attempt-id-collision'
  | 'vocabulary-content'
  | 'session-meta'
  | 'session-summary'
  | 'session-message-id-collision';

export interface SyncConflict {
  kind: ConflictKind;
  /** Texto legível por humano (pt-PT, consistente com a app). */
  message: string;
}

export interface TypeReconcileStat {
  /** Registos presentes apenas no dispositivo. */
  localOnly: number;
  /** Registos presentes apenas na nuvem. */
  remoteOnly: number;
  /** Registos idênticos dos dois lados (uma cópia mantida). */
  identical: number;
  /** Registos fundidos por regra determinística, sem perda de informação. */
  merged: number;
  /** Conflitos resolvidos por regra explícita (ver `conflicts`). */
  resolved: number;
  /** Total de registos no snapshot resultante. */
  kept: number;
}

export interface ReconcileReport {
  profileOutcome: 'identical' | 'kept-local';
  /** Registos vivos removidos por tombstones de eliminação explícita. */
  deletionsApplied: number;
  completions: TypeReconcileStat;
  attempts: TypeReconcileStat;
  vocabulary: TypeReconcileStat;
  sessions: TypeReconcileStat;
  conflicts: SyncConflict[];
}

export interface ReconcileResult {
  snapshot: AppSnapshot;
  report: ReconcileReport;
}

const emptyStat = (): TypeReconcileStat => ({
  localOnly: 0,
  remoteOnly: 0,
  identical: 0,
  merged: 0,
  resolved: 0,
  kept: 0,
});

/* ------------------------------------------------------------------ */
/* Assinaturas e chaves                                                */
/* ------------------------------------------------------------------ */

const completionKey = (item: LessonCompletion): string =>
  `${lang(item.languageId)}${SEED}${item.lessonId}`;

/** Conteúdo semântico de uma conclusão (ignora `completedAt` e `mistakes`). */
const completionRewardSignature = (item: LessonCompletion): string =>
  [lang(item.languageId), String(item.correctCount), String(item.totalExercises), String(item.xpAwarded)].join(SEED);

const completionExactSignature = (item: LessonCompletion): string =>
  [completionRewardSignature(item), item.completedAt, JSON.stringify(item.mistakes)].join(SEED);

/** Identidade de conteúdo de uma tentativa (ignora apenas o id de armazenamento). */
const attemptFingerprint = (item: Attempt): string =>
  [
    lang(item.languageId),
    item.lessonId,
    item.exerciseId,
    item.exerciseType,
    item.category,
    item.timestamp,
    item.correct ? '1' : '0',
    item.userAnswer,
    item.correctAnswer,
    String(item.durationMs),
    String(item.xpAwarded),
    item.source,
  ].join(SEED);

const vocabularyKey = (item: VocabularyItem): string => item.id;

const vocabularyContentSignature = (item: VocabularyItem): string =>
  JSON.stringify({ term: item.term, translation: item.translation, example: item.example, context: item.context, languageId: lang(item.languageId) });

const reviewEventSignature = (event: ReviewEvent): string =>
  [event.timestamp, event.quality, String(event.familiarityAfter), String(event.intervalDays)].join(SEED);

const vocabularyExactSignature = (item: VocabularyItem): string => JSON.stringify(item);

const sessionKey = (item: TutorSession): string => item.id;
const messageFingerprint = (message: TutorMessage): string =>
  message.id && message.id.length > 0
    ? `id${SEED}${message.id}`
    : [message.role, message.text, message.timestamp, message.scenarioId].join(SEED);

/* ------------------------------------------------------------------ */
/* Normalização defensiva (espelha `normalizeSnapshot` da app)         */
/* ------------------------------------------------------------------ */

const withLanguage = <T extends { languageId?: string }>(items: T[]): T[] =>
  items.map((item) => ({ ...item, languageId: lang(item.languageId) }));

function ensureAttemptIds(items: Attempt[]): Attempt[] {
  let max = 0;
  for (const item of items) {
    if (typeof item.id === 'number' && Number.isFinite(item.id)) max = Math.max(max, Math.trunc(item.id));
  }
  let next = max + 1;
  return items.map((item) =>
    typeof item.id === 'number' && Number.isFinite(item.id) ? item : { ...item, id: next++ },
  );
}

/** Winner interno determinístico para conclusões duplicadas na mesma chave. */
const compareCompletions = (a: LessonCompletion, b: LessonCompletion): number =>
  cmpNum(b.xpAwarded, a.xpAwarded)
  || cmpNum(b.correctCount, a.correctCount)
  || cmpNum(b.totalExercises, a.totalExercises)
  || cmpStr(b.completedAt, a.completedAt);

const compareAttemptsForIdentity = (a: Attempt, b: Attempt): number =>
  cmpStr(a.timestamp, b.timestamp)
  || cmpStr(attemptFingerprint(a), attemptFingerprint(b))
  || cmpNum(a.id ?? 0, b.id ?? 0);

function mergeMistakes(local: LessonMistake[], remote: LessonMistake[]): LessonMistake[] {
  const byExercise = new Map<string, LessonMistake>();
  for (const item of [...local, ...remote]) {
    if (!byExercise.has(item.exerciseId)) byExercise.set(item.exerciseId, item);
  }
  return [...byExercise.values()].sort((a, b) => cmpStr(a.exerciseId, b.exerciseId));
}

/* ------------------------------------------------------------------ */
/* Conclusões                                                          */
/* ------------------------------------------------------------------ */

interface Side<T> {
  item: T;
  side: 'local' | 'remote';
}

function reduceCompletionCopies(copies: LessonCompletion[], sideLabel: string, conflicts: SyncConflict[], stat: TypeReconcileStat): LessonCompletion[] {
  const byKey = new Map<string, LessonCompletion[]>();
  for (const item of copies) byKey.set(completionKey(item), [...(byKey.get(completionKey(item)) ?? []), item]);
  const reduced: LessonCompletion[] = [];
  for (const same of byKey.values()) {
    if (same.length === 1) {
      reduced.push(same[0]);
      continue;
    }
    const sorted = [...same].sort(compareCompletions);
    stat.resolved += 1;
    conflicts.push({
      kind: 'completion-payload',
      message: `O snapshot ${sideLabel} continha conclusões duplicadas de "${sorted[0].lessonId}" (${lang(sorted[0].languageId)}); mantida a de maior XP (${sorted[0].xpAwarded}).`,
    });
    reduced.push(sorted[0]);
  }
  return reduced;
}

function collectCompletions(
  local: LessonCompletion[],
  remote: LessonCompletion[],
  conflicts: SyncConflict[],
  stat: TypeReconcileStat,
): LessonCompletion[] {
  const merged = new Map<string, Side<LessonCompletion>[]>();
  for (const item of reduceCompletionCopies(withLanguage(local), 'deste dispositivo', conflicts, stat)) merged.set(completionKey(item), [{ item, side: 'local' }]);
  for (const item of reduceCompletionCopies(withLanguage(remote), 'da nuvem', conflicts, stat)) merged.set(completionKey(item), [...(merged.get(completionKey(item)) ?? []), { item, side: 'remote' }]);

  const kept: LessonCompletion[] = [];
  for (const copies of merged.values()) {
    const sides = new Set(copies.map((copy) => copy.side));
    const best = [...copies].sort((a, b) => compareCompletions(a.item, b.item))[0].item;
    if (copies.length === 1) {
      if (sides.has('local')) stat.localOnly += 1; else stat.remoteOnly += 1;
      kept.push(best);
      continue;
    }
    // Mesma chave (idioma, lição) dos dois lados.
    const [a, b] = [copies.find((copy) => copy.side === 'local')!, copies.find((copy) => copy.side === 'remote')!].map((copy) => copy.item);
    const sameReward = a.xpAwarded === b.xpAwarded && a.correctCount === b.correctCount && a.totalExercises === b.totalExercises;
    const finished = minStr(a.completedAt, b.completedAt);
    const mistakes = mergeMistakes(a.mistakes, b.mistakes);
    if (sameReward) {
      const candidate = { ...a, completedAt: finished, mistakes };
      if (completionExactSignature(candidate) === completionExactSignature(a) || completionExactSignature(candidate) === completionExactSignature(b)) {
        stat.identical += 1;
        kept.push(candidate);
      } else {
        stat.merged += 1; // apenas completedAt/erros diferiam — informação preservada
        kept.push(candidate);
      }
      continue;
    }
    stat.resolved += 1;
    conflicts.push({
      kind: 'completion-payload',
      message: `A conclusão de "${best.lessonId}" (${lang(best.languageId)}) diferia entre dispositivos (XP ${a.xpAwarded} vs ${b.xpAwarded}); mantida a de maior XP. O XP não foi somado em duplicado.`,
    });
    kept.push({ ...best, completedAt: finished, mistakes });
  }

  stat.kept = kept.length;
  return kept.sort((a, b) => cmpStr(lang(a.languageId), lang(b.languageId)) || cmpStr(a.lessonId, b.lessonId));
}

/* ------------------------------------------------------------------ */
/* Tentativas                                                          */
/* ------------------------------------------------------------------ */

function collectAttempts(
  local: Attempt[],
  remote: Attempt[],
  conflicts: SyncConflict[],
  stat: TypeReconcileStat,
): Attempt[] {
  const localNorm = ensureAttemptIds(withLanguage(local));
  const remoteNorm = ensureAttemptIds(withLanguage(remote));

  // União por impressão digital de conteúdo (ignora apenas o id).
  const byFingerprint = new Map<string, { item: Attempt; sides: Set<'local' | 'remote'> }>();
  for (const [side, items] of [['local', localNorm], ['remote', remoteNorm]] as const) {
    for (const item of items) {
      const fp = attemptFingerprint(item);
      const existing = byFingerprint.get(fp);
      if (existing) {
        existing.sides.add(side);
        // Mantém o menor id (determinístico) quando a mesma tentativa chegou por ambos.
        if ((item.id ?? 0) < (existing.item.id ?? 0)) existing.item = { ...item };
      } else {
        byFingerprint.set(fp, { item: { ...item }, sides: new Set([side]) });
      }
    }
  }

  let kept: Attempt[] = [];
  for (const entry of byFingerprint.values()) {
    if (entry.sides.size === 1) {
      if (entry.sides.has('local')) stat.localOnly += 1; else stat.remoteOnly += 1;
    } else {
      stat.identical += 1;
    }
    kept.push(entry.item);
  }

  // Passa final de unicidade de ids: colisões entre dispositivos com
  // conteúdo distinto são preservadas com ids sintéticos altos.
  const byId = new Map<number, Attempt[]>();
  for (const item of kept) byId.set(item.id as number, [...(byId.get(item.id as number) ?? []), item]);
  let maxId = Math.max(0, ...byId.keys());
  let renumbered = 0;
  for (const group of byId.values()) {
    if (group.length <= 1) continue;
    const sorted = [...group].sort(compareAttemptsForIdentity);
    for (const item of sorted.slice(1)) {
      maxId += 1;
      item.id = maxId;
      renumbered += 1;
    }
  }
  if (renumbered > 0) {
    stat.resolved += renumbered;
    conflicts.push({
      kind: 'attempt-id-collision',
      message: `${renumbered} tentativa(s) partilhavam o mesmo identificador entre dispositivos com conteúdo diferente; foram mantidas com novos identificadores — nenhum registo foi descartado nem contado em duplicado no XP.`,
    });
  }

  kept = kept.sort((a, b) => cmpStr(a.timestamp, b.timestamp) || cmpNum(a.id ?? 0, b.id ?? 0));
  stat.kept = kept.length;
  return kept;
}

/* ------------------------------------------------------------------ */
/* Vocabulário                                                         */
/* ------------------------------------------------------------------ */

function mergeHistory(a: ReviewEvent[] | undefined, b: ReviewEvent[] | undefined): ReviewEvent[] | undefined {
  if (!a && !b) return undefined;
  const bySignature = new Map<string, ReviewEvent>();
  for (const event of [...(a ?? []), ...(b ?? [])]) bySignature.set(reviewEventSignature(event), event);
  return [...bySignature.values()].sort((x, y) => cmpStr(x.timestamp, y.timestamp) || cmpStr(reviewEventSignature(x), reviewEventSignature(y)));
}

function mergeVocabularyPair(local: VocabularyItem, remote: VocabularyItem): { item: VocabularyItem; contentConflict: boolean; changed: boolean } {
  const contentEqual = vocabularyContentSignature(local) === vocabularyContentSignature(remote);
  const mergedHistory = mergeHistory(local.history, remote.history);
  const item: VocabularyItem = {
    // Conteúdo: em conflito real, o dispositivo atual vence (ação do utilizador).
    ...local,
    languageId: local.languageId ?? remote.languageId,
    lessonId: local.lessonId ?? remote.lessonId,
    createdAt: minStr(local.createdAt, remote.createdAt),
    source: local.source === 'manual' || remote.source === 'manual' ? 'manual' : 'lesson',
    // Progresso de aprendizagem: união sem inflacionar (máximos — os mesmos
    // eventos podem existir em ambos os lados antes da primeira sincronização).
    familiarity: Math.max(local.familiarity, remote.familiarity),
    correctCount: Math.max(local.correctCount, remote.correctCount),
    incorrectCount: Math.max(local.incorrectCount, remote.incorrectCount),
    lastReviewedAt: maxNullable(local.lastReviewedAt, remote.lastReviewedAt),
    // Data de revisão mais cedo = revisão mais conservadora; a informação
    // de mestria está em `familiarity`, não no intervalo.
    nextReviewAt: minStr(local.nextReviewAt, remote.nextReviewAt),
    history: mergedHistory,
  };
  if (!contentEqual) return { item, contentConflict: true, changed: true };
  const changed = vocabularyExactSignature(item) !== vocabularyExactSignature(local)
    || vocabularyExactSignature(item) !== vocabularyExactSignature(remote);
  return { item, contentConflict: false, changed };
}

function reduceVocabularyCopies(copies: VocabularyItem[]): VocabularyItem[] {
  const byKey = new Map<string, VocabularyItem[]>();
  for (const item of copies) byKey.set(vocabularyKey(item), [...(byKey.get(vocabularyKey(item)) ?? []), item]);
  const reduced: VocabularyItem[] = [];
  for (const same of byKey.values()) {
    if (same.length === 1) {
      reduced.push(same[0]);
      continue;
    }
    let acc = same[0];
    for (const next of same.slice(1)) acc = mergeVocabularyPair(acc, next).item;
    reduced.push(acc);
  }
  return reduced;
}

function collectVocabulary(
  local: VocabularyItem[],
  remote: VocabularyItem[],
  conflicts: SyncConflict[],
  stat: TypeReconcileStat,
  suppressedIds?: ReadonlySet<string>,
): VocabularyItem[] {
  const merged = new Map<string, Side<VocabularyItem>[]>();
  for (const item of reduceVocabularyCopies(withLanguage(local))) merged.set(vocabularyKey(item), [{ item, side: 'local' }]);
  for (const item of reduceVocabularyCopies(withLanguage(remote))) merged.set(vocabularyKey(item), [...(merged.get(vocabularyKey(item)) ?? []), { item, side: 'remote' }]);

  const kept: VocabularyItem[] = [];
  for (const copies of merged.values()) {
    if (copies.length === 1) {
      if (copies[0].side === 'local') stat.localOnly += 1; else stat.remoteOnly += 1;
      kept.push(copies[0].item);
      continue;
    }
    const a = copies.find((copy) => copy.side === 'local')!.item;
    const b = copies.find((copy) => copy.side === 'remote')!.item;
    const result = mergeVocabularyPair(a, b);
    if (result.contentConflict) {
      stat.resolved += 1;
      conflicts.push({
        kind: 'vocabulary-content',
        message: `A palavra "${a.term}" (id ${a.id}) divergia no conteúdo entre dispositivos; ficou a versão deste dispositivo, com o progresso de aprendizagem mais avançado dos dois.`,
      });
    } else if (result.changed) {
      stat.merged += 1; // progresso de aprendizagem fundido — nada perdido
    } else {
      stat.identical += 1;
    }
    kept.push(result.item);
  }

  const surviving = suppressedIds && suppressedIds.size > 0
    ? kept.filter((item) => !suppressedIds.has(item.id))
    : kept;
  stat.kept = surviving.length;
  return surviving.sort((a, b) => cmpStr(a.createdAt, b.createdAt) || cmpStr(a.id, b.id));
}

/* ------------------------------------------------------------------ */
/* Conversas do tutor                                                  */
/* ------------------------------------------------------------------ */

function mergeMessages(local: TutorMessage[], remote: TutorMessage[]): { messages: TutorMessage[]; collisions: number } {
  const byKey = new Map<string, TutorMessage[]>();
  for (const message of [...local, ...remote]) byKey.set(messageFingerprint(message), [...(byKey.get(messageFingerprint(message)) ?? []), message]);
  const kept: TutorMessage[] = [];
  let collisions = 0;
  for (const copies of byKey.values()) {
    const distinct = copies.filter((message, index) => copies.findIndex((other) => JSON.stringify(other) === JSON.stringify(message)) === index);
    if (distinct.length > 1) collisions += distinct.length - 1;
    kept.push(...distinct);
  }
  kept.sort((a, b) => cmpStr(a.timestamp, b.timestamp) || cmpStr(messageFingerprint(a), messageFingerprint(b)));
  return { messages: kept, collisions };
}

function mergeSessionPair(a: TutorSession, b: TutorSession, conflicts: SyncConflict[], stat: TypeReconcileStat): TutorSession {
  const { messages, collisions } = mergeMessages(a.messages, b.messages);
  if (collisions > 0) {
    stat.resolved += collisions;
    conflicts.push({
      kind: 'session-message-id-collision',
      message: `${collisions} mensagem(ns) com o mesmo identificador e conteúdo diferente foram mantidas — nenhuma mensagem foi descartada.`,
    });
  }
  const metaDiffers = a.scenarioId !== b.scenarioId || a.personality !== b.personality || a.difficulty !== b.difficulty || lang(a.languageId) !== lang(b.languageId);
  if (metaDiffers) {
    stat.resolved += 1;
    conflicts.push({
      kind: 'session-meta',
      message: `A conversa "${a.id}" divergia no cenário/personalidade/dificuldade; ficaram os valores deste dispositivo.`,
    });
  }
  const summaryA = a.summary ?? null;
  const summaryB = b.summary ?? null;
  const summary = summaryA ?? summaryB;
  if (summaryA && summaryB && summaryA !== summaryB) {
    stat.resolved += 1;
    conflicts.push({
      kind: 'session-summary',
      message: `O resumo da conversa "${a.id}" divergia; ficou o resumo deste dispositivo.`,
    });
  }
  return {
    ...a,
    createdAt: minStr(a.createdAt, b.createdAt),
    updatedAt: maxStr(a.updatedAt, b.updatedAt),
    summary: summary ?? undefined,
    messages,
  };
}

function reduceSessionCopies(copies: TutorSession[], conflicts: SyncConflict[], stat: TypeReconcileStat): TutorSession[] {
  const byKey = new Map<string, TutorSession[]>();
  for (const item of copies) byKey.set(sessionKey(item), [...(byKey.get(sessionKey(item)) ?? []), item]);
  const reduced: TutorSession[] = [];
  for (const same of byKey.values()) {
    if (same.length === 1) {
      reduced.push(same[0]);
      continue;
    }
    let acc = same[0];
    for (const next of same.slice(1)) acc = mergeSessionPair(acc, next, conflicts, stat);
    reduced.push(acc);
  }
  return reduced;
}

function collectSessions(
  local: TutorSession[],
  remote: TutorSession[],
  conflicts: SyncConflict[],
  stat: TypeReconcileStat,
): TutorSession[] {
  const merged = new Map<string, Side<TutorSession>[]>();
  for (const item of reduceSessionCopies(withLanguage(local), conflicts, stat)) merged.set(sessionKey(item), [{ item, side: 'local' }]);
  for (const item of reduceSessionCopies(withLanguage(remote), conflicts, stat)) merged.set(sessionKey(item), [...(merged.get(sessionKey(item)) ?? []), { item, side: 'remote' }]);

  const kept: TutorSession[] = [];
  for (const copies of merged.values()) {
    if (copies.length === 1) {
      if (copies[0].side === 'local') stat.localOnly += 1; else stat.remoteOnly += 1;
      kept.push(copies[0].item);
      continue;
    }
    const a = copies.find((copy) => copy.side === 'local')!.item;
    const b = copies.find((copy) => copy.side === 'remote')!.item;
    const result = mergeSessionPair(a, b, conflicts, stat);
    const changed = JSON.stringify(result) !== JSON.stringify(a);
    if (changed) stat.merged += 1; else stat.identical += 1;
    kept.push(result);
  }

  stat.kept = kept.length;
  return kept.sort((a, b) => cmpStr(a.createdAt, b.createdAt) || cmpStr(a.id, b.id));
}

/* ------------------------------------------------------------------ */
/* Perfil                                                              */
/* ------------------------------------------------------------------ */

const profileKeys: (keyof Profile)[] = [
  'onboarded',
  'nativeLanguage',
  'targetLanguage',
  'level',
  'goal',
  'dailyGoalMinutes',
  'dailyGoalHistory',
  'diagnosticScore',
  'recommendedLessonId',
  'supportLocale',
  'challenges',
  'acquisitionSource',
  'createdAt',
];

function reconcileProfile(local: Profile, remote: Profile, conflicts: SyncConflict[]): { profile: Profile; outcome: 'identical' | 'kept-local' } {
  if (JSON.stringify(local) === JSON.stringify(remote)) return { profile: local, outcome: 'identical' };
  const differing = profileKeys.filter((key) => JSON.stringify(local[key]) !== JSON.stringify(remote[key]));
  conflicts.push({
    kind: 'profile-different',
    message: `As preferências diferem entre dispositivos (${differing.join(', ') || 'campos desconhecidos'}); ficaram as deste dispositivo. Altera-as nas Definições, se quiseres outra escolha.`,
  });
  const history = new Map((remote.dailyGoalHistory ?? []).map((entry) => [entry.from, entry]));
  for (const entry of local.dailyGoalHistory ?? []) history.set(entry.from, entry);
  const profile = history.size ? { ...local, dailyGoalHistory: [...history.values()].sort((a, b) => a.from.localeCompare(b.from)) } : local;
  return { profile, outcome: 'kept-local' };
}

/* ------------------------------------------------------------------ */
/* API pública                                                         */
/* ------------------------------------------------------------------ */

const snapshotDataSignature = (snapshot: Pick<AppSnapshot, 'profile' | 'completions' | 'attempts' | 'vocabulary' | 'sessions' | 'deletions'>): string =>
  JSON.stringify({
    profile: snapshot.profile,
    completions: [...snapshot.completions].sort((a, b) => cmpStr(completionKey(a), completionKey(b))),
    attempts: [...snapshot.attempts].sort((a, b) => cmpStr(a.timestamp, b.timestamp) || cmpNum(a.id ?? 0, b.id ?? 0)),
    vocabulary: [...snapshot.vocabulary].sort((a, b) => cmpStr(a.id, b.id)),
    sessions: [...snapshot.sessions].sort((a, b) => cmpStr(a.id, b.id)),
    deletions: [...(snapshot.deletions ?? [])].sort((a, b) => cmpStr(`${a.entity} ${a.id} ${a.deletedAt}`, `${b.entity} ${b.id} ${b.deletedAt}`)),
  });

/** Assinatura estável do conteúdo de dados (ignora exportedAt) — usada para detetar se a reconciliação mudou algo. */
export function snapshotDataSignatureOf(snapshot: AppSnapshot): string {
  return snapshotDataSignature(snapshot);
}

/**
 * Funde dois snapshots válidos (local ↔ nuvem). Determinística e repetível.
 * Os dados de entrada devem ter passado por `validateSnapshot` (ou vir de
 * `getAll`/estado local, que a app já valida na fronteira).
 */
export function reconcileSnapshots(local: AppSnapshot, remote: AppSnapshot): ReconcileResult {
  const conflicts: SyncConflict[] = [];
  const completions: TypeReconcileStat = emptyStat();
  const attempts: TypeReconcileStat = emptyStat();
  const vocabulary: TypeReconcileStat = emptyStat();
  const sessions: TypeReconcileStat = emptyStat();

  const { profile, outcome } = reconcileProfile(local.profile, remote.profile, conflicts);
  // Eliminações explícitas: união dos marcadores dos dois lados. Os registos
  // vivos correspondentes são suprimidos da fusão — uma eliminação explícita
  // não pode ser "ressuscitada" por uma cópia antiga.
  const deletions = mergeTombstones(local.deletions, remote.deletions);
  const suppressedVocabulary = tombstoneIdSet(deletions, 'vocabulary');
  const mergedCompletions = collectCompletions(local.completions, remote.completions, conflicts, completions);
  const mergedAttempts = collectAttempts(local.attempts, remote.attempts, conflicts, attempts);
  const mergedVocabulary = collectVocabulary(local.vocabulary, remote.vocabulary, conflicts, vocabulary, suppressedVocabulary);
  const mergedSessions = collectSessions(local.sessions, remote.sessions, conflicts, sessions);
  const deletionsApplied = [...suppressedVocabulary].filter(
    (id) => local.vocabulary.some((item) => item.id === id) || remote.vocabulary.some((item) => item.id === id),
  ).length;

  const candidate: AppSnapshot = {
    version: 1,
    exportedAt: new Date().toISOString(),
    profile,
    completions: mergedCompletions,
    attempts: mergedAttempts,
    vocabulary: mergedVocabulary,
    sessions: mergedSessions,
    deletions,
  };

  // Última linha de defesa: o resultado tem de ser um backup válido que o
  // servidor também aceita — uma fusão inválida falha aqui em vez de
  // corromper a nuvem ou o armazenamento local.
  const snapshot = validateSnapshot(JSON.parse(JSON.stringify(candidate)) as unknown);

  return {
    snapshot: { ...snapshot, exportedAt: candidate.exportedAt },
    report: { profileOutcome: outcome, deletionsApplied, completions, attempts, vocabulary, sessions, conflicts },
  };
}
