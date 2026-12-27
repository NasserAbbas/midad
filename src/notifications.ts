import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { isWordDue, isWordWeak } from './sm2';
import type { AppData, Word } from './types';
import { isQuietHours } from './utils';

const CHANNEL_ID = 'midad-reminders';
const BASE_SCHEDULE_ID = 7000;
const TEST_NOTIF_ID = 9999;

export function isNativeApp(): boolean {
  return Capacitor.isNativePlatform();
}

export async function ensureNativeChannel(): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await LocalNotifications.createChannel({
      id: CHANNEL_ID,
      name: 'تذكيرات مداد · Midad Reminders',
      description: 'Daily vocabulary reminders and quiz alerts',
      importance: 4, // HIGH
      visibility: 1, // PUBLIC
      sound: undefined,
      vibration: true,
      lights: true,
      lightColor: '#E2B25A',
    });
  } catch {
    // channel may already exist or not supported
  }
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (isNativeApp()) return 'default'; // verified asynchronously via checkNotificationPermissionAsync
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

export async function checkNotificationPermissionAsync(): Promise<NotificationPermission | 'unsupported'> {
  if (isNativeApp()) {
    try {
      const res = await LocalNotifications.checkPermissions();
      if (res.display === 'granted') return 'granted';
      if (res.display === 'denied') return 'denied';
      return 'default';
    } catch {
      return 'default';
    }
  }
  return getNotificationPermission();
}

export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (isNativeApp()) {
    try {
      await ensureNativeChannel();
      const res = await LocalNotifications.requestPermissions();
      if (res.display === 'granted') return 'granted';
      if (res.display === 'denied') return 'denied';
      return 'default';
    } catch {
      return 'denied';
    }
  }
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function pickWordForNotification(data: AppData, excludeId?: string | null): Word | null {
  if (data.words.length === 0) return null;
  const { mode, lastNotifiedWordId } = data.settings.notifications;
  const avoidId = excludeId ?? lastNotifiedWordId;

  let pool: Word[] = [];
  if (mode === 'due') {
    pool = data.words.filter((w) => isWordDue(w));
  } else if (mode === 'weak') {
    pool = data.words.filter((w) => isWordWeak(w));
  }

  if (pool.length === 0) {
    pool = data.words;
  }

  const filtered = pool.length > 1 ? pool.filter((w) => w.id !== avoidId) : pool;
  const chosen = filtered[Math.floor(Math.random() * filtered.length)] || pool[0];
  return chosen || null;
}

function buildNotificationCopy(data: AppData, word?: Word, forceQuiz = false) {
  const lang = data.settings.uiLang;
  const isQuiz = forceQuiz || (data.settings.notifications.mode === 'quiz' && !word);

  if (isQuiz) {
    return {
      isQuiz: true,
      title: lang === 'ar' ? 'مداد · حان وقت الاختبار السريع!' : 'Midad · Quick Quiz Time!',
      body:
        lang === 'ar'
          ? `لديك ${data.words.length} كلمة في حافظتك. خصص دقيقة لتثبيت حفظك الآن.`
          : `You have ${data.words.length} saved words. Take 1 minute to test your memory!`,
    };
  }

  return {
    isQuiz: false,
    title:
      lang === 'ar'
        ? `مداد · هل تتذكّر: «${word?.term || ''}»؟`
        : `Midad · Remember “${word?.term || ''}”?`,
    body:
      lang === 'ar'
        ? 'اضغط هنا لتختبر نفسك وتتحقّق من المعنى.'
        : 'Tap to test yourself and reveal the meaning.',
  };
}

/**
 * Sync native Android scheduled alarms using Capacitor LocalNotifications.
 * Fires even when the app is completely closed and the phone is locked!
 */
export async function syncNativeScheduledNotifications(data: AppData): Promise<void> {
  if (!isNativeApp()) return;
  try {
    const pending = await LocalNotifications.getPending();
    const toCancel = pending.notifications
      .filter((item) => item.id >= BASE_SCHEDULE_ID && item.id < BASE_SCHEDULE_ID + 200)
      .map((item) => ({ id: item.id }));
    if (toCancel.length > 0) {
      await LocalNotifications.cancel({ notifications: toCancel });
    }

    const n = data.settings.notifications;
    if (!n.enabled || data.words.length === 0) return;

    const perm = await checkNotificationPermissionAsync();
    if (perm !== 'granted') return;

    await ensureNativeChannel();

    const pool = (() => {
      if (n.mode === 'due') {
        const d = data.words.filter((w) => isWordDue(w));
        return d.length > 0 ? d : data.words;
      }
      if (n.mode === 'weak') {
        const wk = data.words.filter((w) => isWordWeak(w));
        return wk.length > 0 ? wk : data.words;
      }
      return data.words;
    })();

    const notifications: Array<{
      id: number;
      title: string;
      body: string;
      channelId: string;
      smallIcon: string;
      extra: { type: 'word' | 'quiz'; wordId: string | null };
      schedule: { at?: Date; on?: { hour: number; minute: number }; repeats?: boolean; every?: 'day' | 'hour' };
    }> = [];

    if (n.scheduleType === 'times') {
      const times = n.customTimes.length > 0 ? n.customTimes : ['09:00', '17:00'];
      times.forEach((slot, idx) => {
        const [hh = '9', mm = '0'] = slot.split(':');
        const word = n.mode === 'quiz' ? undefined : pool[idx % pool.length];
        const copy = buildNotificationCopy(data, word, n.mode === 'quiz');
        notifications.push({
          id: BASE_SCHEDULE_ID + idx,
          title: copy.title,
          body: copy.body,
          channelId: CHANNEL_ID,
          smallIcon: 'ic_stat_midad',
          extra: { type: copy.isQuiz ? 'quiz' : 'word', wordId: word?.id || null },
          schedule: {
            on: { hour: Number(hh), minute: Number(mm) },
            repeats: true,
          },
        });
      });
    } else {
      // Pre-schedule next 24 interval notifications skipping quiet hours
      const stepMs = Math.max(30, n.intervalMinutes) * 60 * 1000;
      let cursor = Date.now() + stepMs;
      let count = 0;
      let safety = 0;
      while (count < 20 && safety < 120) {
        safety++;
        const dt = new Date(cursor);
        if (!isQuietHours(n.quietStart, n.quietEnd, dt)) {
          const word = n.mode === 'quiz' ? undefined : pool[count % pool.length];
          const copy = buildNotificationCopy(data, word, n.mode === 'quiz');
          notifications.push({
            id: BASE_SCHEDULE_ID + count,
            title: copy.title,
            body: copy.body,
            channelId: CHANNEL_ID,
            smallIcon: 'ic_stat_midad',
            extra: { type: copy.isQuiz ? 'quiz' : 'word', wordId: word?.id || null },
            schedule: { at: dt },
          });
          count++;
        }
        cursor += stepMs;
      }
    }

    if (notifications.length > 0) {
      await LocalNotifications.schedule({ notifications });
    }
  } catch {
    // ignore scheduling errors silently
  }
}

export async function sendMidadNotification(
  data: AppData,
  options?: { forceQuiz?: boolean; word?: Word }
): Promise<{ ok: boolean; word?: Word; type: 'word' | 'quiz' }> {
  const isQuiz = options?.forceQuiz || (data.settings.notifications.mode === 'quiz' && !options?.word);
  const chosenWord = isQuiz ? undefined : options?.word || pickWordForNotification(data) || undefined;
  if (!isQuiz && !chosenWord) return { ok: false, type: 'word' };

  const copy = buildNotificationCopy(data, chosenWord, isQuiz);

  // Native Android via Capacitor LocalNotifications
  if (isNativeApp()) {
    const perm = await checkNotificationPermissionAsync();
    if (perm !== 'granted') return { ok: false, type: copy.isQuiz ? 'quiz' : 'word' };
    try {
      await ensureNativeChannel();
      await LocalNotifications.schedule({
        notifications: [
          {
            id: TEST_NOTIF_ID,
            title: copy.title,
            body: copy.body,
            channelId: CHANNEL_ID,
            smallIcon: 'ic_stat_midad',
            extra: { type: copy.isQuiz ? 'quiz' : 'word', wordId: chosenWord?.id || null },
            schedule: { at: new Date(Date.now() + 800) },
          },
        ],
      });
      return { ok: true, word: chosenWord, type: copy.isQuiz ? 'quiz' : 'word' };
    } catch {
      return { ok: false, type: copy.isQuiz ? 'quiz' : 'word' };
    }
  }

  // Web / PWA fallback
  const perm = getNotificationPermission();
  if (perm !== 'granted') return { ok: false, type: copy.isQuiz ? 'quiz' : 'word' };

  const payload = copy.isQuiz ? { type: 'quiz' } : { type: 'recall', wordId: chosenWord?.id };
  const lang = data.settings.uiLang;
  const actions = copy.isQuiz
    ? [{ action: 'quiz', title: lang === 'ar' ? 'ابدأ الاختبار' : 'Start Quiz' }]
    : [
        { action: 'know', title: lang === 'ar' ? 'أتذكّرها ✓' : 'I know it ✓' },
        { action: 'recall', title: lang === 'ar' ? 'إظهار المعنى' : 'Reveal' },
      ];

  const notifOptions: NotificationOptions & {
    actions?: Array<{ action: string; title: string }>;
    renotify?: boolean;
    vibrate?: number[];
  } = {
    body: copy.body,
    icon: './icon-192.png',
    badge: './icon-192.png',
    tag: copy.isQuiz ? 'midad-quiz' : `midad-word-${chosenWord?.id || 'general'}`,
    renotify: true,
    vibrate: [120, 60, 120],
    data: payload,
    actions,
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && 'showNotification' in reg) {
        await reg.showNotification(copy.title, notifOptions);
        return { ok: true, word: chosenWord, type: copy.isQuiz ? 'quiz' : 'word' };
      }
    }
    new Notification(copy.title, {
      body: copy.body,
      icon: './icon-192.png',
      tag: notifOptions.tag,
    });
    return { ok: true, word: chosenWord, type: copy.isQuiz ? 'quiz' : 'word' };
  } catch {
    return { ok: false, type: copy.isQuiz ? 'quiz' : 'word' };
  }
}

export function shouldTriggerScheduledNotification(data: AppData, now = new Date()): boolean {
  // On native Android, AlarmManager handles background scheduling natively!
  if (isNativeApp()) return false;
  const n = data.settings.notifications;
  if (!n.enabled) return false;
  if (data.words.length === 0) return false;
  if (isQuietHours(n.quietStart, n.quietEnd, now)) return false;

  const nowMs = now.getTime();
  const lastMs = n.lastNotifiedAt || 0;

  if (n.scheduleType === 'interval') {
    const intervalMs = Math.max(15, n.intervalMinutes) * 60 * 1000;
    return nowMs - lastMs >= intervalMs;
  }

  const currentHH = String(now.getHours()).padStart(2, '0');
  const currentMM = String(now.getMinutes()).padStart(2, '0');
  const currentSlot = `${currentHH}:${currentMM}`;

  if (!n.customTimes.includes(currentSlot)) return false;
  if (nowMs - lastMs < 65 * 1000) return false;
  return true;
}
