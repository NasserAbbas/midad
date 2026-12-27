import { createInitialData, DEFAULT_SETTINGS } from './seed';
import type { AppData } from './types';

const STORAGE_KEY = 'midad_app_data_v1';

export function loadAppData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialData();
    const parsed = JSON.parse(raw) as Partial<AppData>;
    return {
      words: Array.isArray(parsed.words) ? parsed.words : [],
      quizHistory: Array.isArray(parsed.quizHistory) ? parsed.quizHistory : [],
      activity: parsed.activity && typeof parsed.activity === 'object' ? parsed.activity : {},
      lastQuizAt: parsed.lastQuizAt ?? null,
      wordsAddedSinceQuiz: parsed.wordsAddedSinceQuiz ?? 0,
      streak: parsed.streak || { current: 0, best: 0, lastDate: null },
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings || {}),
        notifications: {
          ...DEFAULT_SETTINGS.notifications,
          ...(parsed.settings?.notifications || {}),
        },
      },
    };
  } catch {
    return createInitialData();
  }
}

export function saveAppData(data: AppData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // storage quota exceeded or blocked
  }
}
