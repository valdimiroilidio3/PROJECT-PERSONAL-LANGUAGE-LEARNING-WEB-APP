import type { Analytics } from './analytics';
import { deriveErrorProfile, recommendLesson } from './analytics';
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
        description: overdue.length > 0
          ? `${overdue.length} ${overdue.length === 1 ? 'está' : 'estão'} atrasadas e correm risco de esquecimento${consolidating > 0 ? `; ${consolidating} a pedir consolidação` : ''}.`
          : `${consolidating > 0 ? `${consolidating} a pedir consolidação pela tua evidência de erros.` : 'Palavras novas na rotação de revisão espaçada.'}`,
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
      description: `Com ${profile.dailyGoalMinutes} min por dia, uma sessão curta de revisão rende mais do que uma lição inteira.`,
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

  return { primary, lesson, review, difficulty };
}

/**
 * Passo recomendado único (compatível com o dashboard). Internamente usa o
 * mesmo plano — a prioridade pedagógica é decidida uma só vez.
 */
export function getNextStep(input: NextStepInput): NextStep {
  return getLearningPlan(input).primary;
}
