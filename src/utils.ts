import { LANGUAGE_META, type AppData, type DayActivity, type Word, type WordLangCode } from './types';

export function todayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getLast7Days(): string[] {
  const keys: string[] = [];
  const d = new Date();
  for (let i = 6; i >= 0; i--) {
    const copy = new Date(d);
    copy.setDate(d.getDate() - i);
    keys.push(todayKey(copy));
  }
  return keys;
}

export function shortDayLabel(key: string, lang: 'ar' | 'en'): string {
  const [y, m, d] = key.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString(lang === 'ar' ? 'ar-SA' : 'en-US', { weekday: 'short' });
}

export function generateId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function updateActivityAndStreak(
  data: AppData,
  delta: Partial<DayActivity>
): Pick<AppData, 'activity' | 'streak'> {
  const key = todayKey();
  const prev = data.activity[key] || { reviewed: 0, added: 0, quizzes: 0 };
  const nextActivity: Record<string, DayActivity> = {
    ...data.activity,
    [key]: {
      reviewed: prev.reviewed + (delta.reviewed || 0),
      added: prev.added + (delta.added || 0),
      quizzes: prev.quizzes + (delta.quizzes || 0),
    },
  };

  let { current, best, lastDate } = data.streak;
  if ((delta.reviewed || 0) > 0 || (delta.quizzes || 0) > 0) {
    if (lastDate !== key) {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yKey = todayKey(yesterday);
      current = lastDate === yKey ? current + 1 : 1;
      best = Math.max(best, current);
      lastDate = key;
    }
  }

  return {
    activity: nextActivity,
    streak: { current, best, lastDate },
  };
}

export function speakText(text: string, langCode: WordLangCode = 'en'): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    const meta = LANGUAGE_META[langCode] || LANGUAGE_META.en;
    utter.lang = meta.bcp47;
    utter.rate = 0.92;
    const voices = window.speechSynthesis.getVoices();
    const matching = voices.find((v) => v.lang.toLowerCase().startsWith(meta.bcp47.split('-')[0]));
    if (matching) utter.voice = matching;
    window.speechSynthesis.speak(utter);
  } catch {
    // ignore speech errors
  }
}

export function playTone(type: 'success' | 'error' | 'flip', enabled = true): void {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === 'success') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(783.99, ctx.currentTime + 0.14);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
      osc.start();
      osc.stop(ctx.currentTime + 0.29);
    } else if (type === 'error') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(240, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(175, ctx.currentTime + 0.18);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.24);
      osc.start();
      osc.stop(ctx.currentTime + 0.25);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, ctx.currentTime);
      gain.gain.setValueAtTime(0.03, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
      osc.start();
      osc.stop(ctx.currentTime + 0.09);
    }
    osc.onended = () => ctx.close().catch(() => {});
  } catch {
    // ignore audio context errors
  }
}

export function normalizeAnswer(input: string): string {
  return input
    .trim()
    .toLowerCase()
    // Strip Arabic diacritics (tashkeel)
    .replace(/[\u064B-\u065F\u0670]/g, '')
    // Normalize Arabic alef variants
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function checkTypingMatch(userAnswer: string, target: string): boolean {
  const normUser = normalizeAnswer(userAnswer);
  if (!normUser) return false;
  // Accept any alternative separated by / or , or ؛
  const candidates = target
    .split(/[\/,،؛;]+/)
    .map(normalizeAnswer)
    .filter(Boolean);
  if (candidates.includes(normUser)) return true;
  if (normUser === normalizeAnswer(target)) return true;
  // Allow slight typo (Levenshtein <= 1 for words >= 5 chars)
  return candidates.some((c) => {
    if (c.length >= 5 && normUser.length >= 4 && levenshtein(normUser, c) <= 1) return true;
    return false;
  });
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

export function formatNextReview(dueAt: number, lang: 'ar' | 'en'): string {
  const diff = dueAt - Date.now();
  if (diff <= 0) return lang === 'ar' ? 'الآن' : 'Now';
  const mins = Math.round(diff / 60000);
  if (mins < 60) return lang === 'ar' ? `بعد ${mins} د` : `in ${mins}m`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return lang === 'ar' ? `بعد ${hrs} س` : `in ${hrs}h`;
  const days = Math.round(hrs / 24);
  return lang === 'ar' ? `بعد ${days} ي` : `in ${days}d`;
}

export function downloadTextFile(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function wordsToCSV(words: Word[]): string {
  const header = ['term', 'meaning', 'language', 'category', 'pronunciation', 'example', 'notes'];
  const escape = (v: string) => `"${(v || '').replace(/"/g, '""')}"`;
  const rows = words.map((w) =>
    [w.term, w.meaning, w.language, w.category, w.pronunciation || '', w.example || '', w.notes || '']
      .map(escape)
      .join(',')
  );
  return '\uFEFF' + [header.join(','), ...rows].join('\r\n');
}

export function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  result.push(cur);
  return result.map((s) => s.trim());
}

export function generateICS(times: string[], lang: 'ar' | 'en'): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const stamp = `${y}${m}${d}T120000Z`;
  const safeTimes = times.length > 0 ? times : ['09:00', '17:00'];

  const events = safeTimes.map((t, idx) => {
    const [hh = '09', mm = '00'] = t.split(':');
    const startTotal = Number(hh) * 60 + Number(mm);
    const endTotal = (startTotal + 10) % (24 * 60);
    const startH = String(Math.floor(startTotal / 60)).padStart(2, '0');
    const startM = String(startTotal % 60).padStart(2, '0');
    const endH = String(Math.floor(endTotal / 60)).padStart(2, '0');
    const endM = String(endTotal % 60).padStart(2, '0');
    const dtStart = `${y}${m}${d}T${startH}${startM}00`;
    const dtEnd = `${y}${m}${d}T${endH}${endM}00`;
    const summary = lang === 'ar' ? 'مداد — وقت مراجعة كلماتك' : 'Midad — Vocabulary Review Time';
    const desc =
      lang === 'ar'
        ? 'افتح تطبيق مداد لمراجعة الكلمات الجديدة وإجراء اختبار سريع.'
        : 'Open Midad to review your new words and take a quick quiz.';
    return [
      'BEGIN:VEVENT',
      `UID:midad-reminder-${idx}-${stamp}@midad.app`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${dtStart}`,
      `DTEND:${dtEnd}`,
      'RRULE:FREQ=DAILY',
      `SUMMARY:${summary}`,
      `DESCRIPTION:${desc}`,
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${summary}`,
      'TRIGGER:-PT0M',
      'END:VALARM',
      'END:VEVENT',
    ].join('\r\n');
  });

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Midad//Vocabulary Journal//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${lang === 'ar' ? 'تذكيرات مداد' : 'Midad Reminders'}`,
    ...events,
    'END:VCALENDAR',
  ].join('\r\n');
}

export function isQuietHours(quietStart: string, quietEnd: string, date = new Date()): boolean {
  const [sh, sm] = quietStart.split(':').map(Number);
  const [eh, em] = quietEnd.split(':').map(Number);
  const nowMin = date.getHours() * 60 + date.getMinutes();
  const startMin = sh * 60 + sm;
  const endMin = eh * 60 + em;
  if (startMin === endMin) return false;
  if (startMin < endMin) return nowMin >= startMin && nowMin < endMin;
  return nowMin >= startMin || nowMin < endMin; // crosses midnight
}

export function shouldShowQuizNudge(data: AppData): boolean {
  if (data.words.length < 3) return false;
  const { quizReminderEveryWords, quizReminderEveryDays } = data.settings.notifications;
  if (data.wordsAddedSinceQuiz >= quizReminderEveryWords) return true;
  if (!data.lastQuizAt) return data.words.length >= 4;
  const daysSince = (Date.now() - data.lastQuizAt) / (24 * 60 * 60 * 1000);
  return daysSince >= quizReminderEveryDays;
}

export function detectTextDir(text: string): 'rtl' | 'ltr' {
  return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(text) ? 'rtl' : 'ltr';
}
