import type { Analytics } from './analytics';
import { dateKey, deriveErrorProfile, recommendLesson } from './analytics';
import { eligibleReviewCount, isOverdue, wordStatus } from './srs';
import type { Lesson, LessonCompletion, Attempt, Profile, VocabularyItem } from './types';

export interface NextStep {
  id: 'review' | 'mistakes' | 'weak-skill' | 'lesson' | 'all-caught-up';
  title: string;
  description: string;
  href: string;
  cta: string;
  reason: string;
}

interface NextStepInput {
  analytics: Analytics;
  profile: Profile;
  lessons: Lesson[];
  completions: LessonCompletion[];
  attempts: Attempt[];
  vocabulary: VocabularyItem[];
  now?: Date;
}

export interface LearningPlan {
  /**
   * Prioridade pedagógica do momento (regras determinísticas abaixo).
   * Nunca esconde o caminho curricular — ver `lesson`.
   */
  primary: NextStep;
  /** Próxima lição permitida pela ordem do currículo. null quando está tudo concluído. */
  lesson: NextStep | null;
  /** Revisão pendente, apresentada como ALTERNATIVA ao caminho. null quando não há palavras elegíveis. */
  review: NextStep | null;
  /** Dificuldade repetida detetada nas tentativas, ou null sem evidência suficiente. */
  difficulty: NextStep | null;
}

/**
 * Regras determinísticas, por ordem de prioridade pedagógica:
 * 1. ≥5 palavras atrasadas → rever (risco real de esquecimento);
 * 2. erro repetido registado → consolidar esse ponto;
 * 3. categoria fraca (<60% em ≥3 respostas) → lição da categoria;
 * 4. dificuldade por tipo de exercício com evidência → consolidar;
 * 5. pouco tempo diário disponível (≤5 min) e revisão pendente → sessão curta cabe;
 * 6. caso contrário → lição seguinte desbloqueada pelo currículo.
 * Anti-ciclo: depois de ≥3 ações de revisão HOJE (tentativas source='review' do
 * próprio dia), a revisão deixa de vencer — a lição volta a ser prioridade e a
 * revisão fica visível como alternativa. A motivação inclui hoje também palavras
 * frágeis (erros repetidos), em aprendizagem e prestes a vencer (48h) — tudo
 * derivado de dados guardados.
 * Toda a evidência vem de dados guardados — nada é inferido sem suporte.
 */
export function getLearningPlan({
  analytics,
  profile,
  lessons,
  completions,
  attempts,
  vocabulary,
  now = new Date(),
}: NextStepInput): LearningPlan {
  const overdue = vocabulary.filter((item) => isOverdue(item, now));
  const eligible = eligibleReviewCount(vocabulary, now);
  const consolidating = vocabulary.filter((item) => {
    const status = wordStatus(item, now);
    return status === 'consolidating' || status === 'review';
  }).length;
  // Palavras com erros repetidos — evidência fraca de domínio ainda não resolvida.
  const fragile = vocabulary.filter(
    (item) => item.incorrectCount >= 2 && wordStatus(item, now) !== 'mastered',
  ).length;
  // Palavras já praticadas mas sem domínio estável — evidência insuficiente.
  const learning = vocabulary.filter((item) => wordStatus(item, now) === 'learning').length;
  // Revisões a vencer nas próximas 48h — alimentam o motivo sem inventar dados.
  const dueSoon = vocabulary.filter((item) => {
    if (isOverdue(item, now)) return false;
    const delta = new Date(item.nextReviewAt).getTime() - now.getTime();
    return delta >= 0 && delta <= 48 * 60 * 60 * 1000;
  }).length;
  // Atividade real de hoje — anti-ciclo e enquadramento do objetivo diário.
  const todayKey = dateKey(now);
  const todaysAttempts = attempts.filter((attempt) => dateKey(attempt.timestamp) === todayKey);
  const todayMinutes = Math.round(todaysAttempts.reduce((sum, attempt) => sum + attempt.durationMs, 0) / 60_000);
  const reviewActionsToday = todaysAttempts.filter((attempt) => attempt.source === 'review').length;

  const completedCount = completions.length;
  const allDone = completedCount >= lessons.length;
  const recommended = recommendLesson(profile, lessons, completions);

  const lesson: NextStep | null = allDone
    ? null
    : {
        id: 'lesson',
        title: recommended.title,
        description: recommended.objective,
        href: `/lesson/${recommended.id}`,
        cta: 'Continuar lição',
        reason: `${completedCount} de ${lessons.length} lições concluídas.`,
      };

  const review: NextStep | null = eligible > 0
    ? {
        id: 'review',
        title: `Rever ${eligible} ${eligible === 1 ? 'palavra' : 'palavras'}`,
        description: [
          overdue.length > 0
            ? `${overdue.length} ${overdue.length === 1 ? 'está' : 'estão'} atrasada${overdue.length === 1 ? '' : 's'} e correm risco de esquecimento`
            : null,
          consolidating > 0 ? `${consolidating} a pedir consolidação` : null,
          fragile > 0 ? `${fragile} com erros repetidos` : null,
          learning > 0 && overdue.length === 0 ? `${learning} ainda sem domínio estável` : null,
          dueSoon > 0 ? `${dueSoon} a vencer nas próximas 48h` : null,
        ]
          .filter(Boolean)
          .join('; ') + '.',
        href: '/review',
        cta: 'Começar revisão',
        reason: overdue.length > 0
          ? `${overdue.length} palavras com data de revisão atingida.`
          : `${eligible} palavras elegíveis pela tua evidência.`,
      }
    : null;

  const repeated = analytics.mistakes.find((mistake) => mistake.count >= 2);
  const weak = analytics.weakest;
  const errorProfile = deriveErrorProfile(attempts);

  let difficulty: NextStep | null = null;
  if (repeated) {
    difficulty = {
      id: 'mistakes',
      title: 'Corrigir um erro repetido',
      description: `Revê a estrutura “${repeated.answer}”, que já falhaste ${repeated.count} vezes.`,
      href: '/review',
      cta: 'Praticar novamente',
      reason: `${repeated.count} erros registados para a mesma resposta.`,
    };
  } else if (weak && weak.total >= 3 && weak.accuracy < 60) {
    const candidate = lessons.find(
      (lesson) => lesson.category === weak.category && !completions.some((item) => item.lessonId === lesson.id),
    );
    difficulty = {
      id: 'weak-skill',
      title: candidate ? `Praticar ${candidate.title}` : `Consolidar ${weak.category}`,
      description: `A categoria ${weak.category} tem ${weak.accuracy}% de acerto em ${weak.total} respostas.`,
      href: candidate ? `/lesson/${candidate.id}` : '/review',
      cta: candidate ? 'Abrir lição' : 'Consolidar',
      reason: `${weak.accuracy}% de acerto em ${weak.category}.`,
    };
  } else if (errorProfile.weakest) {
    const bucket = errorProfile.weakest;
    difficulty = {
      id: 'weak-skill',
      title: `Consolidar ${bucket.label.toLowerCase()}`,
      description: bucket.recommendation,
      href: '/review',
      cta: 'Consolidar agora',
      reason: `${bucket.accuracy}% de acerto em ${bucket.total} respostas de ${bucket.label.toLowerCase()}.`,
    };
  }

  // Prioridade pedagógica (ver doc da função). O caminho curricular nunca é
  // removido — quando a revisão ganha, aparece como alternativa ao lado da lição.
  let primary: NextStep;
  if (overdue.length >= 5 && review) {
    primary = review;
  } else if (difficulty) {
    primary = difficulty;
  } else if (profile.dailyGoalMinutes <= 5 && review) {
    primary = {
      ...review,
      title: `Revisão curta · ${eligible} ${eligible === 1 ? 'palavra' : 'palavras'}`,
      description: `Com ${profile.dailyGoalMinutes} min por dia (hoje: ${todayMinutes} min), uma sessão curta de revisão rende mais do que uma lição inteira.`,
    };
  } else if (review && overdue.length > 0 && attempts.filter((attempt) => !attempt.correct).length === 0) {
    primary = review;
  } else if (lesson) {
    primary = lesson;
  } else {
    primary = {
      id: 'all-caught-up',
      title: 'Manter o inglês ativo',
      description: 'Concluíste todas as lições. Usa um cenário real para continuar a praticar.',
      href: '/practice',
      cta: 'Praticar cenário',
      reason: `${completedCount} de ${lessons.length} lições concluídas.`,
    };
  }

  // Anti-ciclo: se já houve ≥3 ações de revisão HOJE e a revisão venceria de
  // novo, alterna para a lição (com a revisão a continuar visível ao lado).
  // Fontes: tentativas de hoje com source='review' — um dado real e persistido.
  if (primary.id === 'review' && reviewActionsToday >= 3 && lesson) {
    primary = {
      ...lesson,
      reason: `Já fizeste ${reviewActionsToday} ações de revisão hoje — a lição seguinte volta a dar contexto novo; a revisão fica ao lado.`,
    };
  }

  return { primary, lesson, review, difficulty };
}

/**
 * Passo recomendado único (compatível com o dashboard). Internamente usa o
 * mesmo plano — a prioridade pedagógica é decidida uma só vez.
 */
export function getNextStep(input: NextStepInput): NextStep {
  return getLearningPlan(input).primary;
}
