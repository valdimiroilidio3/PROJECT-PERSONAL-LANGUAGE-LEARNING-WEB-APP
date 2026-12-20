import type { Attempt, ExerciseType, Lesson, LessonCompletion, Profile, VocabularyItem } from './types';
import { accuracyPercent } from './scoring';

export const DAY_MS = 24 * 60 * 60 * 1000;

export function dateKey(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

export interface ActivityEvent {
  date: string;
  xp: number;
  durationMs: number;
  source: 'lesson' | 'practice' | 'review' | 'tutor';
}

export function buildEvents(completions: LessonCompletion[], attempts: Attempt[]): ActivityEvent[] {
  const events: ActivityEvent[] = completions.map((item) => ({
    date: item.completedAt,
    xp: item.xpAwarded,
    durationMs: item.durationMs,
    source: 'lesson' as const,
  }));

  for (const attempt of attempts) {
    if (attempt.source === 'lesson') continue;
    events.push({
      date: attempt.timestamp,
      xp: attempt.xpAwarded,
      durationMs: attempt.durationMs,
      source: attempt.source === 'practice' ? 'practice' : attempt.source === 'tutor' ? 'tutor' : 'review',
    });
  }
  return events;
}

export function xpOnDate(events: ActivityEvent[], key: string): number {
  return events.filter((event) => dateKey(event.date) === key).reduce((sum, event) => sum + event.xp, 0);
}

export function minutesOnDate(events: ActivityEvent[], key: string): number {
  return Math.round(events.filter((event) => dateKey(event.date) === key).reduce((sum, event) => sum + event.durationMs, 0) / 60_000);
}

/** A missing day never removes earned days: a streak stays alive across today or yesterday. */
export function calculateStreak(events: ActivityEvent[], now = new Date()): number {
  const activeDays = new Set(events.filter((event) => event.xp > 0 || event.durationMs > 0).map((event) => dateKey(event.date)));
  if (activeDays.size === 0) return 0;

  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (!activeDays.has(dateKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
    if (!activeDays.has(dateKey(cursor))) return 0;
  }

  let streak = 0;
  while (activeDays.has(dateKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function weeklyActivity(events: ActivityEvent[], now = new Date()) {
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (6 - index));
    const key = dateKey(date);
    return {
      key,
      label: date.toLocaleDateString('en-GB', { weekday: 'short' }).slice(0, 1),
      date,
      xp: xpOnDate(events, key),
      minutes: Math.round(
        events.filter((event) => dateKey(event.date) === key).reduce((sum, event) => sum + event.durationMs, 0) / 60_000,
      ),
    };
  });
}

export interface CategoryStat {
  category: string;
  correct: number;
  total: number;
  accuracy: number;
}

export interface RepeatedMistake {
  key: string;
  /** Raw lessonId for lesson attempts, scenario/manual id otherwise. UI must resolve or label by source. */
  lessonId: string;
  source: Attempt['source'];
  answer: string;
  count: number;
}

/** Longest consecutive run of active days across the whole history (not just the current streak). */
export function calculateBestStreak(events: ActivityEvent[]): number {
  const days = [...new Set(events
    .filter((event) => event.xp > 0 || event.durationMs > 0)
    .map((event) => dateKey(event.date)))].sort();
  if (days.length === 0) return 0;
  const DAY = 24 * 60 * 60 * 1000;
  let best = 1;
  let run = 1;
  for (let index = 1; index < days.length; index += 1) {
    const previous = Date.parse(`${days[index - 1]}T00:00:00`);
    const current = Date.parse(`${days[index]}T00:00:00`);
    if (Math.round((current - previous) / DAY) === 1) {
      run += 1;
      if (run > best) best = run;
    } else {
      run = 1;
    }
  }
  return best;
}

export interface Analytics {
  totalXp: number;
  todayXp: number;
  streak: number;
  studyMinutes: number;
  completedLessons: number;
  vocabularyLearned: number;
  accuracy: number;
  totalAttempts: number;
  week: ReturnType<typeof weeklyActivity>;
  categories: CategoryStat[];
  strongest: CategoryStat | null;
  weakest: CategoryStat | null;
  mistakes: RepeatedMistake[];
  personalBestXp: number;
  personalBestStreak: number;
}

export function deriveAnalytics(
  completions: LessonCompletion[],
  attempts: Attempt[],
  vocabulary: VocabularyItem[],
  now = new Date(),
): Analytics {
  const events = buildEvents(completions, attempts);
  const categoryMap = new Map<string, { correct: number; total: number }>();
  for (const attempt of attempts) {
    const current = categoryMap.get(attempt.category) ?? { correct: 0, total: 0 };
    current.total += 1;
    if (attempt.correct) current.correct += 1;
    categoryMap.set(attempt.category, current);
  }
  const categories: CategoryStat[] = [...categoryMap.entries()]
    .map(([category, value]) => ({
      category,
      ...value,
      accuracy: accuracyPercent(value.correct, value.total),
    }))
    .filter((item) => item.total >= 2)
    .sort((a, b) => b.accuracy - a.accuracy);

  const mistakeMap = new Map<string, RepeatedMistake>();
  for (const attempt of attempts.filter((item) => !item.correct)) {
    const key = `${attempt.exerciseId}:${attempt.correctAnswer.toLowerCase()}`;
    const existing = mistakeMap.get(key);
    if (existing) existing.count += 1;
    else
      mistakeMap.set(key, {
        key,
        lessonId: attempt.lessonId,
        source: attempt.source,
        answer: attempt.correctAnswer,
        count: 1,
      });
  }

  const correctAttempts = attempts.filter((attempt) => attempt.correct).length;
  const xpByDay = new Map<string, number>();
  for (const event of events) {
    const key = dateKey(event.date);
    xpByDay.set(key, (xpByDay.get(key) ?? 0) + event.xp);
  }

  return {
    totalXp: events.reduce((sum, event) => sum + event.xp, 0),
    todayXp: xpOnDate(events, dateKey(now)),
    streak: calculateStreak(events, now),
    studyMinutes: Math.round(events.reduce((sum, event) => sum + event.durationMs, 0) / 60_000),
    completedLessons: completions.length,
    vocabularyLearned: vocabulary.filter((item) => item.familiarity >= 1 || item.correctCount > 0).length,
    accuracy: accuracyPercent(correctAttempts, attempts.length),
    totalAttempts: attempts.length,
    week: weeklyActivity(events, now),
    categories,
    strongest: categories[0] ?? null,
    weakest: categories.length > 1 ? categories[categories.length - 1] : null,
    mistakes: [...mistakeMap.values()].sort((a, b) => b.count - a.count).slice(0, 6),
    personalBestXp: xpByDay.size === 0 ? 0 : Math.max(...xpByDay.values()),
    personalBestStreak: calculateBestStreak(events),
  };
}

export function isLessonUnlocked(lessonId: string, lessons: Lesson[], completions: LessonCompletion[]): boolean {
  const index = lessons.findIndex((lesson) => lesson.id === lessonId);
  if (index <= 0) return true;
  const completedIds = new Set(completions.map((item) => item.lessonId));
  return completedIds.has(lessons[index - 1].id) || completedIds.has(lessonId);
}

export function recommendLesson(profile: Profile, lessons: Lesson[], completions: LessonCompletion[], excludeId?: string): Lesson {
  const startIndex =
    profile.level === 'beginner' ? 0 : profile.level === 'elementary' ? 4 : profile.level === 'intermediate' ? 10 : 14;
  const completed = new Set(completions.map((item) => item.lessonId));
  // `excludeId`: lição a ignorar como candidata (ex.: a que acabou de ser concluída no resumo).
  if (excludeId) completed.add(excludeId);
  const isUnlocked = (lesson: Lesson) => {
    const index = lessons.findIndex((item) => item.id === lesson.id);
    return index <= 0 || completed.has(lessons[index - 1].id) || completed.has(lesson.id);
  };
  const preferred = profile.recommendedLessonId
    ? lessons.find((lesson) => lesson.id === profile.recommendedLessonId)
    : undefined;
  // Uma preferência bloqueada (ex.: perfil desatualizado) nunca é usada:
  // cai para a ordem do currículo com os filtros de desbloqueio.
  const preferredUsable = preferred && isUnlocked(preferred) ? preferred : undefined;
  const candidates = preferredUsable
    ? [preferredUsable, ...lessons]
    : [...lessons.slice(startIndex), ...lessons.slice(0, startIndex)];
  const next = candidates.find((lesson) => !completed.has(lesson.id) && isUnlocked(lesson));
  // Fallback final respeitando igualmente o desbloqueio — a primeira lição
  // não concluída na ordem do currículo está sempre desbloqueada.
  return next ?? lessons.find((lesson) => !completed.has(lesson.id) && isUnlocked(lesson)) ?? lessons[lessons.length - 1];
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  earned: boolean;
  progress: string;
}

export function deriveAchievements(analytics: Analytics, reviewCount: number, tutorSessions: number): Achievement[] {
  return [
    {
      id: 'first-steps',
      title: 'Primeiros passos',
      description: 'Conclua a sua primeira lição.',
      earned: analytics.completedLessons >= 1,
      progress: `${Math.min(analytics.completedLessons, 1)}/1 lição`,
    },
    {
      id: 'weekly-fire',
      title: 'Sequência de 7 dias',
      description: 'Estude em sete dias consecutivos.',
      earned: analytics.streak >= 7,
      progress: `${Math.min(analytics.streak, 7)}/7 dias`,
    },
    {
      id: 'word-collector',
      title: 'Colecionador',
      description: 'Guarde 50 palavras no caderno.',
      earned: analytics.vocabularyLearned >= 50,
      progress: `${Math.min(analytics.vocabularyLearned, 50)}/50 palavras`,
    },
    {
      id: 'sharp-ear',
      title: 'Ouvido atento',
      description: 'Faça 20 revisões de vocabulário.',
      earned: reviewCount >= 20,
      progress: `${Math.min(reviewCount, 20)}/20 revisões`,
    },
    {
      id: 'conversation-starter',
      title: 'Voz ativa',
      description: 'Conclua 3 conversas com o tutor.',
      earned: tutorSessions >= 3,
      progress: `${Math.min(tutorSessions, 3)}/3 conversas`,
    },
    {
      id: 'century',
      title: 'Centenário',
      description: 'Junte 100 XP.',
      earned: analytics.totalXp >= 100,
      progress: `${Math.min(analytics.totalXp, 100)}/100 XP`,
    },
  ];
}

// ---------------------------------------------------------------------------
// Análise de erros por competência (Smart Learning v1).
// Mapeamento determinístico a partir de `attempt.exerciseType` (dado real).
// Categorias sem suporte de dados ficam de fora — nada é inferido à força.
// ---------------------------------------------------------------------------

export type MistakeBucket = 'vocabulary' | 'translation' | 'word-order' | 'listening' | 'reading';

export interface BucketProfile {
  bucket: MistakeBucket;
  label: string;
  total: number;
  incorrect: number;
  accuracy: number;
  recommendation: string;
}

const bucketRules: Array<{ bucket: MistakeBucket; label: string; types: ExerciseType[]; recommendation: string }> = [
  { bucket: 'vocabulary', label: 'Vocabulário', types: ['multiple-choice', 'matching', 'fill-blank', 'image-choice'], recommendation: 'Revê o caderno e faz uma sessão no /review — começa pelas palavras “A consolidar”.' },
  { bucket: 'translation', label: 'Tradução', types: ['translation', 'sentence', 'dialogue'], recommendation: 'Repete lições com tradução ativa ou usa o Tutor (/tutor) para escrever frases curtas.' },
  { bucket: 'word-order', label: 'Ordem das palavras', types: ['word-order'], recommendation: 'Faz exercícios de ordem das palavras e diz a frase completa em voz alta antes de verificar.' },
  { bucket: 'listening', label: 'Compreensão auditiva', types: ['listening'], recommendation: 'Ouve cada frase 2–3 vezes antes de responder; usa o botão de velocidade lenta nas escutas.' },
  { bucket: 'reading', label: 'Leitura e interpretação', types: ['reading'], recommendation: 'Lê o texto uma vez inteiro e destaca o que a pergunta pede antes de escolher a opção.' },
];

export function bucketForExercise(type: ExerciseType): MistakeBucket | null {
  const rule = bucketRules.find((item) => item.types.includes(type));
  return rule ? rule.bucket : null;
}

export interface ErrorProfile {
  /** Buckets com pelo menos 3 respostas, do mais fraco para o mais forte. */
  buckets: BucketProfile[];
  /** Bucket mais fraco com accuracy < 60 e pelo menos 3 respostas, ou null. */
  weakest: BucketProfile | null;
  totalIncorrect: number;
}

export function deriveErrorProfile(attempts: Attempt[]): ErrorProfile {
  const map = new Map<MistakeBucket, { total: number; incorrect: number }>();
  for (const attempt of attempts) {
    const bucket = bucketForExercise(attempt.exerciseType);
    if (!bucket) continue;
    const current = map.get(bucket) ?? { total: 0, incorrect: 0 };
    current.total += 1;
    if (!attempt.correct) current.incorrect += 1;
    map.set(bucket, current);
  }
  const buckets: BucketProfile[] = [];
  for (const rule of bucketRules) {
    const stat = map.get(rule.bucket);
    if (!stat || stat.total < 3) continue; // exige evidência mínima
    buckets.push({
      bucket: rule.bucket,
      label: rule.label,
      total: stat.total,
      incorrect: stat.incorrect,
      accuracy: accuracyPercent(stat.total - stat.incorrect, stat.total),
      recommendation: rule.recommendation,
    });
  }
  buckets.sort((a, b) => a.accuracy - b.accuracy || b.total - a.total);
  return {
    buckets,
    weakest: buckets.find((item) => item.accuracy < 60) ?? null,
    totalIncorrect: buckets.reduce((sum, item) => sum + item.incorrect, 0),
  };
}
