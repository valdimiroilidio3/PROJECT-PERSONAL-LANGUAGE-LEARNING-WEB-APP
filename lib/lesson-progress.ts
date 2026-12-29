import type { Lesson, LessonCompletion } from './types';

/** Only completions belonging to this curriculum and language can affect it. */
export function packCompletions(completions: LessonCompletion[], lessons: Lesson[]): LessonCompletion[] {
  const ids = new Set(lessons.map((lesson) => lesson.id));
  const language = lessons[0]?.languageId ?? 'en';
  return completions.filter((item) => ids.has(item.lessonId) && (item.languageId ?? 'en') === language);
}

/** Unlock decisions are shared by lesson access, recommendations and journey UI. */
export function isUnlockedInPack(lessonId: string, lessons: Lesson[], completedIds: ReadonlySet<string>): boolean {
  const index = lessons.findIndex((lesson) => lesson.id === lessonId);
  if (index < 0) return false;
  return index === 0 || completedIds.has(lessons[index - 1].id) || completedIds.has(lessonId);
}
