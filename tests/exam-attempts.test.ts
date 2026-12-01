import { describe, expect, it } from 'vitest';
import { buildExamAttempts, examFor, scoreExam } from '../lib/exams';
import { buildEvents, deriveAnalytics, weeklyActivity } from '../lib/analytics';
import type { Attempt } from '../lib/types';

const exam = examFor('en', 'A1');

if (!exam) throw new Error('Simulado A1 de inglês em falta no currículo.');

const fullDurationMs = 7 * 60 * 1000;
// Respostas: metade certas — o XP somado tem de vir da tentativa -complete.
const answers = Object.fromEntries(exam.questions.map((question, index) => [question.id, index % 2 === 0 ? question.correctIndex : (question.correctIndex + 1) % question.options.length]));

describe('buildExamAttempts — integridade das métricas do simulado', () => {
  const result = scoreExam(exam, answers);
  const attempts = buildExamAttempts(exam, answers, result, fullDurationMs);

  it('gera uma tentativa por pergunta mais a tentativa -complete', () => {
    expect(attempts).toHaveLength(exam.questions.length + 1);
    expect(attempts.filter((a) => a.exerciseId === `${exam.id}-complete`)).toHaveLength(1);
  });

  it('os minutos só contam uma vez: tentativas por pergunta levam durationMs 0', () => {
    for (const attempt of attempts.filter((a) => a.exerciseId.endsWith(`-q${1}`) || /-q\d+$/.test(a.exerciseId))) {
      expect(attempt.durationMs).toBe(0);
    }
    const complete = attempts.find((a) => a.exerciseId === `${exam.id}-complete`);
    expect(complete?.durationMs).toBe(fullDurationMs);
  });

  it('XP apenas na tentativa -complete — soma = resultado do simulado', () => {
    const perQuestionXp = attempts.filter((a) => /-q\d+$/.test(a.exerciseId)).reduce((sum, a) => sum + a.xpAwarded, 0);
    expect(perQuestionXp).toBe(0);
    expect(attempts.find((a) => a.exerciseId === `${exam.id}-complete`)?.xpAwarded).toBe(result.xp);
  });

  it('percorrer as tentativas derivadas não duplica os minutos estudados na analítica', () => {
    const timestamp = new Date().toISOString(); // data atual → dentro de qualquer janela de 7 dias
    const hydrated: Attempt[] = attempts.map((item, index) => ({ ...item, id: index + 1, timestamp }));
    const analytics = deriveAnalytics([], hydrated, []);
    expect(analytics.studyMinutes).toBe(Math.round(fullDurationMs / 60_000));
    // Na janela de 7 dias os mesmos eventos não somam o dobro dos minutos.
    const week = weeklyActivity(buildEvents([], hydrated));
    expect(week.reduce((sum, day) => sum + day.minutes, 0)).toBe(7);
  });

  it('-complete mantém a identidade "N/M" que os painéis de simulado esperam', () => {
    const complete = attempts.find((a) => a.exerciseId === `${exam.id}-complete`);
    expect(complete?.userAnswer).toMatch(/^\d+\/\d+$/);
    expect(complete?.correctAnswer).toMatch(/^≥ /);
  });
});

