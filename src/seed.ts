import { createInitialSM2 } from './sm2';
import type { AppData, AppSettings, Word } from './types';

export const DEFAULT_SETTINGS: AppSettings = {
  uiLang: 'ar',
  theme: 'light',
  dailyGoal: 10,
  autoSpeak: false,
  soundEffects: true,
  notifications: {
    enabled: false,
    mode: 'due',
    scheduleType: 'times',
    intervalMinutes: 120,
    customTimes: ['09:00', '13:30', '18:00', '21:00'],
    quietStart: '22:30',
    quietEnd: '08:00',
    quizReminderEveryWords: 5,
    quizReminderEveryDays: 2,
    lastNotifiedAt: null,
    lastNotifiedWordId: null,
  },
};

export function createSeedWords(): Word[] {
  const now = Date.now();
  const hour = 3600 * 1000;
  const sample: Array<Omit<Word, 'id' | 'createdAt' | 'sm2' | 'stats' | 'starred'>> = [
    {
      term: 'Resilient',
      meaning: 'مرن / قادر على النهوض والتكيّف',
      pronunciation: 'ri-ZIL-yent',
      example: 'She remained resilient even during the hardest months.',
      notes: 'تذكّرها من قدرتها على العودة كالنابض',
      language: 'en',
      category: 'daily',
    },
    {
      term: 'Ephemeral',
      meaning: 'عابر / سريع الزوال',
      pronunciation: 'ih-FEM-er-ul',
      example: 'Morning mist is ephemeral and vanishes with the sun.',
      notes: 'عكس دائم (Permanent)',
      language: 'en',
      category: 'academic',
    },
    {
      term: 'Serendipity',
      meaning: 'صدفة جميلة غير متوقعة',
      pronunciation: 'ser-en-DIP-ih-tee',
      example: 'Finding that quiet café was pure serendipity.',
      notes: 'موقف رائع لم تخطط له',
      language: 'en',
      category: 'idiom',
    },
    {
      term: 'Concise',
      meaning: 'موجز وواضح بدون إطالة',
      pronunciation: 'kun-SYSE',
      example: 'Please keep your summary concise and easy to scan.',
      notes: 'مفيدة جداً في الإيميلات والعمل',
      language: 'en',
      category: 'work',
    },
    {
      term: 'Itinerary',
      meaning: 'برنامج أو خطة السفر',
      pronunciation: 'eye-TIN-er-air-ee',
      example: 'We shared our travel itinerary with the family.',
      language: 'en',
      category: 'travel',
    },
    {
      term: 'Perseverance',
      meaning: 'المثابرة والإصرار',
      pronunciation: 'per-suh-VEER-uns',
      example: 'Fluency comes from daily perseverance, not luck.',
      language: 'en',
      category: 'general',
    },
    {
      term: 'مُثابرة',
      meaning: 'Steadfast persistence and effort',
      pronunciation: 'mu-thaa-ba-ra',
      example: 'المثابرة اليومية هي سر إتقان أي لغة.',
      language: 'ar',
      category: 'daily',
    },
    {
      term: 'Break the ice',
      meaning: 'كسر الجليد / بدء الحديث بلطف',
      example: 'A light joke helped break the ice at the meeting.',
      language: 'en',
      category: 'idiom',
    },
  ];

  return sample.map((item, idx) => ({
    ...item,
    id: `seed-${idx + 1}`,
    starred: idx === 0 || idx === 2,
    createdAt: now - (sample.length - idx) * hour * 6,
    sm2: {
      ...createInitialSM2(now - (idx < 4 ? hour * 2 : 0)),
      dueAt: now - (idx < 5 ? hour : -hour * 12),
    },
    stats: { seen: 0, correct: 0, wrong: 0 },
  }));
}

export function createInitialData(): AppData {
  return {
    words: createSeedWords(),
    quizHistory: [],
    activity: {},
    settings: DEFAULT_SETTINGS,
    lastQuizAt: null,
    wordsAddedSinceQuiz: 0,
    streak: {
      current: 0,
      best: 0,
      lastDate: null,
    },
  };
}
