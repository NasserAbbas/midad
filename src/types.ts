export type UILang = 'ar' | 'en';
export type ThemeMode = 'light' | 'dark' | 'system';
export type TabId = 'home' | 'words' | 'review' | 'quiz' | 'settings';
export type WordLangCode = 'en' | 'ar' | 'fr' | 'de' | 'es' | 'tr' | 'it' | 'ja' | 'ko' | 'other';
export type WordCategory = 'general' | 'daily' | 'work' | 'travel' | 'academic' | 'idiom';
export type Rating = 'again' | 'hard' | 'good' | 'easy';
export type QuizMode = 'mcq' | 'type' | 'listen' | 'mixed';
export type QuizDirection = 'termToMeaning' | 'meaningToTerm' | 'mixed';
export type QuizScope = 'all' | 'due' | 'weak' | 'starred' | string; // lang:<code > or cat:<code>

export interface SM2State {
  reps: number;
  interval: number; // in days (fractional allowed for learning steps)
  ease: number;
  dueAt: number; // epoch ms
  lastReviewedAt: number | null;
  lapses: number;
}

export interface WordStats {
  seen: number;
  correct: number;
  wrong: number;
}

export interface Word {
  id: string;
  term: string;
  meaning: string;
  pronunciation?: string;
  example?: string;
  notes?: string;
  language: WordLangCode;
  category: WordCategory;
  starred: boolean;
  createdAt: number;
  sm2: SM2State;
  stats: WordStats;
}

export interface QuizResult {
  id: string;
  date: number;
  total: number;
  correct: number;
  mode: QuizMode;
  wrongWordIds: string[];
}

export interface NotificationSettings {
  enabled: boolean;
  mode: 'due' | 'random' | 'weak' | 'quiz';
  scheduleType: 'interval' | 'times';
  intervalMinutes: number;
  customTimes: string[]; // HH:MM
  quietStart: string; // HH:MM
  quietEnd: string; // HH:MM
  quizReminderEveryWords: number;
  quizReminderEveryDays: number;
  lastNotifiedAt: number | null;
  lastNotifiedWordId: string | null;
}

export interface AppSettings {
  uiLang: UILang;
  theme: ThemeMode;
  dailyGoal: number;
  autoSpeak: boolean;
  soundEffects: boolean;
  notifications: NotificationSettings;
}

export interface DayActivity {
  reviewed: number;
  added: number;
  quizzes: number;
}

export interface AppData {
  words: Word[];
  quizHistory: QuizResult[];
  activity: Record<string, DayActivity>; // YYYY-MM-DD
  settings: AppSettings;
  lastQuizAt: number | null;
  wordsAddedSinceQuiz: number;
  streak: {
    current: number;
    best: number;
    lastDate: string | null;
  };
}

export const LANGUAGE_META: Record<
  WordLangCode,
  { ar: string; en: string; bcp47: string; dir: 'ltr' | 'rtl' }
> = {
  en: { ar: 'الإنجليزية', en: 'English', bcp47: 'en-US', dir: 'ltr' },
  ar: { ar: 'العربية', en: 'Arabic', bcp47: 'ar-SA', dir: 'rtl' },
  fr: { ar: 'الفرنسية', en: 'French', bcp47: 'fr-FR', dir: 'ltr' },
  de: { ar: 'الألمانية', en: 'German', bcp47: 'de-DE', dir: 'ltr' },
  es: { ar: 'الإسبانية', en: 'Spanish', bcp47: 'es-ES', dir: 'ltr' },
  tr: { ar: 'التركية', en: 'Turkish', bcp47: 'tr-TR', dir: 'ltr' },
  it: { ar: 'الإيطالية', en: 'Italian', bcp47: 'it-IT', dir: 'ltr' },
  ja: { ar: 'اليابانية', en: 'Japanese', bcp47: 'ja-JP', dir: 'ltr' },
  ko: { ar: 'الكورية', en: 'Korean', bcp47: 'ko-KR', dir: 'ltr' },
  other: { ar: 'أخرى', en: 'Other', bcp47: 'en-US', dir: 'auto' as 'ltr' },
};

export const CATEGORY_META: Record<WordCategory, { ar: string; en: string }> = {
  general: { ar: 'عام', en: 'General' },
  daily: { ar: 'يومي', en: 'Daily Life' },
  work: { ar: 'عمل', en: 'Work' },
  travel: { ar: 'سفر', en: 'Travel' },
  academic: { ar: 'أكاديمي', en: 'Academic' },
  idiom: { ar: 'تعبير', en: 'Idiom' },
};
