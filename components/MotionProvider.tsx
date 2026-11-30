'use client';

import { MotionConfig } from 'framer-motion';
import { useResolvedReduceMotion } from '@/lib/theme';

/** Liga a preferência de redução de movimento (sistema + ajuste manual) ao framer-motion. */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  const reduce = useResolvedReduceMotion();
  return <MotionConfig reducedMotion={reduce ? 'always' : 'user'}>{children}</MotionConfig>;
}
