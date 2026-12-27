import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Brain,
  Home,
  Moon,
  Plus,
  Settings,
  Sparkles,
  Sun,
} from 'lucide-react';
import { HomeView } from './components/HomeView';
import { QuizView } from './components/QuizView';
import { RecallModal } from './components/RecallModal';
import { ReviewView } from './components/ReviewView';
import { SettingsView } from './components/SettingsView';
import { WordModal } from './components/WordModal';
import { WordsView } from './components/WordsView';
import { getTranslations } from './i18n';
import { LocalNotifications } from '@capacitor/local-notifications';
import {
  checkNotificationPermissionAsync,
  isNativeApp,
  requestNotificationPermission,
  sendMidadNotification,
  shouldTriggerScheduledNotification,
  syncNativeScheduledNotifications,
} from './notifications';
import { createInitialData, createSeedWords } from './seed';
import { applySM2, createInitialSM2, isWordDue } from './sm2';
import { loadAppData, saveAppData } from './storage';
import type {
  AppData,
  AppSettings,
  NotificationSettings,
  QuizResult,
  Rating,
  TabId,
  Word,
  WordCategory,
  WordLangCode,
} from './types';
import { generateId, parseCSVLine, updateActivityAndStreak } from './utils';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function App() {
  const [data, setData] = useState<AppData>(() => loadAppData());
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [wordModalOpen, setWordModalOpen] = useState(false);
  const [editingWord, setEditingWord] = useState<Word | null>(null);
  const [recallWordId, setRecallWordId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);

  const dataRef = useRef(data);
  dataRef.current = data;

  const uiLang = data.settings.uiLang;
  const t = useMemo(() => getTranslations(uiLang), [uiLang]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Persist to localStorage
  useEffect(() => {
    saveAppData(data);
  }, [data]);

  // Apply RTL/LTR & document language
  useEffect(() => {
    document.documentElement.lang = uiLang;
    document.documentElement.dir = uiLang === 'ar' ? 'rtl' : 'ltr';
    document.title = uiLang === 'ar' ? 'مداد · Midad' : 'Midad · مداد';
  }, [uiLang]);

  // Apply theme
  useEffect(() => {
    const apply = () => {
      const mode = data.settings.theme;
      const isDark =
        mode === 'dark' ||
        (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
      document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
    };
    apply();
    if (data.settings.theme === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
  }, [data.settings.theme]);

  // Detect PWA standalone & capture install prompt
  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsStandalone(standalone);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setIsStandalone(true);
      setInstallPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  // Handle URL shortcuts & notification actions
  const handleRateWord = useCallback((wordId: string, rating: Rating) => {
    setData((prev) => {
      const nextWords = prev.words.map((w) => {
        if (w.id !== wordId) return w;
        const ok = rating !== 'again';
        return {
          ...w,
          sm2: applySM2(w.sm2, rating),
          stats: {
            seen: w.stats.seen + 1,
            correct: w.stats.correct + (ok ? 1 : 0),
            wrong: w.stats.wrong + (ok ? 0 : 1),
          },
        };
      });
      const updated = updateActivityAndStreak(prev, { reviewed: 1 });
      return { ...prev, words: nextWords, ...updated };
    });
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const action = params.get('action');
    const wordId = params.get('wordId');
    if (action === 'add') setWordModalOpen(true);
    else if (action === 'quiz') setActiveTab('quiz');
    else if (action === 'review') setActiveTab('review');
    else if (action === 'recall' && wordId) setRecallWordId(wordId);
    else if (action === 'know' && wordId) {
      handleRateWord(wordId, 'good');
      showToast(t.toast.markedKnown);
    }

    if (action) {
      window.history.replaceState({}, '', window.location.pathname);
    }

    if ('serviceWorker' in navigator && !isNativeApp()) {
      const onSwMessage = (event: MessageEvent) => {
        const msg = event.data;
        if (msg?.type !== 'NOTIFICATION_ACTION') return;
        if (msg.action === 'quiz') {
          setActiveTab('quiz');
        } else if (msg.action === 'know' && msg.wordId) {
          handleRateWord(msg.wordId, 'good');
          showToast(getTranslations(dataRef.current.settings.uiLang).toast.markedKnown);
        } else if (msg.wordId) {
          setRecallWordId(msg.wordId);
        }
      };
      navigator.serviceWorker.addEventListener('message', onSwMessage);
      return () => navigator.serviceWorker.removeEventListener('message', onSwMessage);
    }
  }, [handleRateWord, showToast, t.toast.markedKnown]);

  // Listen for native Android notification taps
  useEffect(() => {
    if (!isNativeApp()) return;
    let removeFn: (() => void) | null = null;
    LocalNotifications.addListener('localNotificationActionPerformed', (event) => {
      const extra = event.notification.extra as { type?: string; wordId?: string | null } | undefined;
      if (extra?.type === 'quiz') {
        setActiveTab('quiz');
      } else if (extra?.wordId) {
        setRecallWordId(extra.wordId);
      }
    }).then((handle) => {
      removeFn = () => {
        handle.remove().catch(() => {});
      };
    });
    return () => {
      if (removeFn) removeFn();
    };
  }, []);

  // Sync native Android AlarmManager schedules whenever words or notification settings change
  useEffect(() => {
    if (!isNativeApp()) return;
    const timer = window.setTimeout(() => {
      syncNativeScheduledNotifications(data);
    }, 600);
    return () => window.clearTimeout(timer);
  }, [
    data.settings.notifications.enabled,
    data.settings.notifications.mode,
    data.settings.notifications.scheduleType,
    data.settings.notifications.intervalMinutes,
    data.settings.notifications.customTimes,
    data.settings.notifications.quietStart,
    data.settings.notifications.quietEnd,
    data.settings.uiLang,
    data.words.length,
  ]);

  // Scheduled notification loop (web/PWA only — native Android uses AlarmManager)
  useEffect(() => {
    const tick = async () => {
      const current = dataRef.current;
      if (!shouldTriggerScheduledNotification(current)) return;
      const perm = await checkNotificationPermissionAsync();
      if (perm !== 'granted') return;
      const res = await sendMidadNotification(current);
      if (res.ok) {
        setData((prev) => ({
          ...prev,
          settings: {
            ...prev.settings,
            notifications: {
              ...prev.settings.notifications,
              lastNotifiedAt: Date.now(),
              lastNotifiedWordId: res.word?.id || prev.settings.notifications.lastNotifiedWordId,
            },
          },
        }));
      }
    };
    const id = window.setInterval(tick, 30 * 1000);
    return () => window.clearInterval(id);
  }, []);

  const handleSaveWord = (payload: {
    term: string;
    meaning: string;
    pronunciation: string;
    example: string;
    notes: string;
    language: WordLangCode;
    category: WordCategory;
    starred: boolean;
  }) => {
    if (editingWord) {
      setData((prev) => ({
        ...prev,
        words: prev.words.map((w) =>
          w.id === editingWord.id ? { ...w, ...payload } : w
        ),
      }));
      showToast(t.toast.wordUpdated);
    } else {
      const newWord: Word = {
        id: generateId(),
        ...payload,
        createdAt: Date.now(),
        sm2: createInitialSM2(),
        stats: { seen: 0, correct: 0, wrong: 0 },
      };
      setData((prev) => {
        const updated = updateActivityAndStreak(prev, { added: 1 });
        return {
          ...prev,
          words: [newWord, ...prev.words],
          wordsAddedSinceQuiz: prev.wordsAddedSinceQuiz + 1,
          ...updated,
        };
      });
      showToast(t.toast.wordAdded);
    }
    setWordModalOpen(false);
    setEditingWord(null);
  };

  const handleDeleteWord = (id: string) => {
    setData((prev) => ({
      ...prev,
      words: prev.words.filter((w) => w.id !== id),
    }));
    showToast(t.toast.wordDeleted);
  };

  const handleToggleStar = (id: string) => {
    setData((prev) => ({
      ...prev,
      words: prev.words.map((w) => (w.id === id ? { ...w, starred: !w.starred } : w)),
    }));
  };

  const handleQuizComplete = (
    result: QuizResult,
    outcomes: Array<{ wordId: string; correct: boolean }>
  ) => {
    setData((prev) => {
      const outcomeMap = new Map<string, boolean>();
      outcomes.forEach((o) => outcomeMap.set(o.wordId, o.correct));
      const nextWords = prev.words.map((w) => {
        if (!outcomeMap.has(w.id)) return w;
        const ok = outcomeMap.get(w.id)!;
        return {
          ...w,
          sm2: applySM2(w.sm2, ok ? 'good' : 'again'),
          stats: {
            seen: w.stats.seen + 1,
            correct: w.stats.correct + (ok ? 1 : 0),
            wrong: w.stats.wrong + (ok ? 0 : 1),
          },
        };
      });
      const updated = updateActivityAndStreak(prev, {
        quizzes: 1,
        reviewed: outcomes.length,
      });
      return {
        ...prev,
        words: nextWords,
        quizHistory: [result, ...prev.quizHistory].slice(0, 30),
        lastQuizAt: Date.now(),
        wordsAddedSinceQuiz: 0,
        ...updated,
      };
    });
  };

  const handleUpdateSettings = (patch: Partial<AppSettings>) => {
    setData((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
  };

  const handleUpdateNotifications = (patch: Partial<NotificationSettings>) => {
    setData((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        notifications: { ...prev.settings.notifications, ...patch },
      },
    }));
  };

  const handleRequestNotifPermission = async () => {
    const res = await requestNotificationPermission();
    if (res === 'granted') {
      handleUpdateNotifications({ enabled: true });
      const sent = await sendMidadNotification(dataRef.current);
      if (sent.ok) showToast(t.toast.notifSent);
    } else {
      showToast(t.toast.notifBlocked);
    }
  };

  const handleTestNotification = async () => {
    let perm = await checkNotificationPermissionAsync();
    if (perm === 'default') {
      perm = await requestNotificationPermission();
      if (perm === 'granted') handleUpdateNotifications({ enabled: true });
    }
    if (perm === 'granted') {
      const res = await sendMidadNotification(dataRef.current);
      if (res.ok) {
        showToast(t.toast.notifSent);
        if (res.word) {
          handleUpdateNotifications({
            lastNotifiedAt: Date.now(),
            lastNotifiedWordId: res.word.id,
          });
          setRecallWordId(res.word.id);
        }
        return;
      }
    }
    // Graceful fallback: open in-app recall challenge popup immediately
    const fallbackWord = data.words.find((w) => isWordDue(w)) || data.words[0];
    if (fallbackWord) {
      setRecallWordId(fallbackWord.id);
    }
    showToast(t.toast.notifBlocked);
  };

  const handleTriggerInstall = async () => {
    if (installPrompt) {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setIsStandalone(true);
      }
      setInstallPrompt(null);
    } else {
      setActiveTab('settings');
      setTimeout(() => {
        document.getElementById('install-guide')?.scrollIntoView({ behavior: 'smooth' });
      }, 120);
    }
  };

  const handleImportWords = async (file: File) => {
    try {
      const text = await file.text();
      let imported: Word[] = [];
      if (file.name.toLowerCase().endsWith('.json')) {
        const parsed = JSON.parse(text);
        const rawWords = Array.isArray(parsed) ? parsed : Array.isArray(parsed.words) ? parsed.words : [];
        imported = rawWords
          .filter((item: Partial<Word>) => item && item.term && item.meaning)
          .map((item: Partial<Word>) => ({
            id: generateId(),
            term: String(item.term).trim(),
            meaning: String(item.meaning).trim(),
            pronunciation: item.pronunciation ? String(item.pronunciation) : undefined,
            example: item.example ? String(item.example) : undefined,
            notes: item.notes ? String(item.notes) : undefined,
            language: (item.language || 'en') as WordLangCode,
            category: (item.category || 'general') as WordCategory,
            starred: Boolean(item.starred),
            createdAt: Date.now(),
            sm2: createInitialSM2(),
            stats: { seen: 0, correct: 0, wrong: 0 },
          }));
      } else {
        const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim());
        const startIdx = lines[0]?.toLowerCase().includes('term') ? 1 : 0;
        for (let i = startIdx; i < lines.length; i++) {
          const cols = parseCSVLine(lines[i]);
          if (cols[0] && cols[1]) {
            imported.push({
              id: generateId(),
              term: cols[0],
              meaning: cols[1],
              language: (cols[2] || 'en') as WordLangCode,
              category: (cols[3] || 'general') as WordCategory,
              pronunciation: cols[4] || undefined,
              example: cols[5] || undefined,
              notes: cols[6] || undefined,
              starred: false,
              createdAt: Date.now(),
              sm2: createInitialSM2(),
              stats: { seen: 0, correct: 0, wrong: 0 },
            });
          }
        }
      }
      if (imported.length === 0) {
        showToast(t.settings.importError);
        return;
      }
      setData((prev) => ({ ...prev, words: [...imported, ...prev.words] }));
      showToast(`${t.settings.importSuccess} ${imported.length}`);
    } catch {
      showToast(t.settings.importError);
    }
  };

  const handleAddSampleWords = () => {
    const seeds = createSeedWords().map((w) => ({ ...w, id: generateId() }));
    setData((prev) => ({ ...prev, words: [...seeds, ...prev.words] }));
    showToast(t.toast.sampleAdded);
  };

  const handleClearAll = () => {
    const fresh = createInitialData();
    setData({ ...fresh, words: [], settings: data.settings });
  };

  const toggleTheme = () => {
    const isCurrentlyDark = document.documentElement.getAttribute('data-theme') === 'dark';
    handleUpdateSettings({ theme: isCurrentlyDark ? 'light' : 'dark' });
  };

  const toggleUiLang = () => {
    handleUpdateSettings({ uiLang: uiLang === 'ar' ? 'en' : 'ar' });
  };

  const dueCount = data.words.filter((w) => isWordDue(w)).length;
  const recallWord = recallWordId ? data.words.find((w) => w.id === recallWordId) || null : null;

  const navItems: Array<{ id: TabId; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'home', label: t.nav.home, icon: <Home size={20} /> },
    { id: 'words', label: t.nav.words, icon: <BookOpen size={20} /> },
    { id: 'review', label: t.nav.review, icon: <Brain size={20} />, badge: dueCount || undefined },
    { id: 'quiz', label: t.nav.quiz, icon: <Sparkles size={20} /> },
    { id: 'settings', label: t.nav.settings, icon: <Settings size={20} /> },
  ];

  const isDarkNow = data.settings.theme === 'dark';

  return (
    <div className="app-shell">
      {/* Desktop Sidebar */}
      <aside className="desktop-sidebar">
        <div className="brand-row">
          <img src="./icon.svg" alt="Midad" className="brand-logo" />
          <div>
            <div className="brand-title">{t.appName}</div>
            <div className="brand-sub">{t.appSubtitle}</div>
          </div>
        </div>

        <nav className="sidebar-nav">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`sidebar-btn ${activeTab === item.id ? 'active' : ''}`}
              onClick={() => setActiveTab(item.id)}
            >
              {item.icon}
              <span>{item.label}</span>
              {item.badge ? <span className="sidebar-badge">{item.badge}</span> : null}
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <button
            type="button"
            className="btn btn-primary btn-full"
            onClick={() => {
              setEditingWord(null);
              setWordModalOpen(true);
            }}
          >
            <Plus size={17} />
            {t.common.addWord}
          </button>
          <div className="row-between" style={{ marginTop: 4 }}>
            <button type="button" className="lang-pill" onClick={toggleUiLang}>
              {uiLang === 'ar' ? 'EN' : 'عربي'}
            </button>
            <button type="button" className="icon-btn" onClick={toggleTheme} aria-label="Theme">
              {isDarkNow ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Topbar */}
      <header className="mobile-topbar">
        <div className="brand-row">
          <img src="./icon.svg" alt="Midad" className="brand-logo" />
          <div>
            <div className="brand-title">{t.appName}</div>
            <div className="brand-sub">{t.appSubtitle}</div>
          </div>
        </div>
        <div className="topbar-actions">
          <button type="button" className="lang-pill" onClick={toggleUiLang}>
            {uiLang === 'ar' ? 'EN' : 'عربي'}
          </button>
          <button type="button" className="icon-btn" onClick={toggleTheme} aria-label="Theme">
            {isDarkNow ? <Sun size={19} /> : <Moon size={19} />}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="main-content">
        {activeTab === 'home' && (
          <HomeView
            data={data}
            t={t}
            uiLang={uiLang}
            canInstall={Boolean(installPrompt) && !isNativeApp()}
            isStandalone={isStandalone || isNativeApp()}
            onNavigate={setActiveTab}
            onOpenAdd={() => {
              setEditingWord(null);
              setWordModalOpen(true);
            }}
            onTestNotification={handleTestNotification}
            onOpenInstallGuide={handleTriggerInstall}
            onQuickRecall={(word) => setRecallWordId(word.id)}
          />
        )}

        {activeTab === 'words' && (
          <WordsView
            words={data.words}
            t={t}
            uiLang={uiLang}
            onAdd={() => {
              setEditingWord(null);
              setWordModalOpen(true);
            }}
            onEdit={(word) => {
              setEditingWord(word);
              setWordModalOpen(true);
            }}
            onDelete={handleDeleteWord}
            onToggleStar={handleToggleStar}
          />
        )}

        {activeTab === 'review' && (
          <ReviewView
            words={data.words}
            t={t}
            uiLang={uiLang}
            autoSpeak={data.settings.autoSpeak}
            soundEffects={data.settings.soundEffects}
            onRate={handleRateWord}
            onGoHome={() => setActiveTab('home')}
          />
        )}

        {activeTab === 'quiz' && (
          <QuizView
            words={data.words}
            history={data.quizHistory}
            t={t}
            uiLang={uiLang}
            soundEffects={data.settings.soundEffects}
            onComplete={handleQuizComplete}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            data={data}
            t={t}
            uiLang={uiLang}
            canInstall={Boolean(installPrompt)}
            onUpdateSettings={handleUpdateSettings}
            onUpdateNotifications={handleUpdateNotifications}
            onRequestNotifPermission={handleRequestNotifPermission}
            onTestNotification={handleTestNotification}
            onTriggerInstall={handleTriggerInstall}
            onImportWords={handleImportWords}
            onAddSampleWords={handleAddSampleWords}
            onClearAll={handleClearAll}
            onToast={showToast}
          />
        )}
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="bottom-nav">
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
            onClick={() => setActiveTab(item.id)}
          >
            {item.icon}
            <span>{item.label}</span>
            {item.badge ? <span className="nav-badge">{item.badge}</span> : null}
          </button>
        ))}
      </nav>

      {/* Quick Add FAB on Home & Words */}
      {(activeTab === 'home' || activeTab === 'words') && (
        <button
          type="button"
          className="fab"
          aria-label={t.common.addWord}
          title={t.common.addWord}
          onClick={() => {
            setEditingWord(null);
            setWordModalOpen(true);
          }}
        >
          <Plus size={25} />
        </button>
      )}

      {/* Modals */}
      <WordModal
        open={wordModalOpen}
        editingWord={editingWord}
        t={t}
        uiLang={uiLang}
        onClose={() => {
          setWordModalOpen(false);
          setEditingWord(null);
        }}
        onSave={handleSaveWord}
      />

      <RecallModal
        word={recallWord}
        t={t}
        onRate={(wordId, rating) => {
          handleRateWord(wordId, rating);
          setRecallWordId(null);
          showToast(t.toast.markedKnown);
        }}
        onClose={() => setRecallWordId(null)}
      />

      {/* Toast */}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

export default App;
