import { describe, expect, it } from 'vitest';
import { reconcileSnapshots, snapshotDataSignatureOf } from '../lib/reconcile';
import { deriveAnalytics } from '../lib/analytics';
import type { AppSnapshot, Attempt, LessonCompletion, TutorMessage, TutorSession, VocabularyItem } from '../lib/types';

/* ---------- fixtures (modelo real) ---------- */

const profile = (overrides: Record<string, unknown> = {}) => ({
  onboarded: true,
  nativeLanguage: 'pt' as const,
  targetLanguage: 'en' as const,
  level: 'beginner' as const,
  goal: 'travel' as const,
  dailyGoalMinutes: 10 as const,
  createdAt: '2026-10-01T00:00:00.000Z',
  ...overrides,
});

const completion = (overrides: Partial<LessonCompletion> = {}): LessonCompletion => ({
  languageId: 'en',
  lessonId: 'greetings',
  completedAt: '2026-11-01T10:00:00.000Z',
  correctCount: 7,
  totalExercises: 7,
  xpAwarded: 25,
  durationMs: 60_000,
  mistakes: [],
  ...overrides,
});

const attempt = (overrides: Partial<Attempt> = {}): Attempt => ({
  id: 1,
  languageId: 'en',
  lessonId: 'greetings',
  exerciseId: 'greetings-e1',
  exerciseType: 'translation',
  category: 'vocabulário',
  timestamp: '2026-11-01T10:01:00.000Z',
  correct: true,
  userAnswer: 'hello',
  correctAnswer: 'hello',
  durationMs: 1_500,
  xpAwarded: 0,
  source: 'lesson',
  ...overrides,
});

const word = (overrides: Partial<VocabularyItem> = {}): VocabularyItem => ({
  id: 'en:hello',
  languageId: 'en',
  term: 'hello',
  translation: 'olá',
  example: 'Hello there!',
  context: 'cumprimentos',
  familiarity: 0,
  lastReviewedAt: null,
  nextReviewAt: '2026-11-02T10:00:00.000Z',
  correctCount: 0,
  incorrectCount: 0,
  source: 'lesson',
  lessonId: 'greetings',
  createdAt: '2026-11-01T10:00:00.000Z',
  ...overrides,
});

const message = (overrides: Partial<TutorMessage> = {}): TutorMessage => ({
  id: 'msg-1',
  role: 'user',
  text: 'Hi there',
  timestamp: '2026-11-01T10:00:30.000Z',
  scenarioId: 'cafe',
  provider: 'offline',
  ...overrides,
});

const session = (overrides: Partial<TutorSession> = {}): TutorSession => ({
  id: 'chat-1',
  languageId: 'en',
  createdAt: '2026-11-01T10:00:00.000Z',
  updatedAt: '2026-11-01T10:05:00.000Z',
  scenarioId: 'cafe',
  personality: 'patient',
  difficulty: 'beginner',
  messages: [message()],
  ...overrides,
});

const snap = (overrides: Partial<AppSnapshot> = {}): AppSnapshot => ({
  version: 1,
  exportedAt: '2026-11-05T00:00:00.000Z',
  profile: profile(),
  completions: [],
  attempts: [],
  vocabulary: [],
  sessions: [],
  ...overrides,
});

const mulberry32 = (seed: number) => () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const shuffled = <T>(items: T[], rng: () => number): T[] => {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

const sig = (s: AppSnapshot) => snapshotDataSignatureOf(s);

/* ---------- exclusivos e idênticos ---------- */

describe('reconcileSnapshots — união sem perdas', () => {
  it('preserva registos exclusivos de cada lado em todos os tipos', () => {
    const local = snap({
      completions: [completion({ lessonId: 'local-lesson' })],
      attempts: [attempt({ id: 11, lessonId: 'local-lesson' })],
      vocabulary: [word({ id: 'en:local-word', term: 'local-word' })],
      sessions: [session({ id: 'chat-local' })],
    });
    const remote = snap({
      completions: [completion({ lessonId: 'remote-lesson', completedAt: '2026-11-02T10:00:00.000Z' })],
      attempts: [attempt({ id: 22, lessonId: 'remote-lesson', timestamp: '2026-11-02T10:01:00.000Z' })],
      vocabulary: [word({ id: 'en:remote-word', term: 'remote-word' })],
      sessions: [session({ id: 'chat-remote' })],
    });
    const { snapshot, report } = reconcileSnapshots(local, remote);
    expect(snapshot.completions.map((c) => c.lessonId).sort()).toEqual(['local-lesson', 'remote-lesson']);
    expect(snapshot.attempts.map((a) => a.lessonId).sort()).toEqual(['local-lesson', 'remote-lesson']);
    expect(snapshot.vocabulary.map((v) => v.id).sort()).toEqual(['en:local-word', 'en:remote-word']);
    expect(snapshot.sessions.map((s) => s.id).sort()).toEqual(['chat-local', 'chat-remote']);
    expect(report.completions.localOnly).toBe(1);
    expect(report.completions.remoteOnly).toBe(1);
    expect(report.attempts.localOnly).toBe(1);
    expect(report.attempts.remoteOnly).toBe(1);
    expect(report.conflicts).toHaveLength(0);
  });

  it('registos idênticos dos dois lados ficam uma vez (todos os tipos)', () => {
    const shared = {
      completions: [completion()],
      attempts: [attempt()],
      vocabulary: [word()],
      sessions: [session()],
    };
    const { snapshot, report } = reconcileSnapshots(snap(shared), snap(shared));
    expect(snapshot.completions).toHaveLength(1);
    expect(snapshot.attempts).toHaveLength(1);
    expect(snapshot.vocabulary).toHaveLength(1);
    expect(snapshot.sessions).toHaveLength(1);
    expect(report.completions.identical).toBe(1);
    expect(report.attempts.identical).toBe(1);
    expect(report.vocabulary.identical).toBe(1);
    expect(report.sessions.identical).toBe(1);
    expect(report.profileOutcome).toBe('identical');
    expect(report.conflicts).toHaveLength(0);
  });

  it('um dispositivo novo (sem dados) herda tudo da nuvem — nada se perde', () => {
    const remote = snap({
      completions: [completion()],
      attempts: [attempt()],
      vocabulary: [word()],
      sessions: [session()],
    });
    const { snapshot, report } = reconcileSnapshots(snap(), remote);
    expect(snapshot.completions).toHaveLength(1);
    expect(snapshot.attempts).toHaveLength(1);
    expect(snapshot.vocabulary).toHaveLength(1);
    expect(snapshot.sessions).toHaveLength(1);
    expect(report.conflicts).toHaveLength(0);
  });

  it('cursor null / primeira sincronização NÃO apaga o progresso local (regressão do decideSync)', () => {
    // Cenário antigo: cursor null + nuvem existente → 'pull' → o progresso local era substituído.
    const local = snap({
      completions: [completion({ lessonId: 'offline-earned', xpAwarded: 19 })],
      attempts: [attempt({ id: 77, lessonId: 'offline-earned' })],
    });
    const remote = snap({
      completions: [completion({ lessonId: 'cloud-old', completedAt: '2026-10-01T10:00:00.000Z', xpAwarded: 25 })],
    });
    const { snapshot, report } = reconcileSnapshots(local, remote);
    expect(snapshot.completions.map((c) => c.lessonId).sort()).toEqual(['cloud-old', 'offline-earned']);
    expect(snapshot.attempts.map((a) => a.lessonId)).toContain('offline-earned');
    expect(report.completions.localOnly).toBe(1);
    expect(report.completions.remoteOnly).toBe(1);
  });
});

/* ---------- conclusões e XP ---------- */

describe('reconcileSnapshots — conclusões e XP', () => {
  it('mesma lição concluída nos dois dispositivos: maior XP vence, nunca somado', () => {
    const local = snap({ completions: [completion({ xpAwarded: 25, correctCount: 7, completedAt: '2026-11-01T10:00:00.000Z' })] });
    const remote = snap({ completions: [completion({ xpAwarded: 25, correctCount: 7, completedAt: '2026-11-03T10:00:00.000Z' })] });
    const same = reconcileSnapshots(local, remote);
    expect(same.snapshot.completions).toHaveLength(1);
    expect(same.snapshot.completions[0].completedAt).toBe('2026-11-01T10:00:00.000Z'); // primeira recompensa

    const localRicher = snap({ completions: [completion({ xpAwarded: 25, correctCount: 7 })] });
    const remotePoorer = snap({ completions: [completion({ xpAwarded: 15, correctCount: 4, totalExercises: 7 })] });
    const { snapshot, report } = reconcileSnapshots(localRicher, remotePoorer);
    expect(snapshot.completions).toHaveLength(1);
    expect(snapshot.completions[0].xpAwarded).toBe(25);
    expect(report.conflicts.some((c) => c.kind === 'completion-payload')).toBe(true);
  });

  it('a união de XP nunca duplica a recompensa de uma lição partilhada', () => {
    const shared = completion({ lessonId: 'greetings', xpAwarded: 25 });
    const onlyRemote = completion({ lessonId: 'cafe', completedAt: '2026-11-02T10:00:00.000Z', xpAwarded: 15 });
    const practiceXp = attempt({ id: 9, source: 'practice', xpAwarded: 5, timestamp: '2026-11-03T10:00:00.000Z' });
    // ambos os dispositivos têm a mesma conclusão e a mesma tentativa prática
    const { snapshot } = reconcileSnapshots(
      snap({ completions: [shared, onlyRemote], attempts: [practiceXp] }),
      snap({ completions: [shared], attempts: [practiceXp] }),
    );
    const analytics = deriveAnalytics(snapshot.completions, snapshot.attempts, snapshot.vocabulary);
    // 25 (greetings) + 15 (cafe) + 5 (prática) — nunca 25+25+5
    expect(analytics.totalXp).toBe(45);
  });

  it('erros de duas tentativas na mesma lição são unidos sem perda', () => {
    const mistake = (exerciseId: string) => ({ exerciseId, prompt: 'p', userAnswer: 'w', correctAnswer: 'c', explanation: 'e' });
    const local = snap({ completions: [completion({ mistakes: [mistake('e1'), mistake('e2')] })] });
    const remote = snap({ completions: [completion({ mistakes: [mistake('e2'), mistake('e3')] })] });
    const { snapshot } = reconcileSnapshots(local, remote);
    expect(snapshot.completions[0].mistakes.map((m) => m.exerciseId)).toEqual(['e1', 'e2', 'e3']);
  });

  it('lição com ids iguais em idiomas diferentes: ambas mantidas, sem conflito (chave composta)', () => {
    // Desde a migração v2 (chave (idioma, lição)) as duas conclusões coexistem
    // no armazenamento — a antiga limitação de keyPath 'lessonId' desapareceu.
    const local = snap({ completions: [completion({ languageId: 'en', lessonId: 'shared' })] });
    const remote = snap({ completions: [completion({ languageId: 'es', lessonId: 'shared' })] });
    const { snapshot, report } = reconcileSnapshots(local, remote);
    expect(snapshot.completions).toHaveLength(2);
    expect(report.conflicts).toHaveLength(0);
    expect(snapshot.completions.map((item) => item.languageId).sort()).toEqual(['en', 'es']);
  });

  it('conclusão sem languageId (legado) é tratada como en', () => {
    const legacy = { ...completion(), languageId: undefined } as unknown as LessonCompletion;
    const modern = completion({ languageId: 'en' });
    const { snapshot, report } = reconcileSnapshots(snap({ completions: [legacy] }), snap({ completions: [modern] }));
    expect(snapshot.completions).toHaveLength(1);
    expect(report.completions.identical).toBe(1);
  });
});

/* ---------- tentativas ---------- */

describe('reconcileSnapshots — tentativas', () => {
  it('tentativa repetida (mesmo evento) fica uma única vez', () => {
    const { snapshot, report } = reconcileSnapshots(snap({ attempts: [attempt()] }), snap({ attempts: [attempt()] }));
    expect(snapshot.attempts).toHaveLength(1);
    expect(report.attempts.identical).toBe(1);
  });

  it('colisão de id com conteúdo diferente: ambas preservadas com ids novos e únicos', () => {
    const local = attempt({ id: 5, userAnswer: 'hello', correct: true });
    const remote = attempt({ id: 5, userAnswer: 'helo', correct: false, timestamp: '2026-11-01T10:02:00.000Z' });
    const { snapshot, report } = reconcileSnapshots(snap({ attempts: [local] }), snap({ attempts: [remote] }));
    expect(snapshot.attempts).toHaveLength(2);
    expect(new Set(snapshot.attempts.map((a) => a.id)).size).toBe(2);
    expect(snapshot.attempts.map((a) => a.userAnswer).sort()).toEqual(['hello', 'helo']);
    expect(report.conflicts.some((c) => c.kind === 'attempt-id-collision')).toBe(true);
  });

  it('tentativas sem id (legado) recebem ids e não colidem', () => {
    const bare = attempt();
    delete (bare as Partial<Attempt>).id;
    const { snapshot } = reconcileSnapshots(snap({ attempts: [bare] }), snap({ attempts: [attempt({ id: 1 })] }));
    expect(snapshot.attempts.every((a) => typeof a.id === 'number')).toBe(true);
    expect(new Set(snapshot.attempts.map((a) => a.id)).size).toBe(snapshot.attempts.length);
  });

  it('re-sincronização após colisão é estável (sem duplicados, sem renumeração extra)', () => {
    const local = attempt({ id: 5, userAnswer: 'hello', correct: true });
    const remote = attempt({ id: 5, userAnswer: 'helo', correct: false, timestamp: '2026-11-01T10:02:00.000Z' });
    const first = reconcileSnapshots(snap({ attempts: [local] }), snap({ attempts: [remote] }));
    const second = reconcileSnapshots(first.snapshot, snap({ attempts: [remote] }));
    expect(second.snapshot.attempts).toHaveLength(2);
    expect(sig(second.snapshot)).toBe(sig(first.snapshot));
  });
});

/* ---------- vocabulário ---------- */

describe('reconcileSnapshots — vocabulário', () => {
  it('o mesmo item com progresso diferente funde para o estado mais avançado', () => {
    const local = word({
      familiarity: 2,
      correctCount: 5,
      incorrectCount: 1,
      lastReviewedAt: '2026-11-01T10:00:00.000Z',
      nextReviewAt: '2026-11-10T10:00:00.000Z',
    });
    const remote = word({
      familiarity: 4,
      correctCount: 3,
      incorrectCount: 6,
      lastReviewedAt: '2026-11-03T10:00:00.000Z',
      nextReviewAt: '2026-11-05T10:00:00.000Z',
      history: [
        { timestamp: '2026-11-01T10:00:00.000Z', quality: 'good', familiarityAfter: 2, intervalDays: 3 },
        { timestamp: '2026-11-03T10:00:00.000Z', quality: 'easy', familiarityAfter: 4, intervalDays: 7 },
      ],
    });
    const { snapshot, report } = reconcileSnapshots(snap({ vocabulary: [local] }), snap({ vocabulary: [remote] }));
    const merged = snapshot.vocabulary[0];
    expect(merged.familiarity).toBe(4);
    expect(merged.correctCount).toBe(5);
    expect(merged.incorrectCount).toBe(6);
    expect(merged.lastReviewedAt).toBe('2026-11-03T10:00:00.000Z');
    expect(merged.nextReviewAt).toBe('2026-11-05T10:00:00.000Z'); // revisão mais cedo vence (conservador)
    expect(merged.history).toHaveLength(2);
    expect(report.vocabulary.merged).toBe(1);
    expect(report.conflicts).toHaveLength(0);
  });

  it('histórico de revisões é unido sem duplicar eventos iguais', () => {
    const shared = { timestamp: '2026-11-02T10:00:00.000Z', quality: 'good' as const, familiarityAfter: 1, intervalDays: 2 };
    const local = word({ history: [shared, { timestamp: '2026-11-04T10:00:00.000Z', quality: 'easy' as const, familiarityAfter: 2, intervalDays: 5 }] });
    const remote = word({ history: [shared] });
    const { snapshot } = reconcileSnapshots(snap({ vocabulary: [local] }), snap({ vocabulary: [remote] }));
    expect(snapshot.vocabulary[0].history).toHaveLength(2);
  });

  it('conteúdo divergente (mesmo id): mantém o deste dispositivo e reporta', () => {
    const local = word({ translation: 'olá (editado aqui)' });
    const remote = word({ translation: 'olá (editado na nuvem)' });
    const { snapshot, report } = reconcileSnapshots(snap({ vocabulary: [local] }), snap({ vocabulary: [remote] }));
    expect(snapshot.vocabulary[0].translation).toBe('olá (editado aqui)');
    expect(report.conflicts.some((c) => c.kind === 'vocabulary-content')).toBe(true);
  });

  it('palavra marcada manual prevalece sobre origem de lição', () => {
    const local = word({ source: 'lesson' });
    const remote = word({ source: 'manual' });
    const { snapshot } = reconcileSnapshots(snap({ vocabulary: [local] }), snap({ vocabulary: [remote] }));
    expect(snapshot.vocabulary[0].source).toBe('manual');
  });
});

/* ---------- conversas do tutor ---------- */

describe('reconcileSnapshots — conversas', () => {
  it('mensagens de ambos os dispositivos são unidas por id', () => {
    const local = session({ messages: [message()] });
    const remote = session({ messages: [message({ id: 'msg-2', role: 'tutor', text: 'Olá!', timestamp: '2026-11-01T10:00:45.000Z' })] });
    const { snapshot } = reconcileSnapshots(snap({ sessions: [local] }), snap({ sessions: [remote] }));
    expect(snapshot.sessions[0].messages.map((m) => m.id).sort()).toEqual(['msg-1', 'msg-2']);
    expect(snapshot.sessions[0].updatedAt >= '2026-11-01T10:05:00.000Z').toBe(true);
  });

  it('resumo divergente: fica o local e o conflito é reportado', () => {
    const local = session({ summary: 'Resumo local' });
    const remote = session({ summary: 'Resumo da nuvem' });
    const { snapshot, report } = reconcileSnapshots(snap({ sessions: [local] }), snap({ sessions: [remote] }));
    expect(snapshot.sessions[0].summary).toBe('Resumo local');
    expect(report.conflicts.some((c) => c.kind === 'session-summary')).toBe(true);
  });

  it('meta divergente (dificuldade): fica o local e o conflito é reportado', () => {
    const local = session({ difficulty: 'intermediate' });
    const remote = session({ difficulty: 'advanced' });
    const { snapshot, report } = reconcileSnapshots(snap({ sessions: [local] }), snap({ sessions: [remote] }));
    expect(snapshot.sessions[0].difficulty).toBe('intermediate');
    expect(report.conflicts.some((c) => c.kind === 'session-meta')).toBe(true);
  });

  it('mensagem com mesmo id e conteúdo diferente: ambas mantidas, reportadas', () => {
    const local = session({ messages: [message({ text: 'versão local' })] });
    const remote = session({ messages: [message({ text: 'versão nuvem' })] });
    const { snapshot, report } = reconcileSnapshots(snap({ sessions: [local] }), snap({ sessions: [remote] }));
    expect(snapshot.sessions[0].messages).toHaveLength(2);
    expect(report.conflicts.some((c) => c.kind === 'session-message-id-collision')).toBe(true);
  });
});

/* ---------- perfil ---------- */

describe('reconcileSnapshots — perfil', () => {
  it('preferências divergentes: fica o local e o conflito lista os campos', () => {
    const local = profile({ level: 'intermediate', goal: 'fluency' });
    const remote = profile({ level: 'beginner', goal: 'travel' });
    const { snapshot, report } = reconcileSnapshots(snap({ profile: local }), snap({ profile: remote }));
    expect(snapshot.profile.level).toBe('intermediate');
    expect(report.profileOutcome).toBe('kept-local');
    const conflict = report.conflicts.find((c) => c.kind === 'profile-different');
    expect(conflict?.message).toContain('level');
    expect(conflict?.message).toContain('goal');
  });
});

/* ---------- determinismo, idempotência e segurança ---------- */

describe('reconcileSnapshots — garantias', () => {
  const richLocal = () => snap({
    completions: [completion({ lessonId: 'a' }), completion({ lessonId: 'b' })],
    attempts: [attempt({ id: 1, lessonId: 'a', timestamp: '2026-11-01T10:01:00.000Z' }), attempt({ id: 2, lessonId: 'b', timestamp: '2026-11-02T10:01:00.000Z' })],
    vocabulary: [word({ id: 'en:one', term: 'one', createdAt: '2026-11-01T10:00:00.000Z' }), word({ id: 'en:two', term: 'two', createdAt: '2026-11-02T10:00:00.000Z' })],
    sessions: [session({ id: 's1' }), session({ id: 's2', createdAt: '2026-11-02T10:00:00.000Z' })],
  });
  const richRemote = () => snap({
    completions: [completion({ lessonId: 'b', xpAwarded: 25 }), completion({ lessonId: 'c' })],
    attempts: [attempt({ id: 2, lessonId: 'b', timestamp: '2026-11-02T10:01:00.000Z' }), attempt({ id: 3, lessonId: 'c', timestamp: '2026-11-03T10:01:00.000Z' })],
    vocabulary: [word({ id: 'en:two', term: 'two', familiarity: 3 }), word({ id: 'en:three', term: 'three', createdAt: '2026-11-03T10:00:00.000Z' })],
    sessions: [session({ id: 's2', messages: [message({ id: 'm-remote' })] }), session({ id: 's3', createdAt: '2026-11-03T10:00:00.000Z' })],
  });

  it('idempotente: reconciliar de novo com a nuvem não muda nada', () => {
    const first = reconcileSnapshots(richLocal(), richRemote());
    const second = reconcileSnapshots(first.snapshot, richRemote());
    expect(sig(second.snapshot)).toBe(sig(first.snapshot));
    const third = reconcileSnapshots(second.snapshot, second.snapshot);
    expect(sig(third.snapshot)).toBe(sig(second.snapshot));
  });

  it('ordem dos registos de entrada não afecta o resultado (permutações)', () => {
    const rng = mulberry32(42);
    const baseline = sig(reconcileSnapshots(richLocal(), richRemote()).snapshot);
    for (let i = 0; i < 25; i += 1) {
      const l = richLocal();
      const r = richRemote();
      const permuted = reconcileSnapshots(
        { ...l, completions: shuffled(l.completions, rng), attempts: shuffled(l.attempts, rng), vocabulary: shuffled(l.vocabulary, rng), sessions: shuffled(l.sessions, rng) },
        { ...r, completions: shuffled(r.completions, rng), attempts: shuffled(r.attempts, rng), vocabulary: shuffled(r.vocabulary, rng), sessions: shuffled(r.sessions, rng) },
      );
      expect(sig(permuted.snapshot)).toBe(baseline);
    }
  });

  it('o resultado é sempre um backup válido que o servidor também aceita', () => {
    const { snapshot } = reconcileSnapshots(richLocal(), richRemote());
    expect(snapshot.version).toBe(1);
    expect(snapshot.exportedAt).toBeTruthy();
    expect(snapshot.attempts.every((a) => typeof a.id === 'number')).toBe(true);
  });

  it('dados inválidos fazem a fusão falhar em vez de corromper (local fica intacto)', () => {
    const broken = snap({ attempts: [{ ...attempt(), durationMs: -1 }] });
    expect(() => reconcileSnapshots(snap(), broken)).toThrow();
  });

  it('assinatura de dados ignora exportedAt', () => {
    const a = snap({ exportedAt: '2026-11-05T00:00:00.000Z' });
    const b = snap({ exportedAt: '2030-01-01T00:00:00.000Z' });
    expect(sig(a)).toBe(sig(b));
  });
});
