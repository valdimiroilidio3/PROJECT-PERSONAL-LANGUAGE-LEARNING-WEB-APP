'use client';

import { useMemo } from 'react';
import { HomeJourney } from '@/components/HomeJourney';
import { useApp } from '@/components/AppContext';
import { recommendLesson } from '@/lib/analytics';
import { lessonsFor } from '@/lib/content';

export default function DashboardPage() {
  const { profile, completions } = useApp();
  const lessons = useMemo(() => lessonsFor(profile.targetLanguage), [profile.targetLanguage]);
  const recommended = useMemo(() => recommendLesson(profile, lessons, completions), [profile, lessons, completions]);

  return <HomeJourney lessons={lessons} completions={completions} currentId={recommended.id} />;
}
