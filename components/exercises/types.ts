import type { SubmittedAnswer } from '@/lib/scoring';
export interface ExerciseProps<T> {
  exercise: T;
  chosen: string | null;
  correctAnswer: string;
  onSubmit: (answer: SubmittedAnswer) => void;
}
