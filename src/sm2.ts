import type { Rating, SM2State, Word } from './types';

const DAY_MS = 24 * 60 * 60 * 1000;
const MIN_MS = 60 * 1000;

export function createInitialSM2(now = Date.now()): SM2State {
  return {
    reps: 0,
    interval: 0,
    ease: 2.5,
    dueAt: now,
    lastReviewedAt: null,
    lapses: 0,
  };
}

/**
 * Simplified SM-2 spaced repetition update.
 * Returns new SM2State with realistic intervals so daily reminders surface words you're about to forget.
 */
export function applySM2(state: SM2State, rating: Rating, now = Date.now()): SM2State {
  let { reps, interval, ease, lapses } = state;

  if (rating === 'again') {
    reps = 0;
    interval = 10 / (24 * 60); // 10 minutes
    ease = Math.max(1.3, ease - 0.2);
    lapses += 1;
    return {
      reps,
      interval,
      ease,
      lapses,
      lastReviewedAt: now,
      dueAt: now + 10 * MIN_MS,
    };
  }

  if (rating === 'hard') {
    if (reps === 0) {
      interval = 0.5; // 12 hours
      reps = 1;
    } else {
      interval = Math.max(1, Math.round(interval * 1.2));
      reps += 1;
    }
    ease = Math.max(1.3, ease - 0.15);
  } else if (rating === 'good') {
    if (reps === 0) {
      interval = 1;
    } else if (reps === 1) {
      interval = 3;
    } else {
      interval = Math.round(interval * ease);
    }
    reps += 1;
  } else {
    // easy
    if (reps === 0) {
      interval = 4;
    } else if (reps === 1) {
      interval = 7;
    } else {
      interval = Math.round(interval * ease * 1.3);
    }
    reps += 1;
    ease = Math.min(3.2, ease + 0.15);
  }

  return {
    reps,
    interval,
    ease,
    lapses,
    lastReviewedAt: now,
    dueAt: now + Math.round(interval * DAY_MS),
  };
}

export function previewIntervalLabel(state: SM2State, rating: Rating, lang: 'ar' | 'en'): string {
  const next = applySM2(state, rating, 0);
  const diffMin = Math.round(next.dueAt / MIN_MS);
  if (diffMin < 60) return lang === 'ar' ? `${diffMin} د` : `${diffMin}m`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return lang === 'ar' ? `${diffHr} س` : `${diffHr}h`;
  const diffDay = Math.round(diffHr / 24);
  if (diffDay < 30) return lang === 'ar' ? `${diffDay} ي` : `${diffDay}d`;
  const diffMonth = Math.round(diffDay / 30);
  return lang === 'ar' ? `${diffMonth} ش` : `${diffMonth}mo`;
}

export function isWordDue(word: Word, now = Date.now()): boolean {
  return word.sm2.dueAt <= now;
}

export function isWordMastered(word: Word): boolean {
  return word.sm2.reps >= 3 && word.sm2.interval >= 6;
}

export function isWordNew(word: Word): boolean {
  return word.stats.seen === 0 && word.sm2.reps === 0;
}

export function isWordWeak(word: Word): boolean {
  if (word.sm2.lapses >= 2) return true;
  if (word.stats.seen >= 2 && word.stats.wrong / word.stats.seen >= 0.35) return true;
  return word.stats.wrong > word.stats.correct && word.stats.wrong >= 1;
}

export function getMasteryPercent(word: Word): number {
  if (word.stats.seen === 0 && word.sm2.reps === 0) return 0;
  const repScore = Math.min(1, word.sm2.reps / 4);
  const accScore = word.stats.seen > 0 ? word.stats.correct / word.stats.seen : 0.5;
  return Math.round((repScore * 0.65 + accScore * 0.35) * 100);
}
