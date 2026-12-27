import React, { useState } from 'react';
import {
  BellRing,
  BookOpen,
  Brain,
  CheckCircle2,
  Download,
  Flame,
  Plus,
  Sparkles,
  Trophy,
  Volume2,
  AlertTriangle,
} from 'lucide-react';
import type { Translations } from '../i18n';
import { isWordDue, isWordMastered, isWordWeak } from '../sm2';
import type { AppData, TabId, UILang, Word } from '../types';
import { detectTextDir, getLast7Days, shouldShowQuizNudge, shortDayLabel, speakText, todayKey } from '../utils';

interface HomeViewProps {
  data: AppData;
  t: Translations;
  uiLang: UILang;
  canInstall: boolean;
  isStandalone: boolean;
  onNavigate: (tab: TabId) => void;
  onOpenAdd: () => void;
  onTestNotification: () => void;
  onOpenInstallGuide: () => void;
  onQuickRecall: (word: Word) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  data,
  t,
  uiLang,
  canInstall,
  isStandalone,
  onNavigate,
  onOpenAdd,
  onTestNotification,
  onOpenInstallGuide,
  onQuickRecall,
}) => {
  const [flippedQuick, setFlippedQuick] = useState(false);

  const today = todayKey();
  const reviewedToday = data.activity[today]?.reviewed || 0;
  const goal = Math.max(1, data.settings.dailyGoal);
  const pct = Math.min(100, Math.round((reviewedToday / goal) * 100));
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (pct / 100) * circumference;

  const dueCount = data.words.filter((w) => isWordDue(w)).length;
  const masteredCount = data.words.filter((w) => isWordMastered(w)).length;
  const weakWords = data.words.filter((w) => isWordWeak(w));
  const showQuizNudge = shouldShowQuizNudge(data);

  const quickWord: Word | undefined =
    data.words.find((w) => isWordDue(w)) || weakWords[0] || data.words[0];

  const days = getLast7Days();
  const maxDayCount = Math.max(
    4,
    ...days.map((k) => (data.activity[k]?.reviewed || 0) + (data.activity[k]?.quizzes || 0) * 2)
  );

  return (
    <div className="stack">
      {/* Hero Progress Card */}
      <section className="hero-card">
        <div className="hero-top">
          <div>
            <h1 className="hero-title">{t.home.greeting}</h1>
            <p className="hero-sub">{t.home.subtitle}</p>
            <div className="row" style={{ marginTop: 10, gap: 14, fontSize: '0.82rem', opacity: 0.92 }}>
              <span className="row" style={{ gap: 5 }}>
                <Flame size={15} color="#f1bf64" />
                {t.home.streak}: <strong>{data.streak.current}</strong>
              </span>
              <span>
                {t.home.reviewedOf} <strong>{reviewedToday}</strong> {t.home.of} <strong>{goal}</strong>
              </span>
            </div>
          </div>

          <div className="ring-wrap" aria-label={t.home.todayProgress}>
            <svg width="82" height="82" viewBox="0 0 82 82" style={{ transform: 'rotate(-90deg)' }}>
              <circle
                cx="41"
                cy="41"
                r={radius}
                fill="none"
                stroke="rgba(255,255,255,0.16)"
                strokeWidth="7"
              />
              <circle
                cx="41"
                cy="41"
                r={radius}
                fill="none"
                stroke="#e2b25a"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                style={{ transition: 'stroke-dashoffset 0.5s ease' }}
              />
            </svg>
            <div className="ring-label">
              {pct}%
              <span>{t.home.todayProgress}</span>
            </div>
          </div>
        </div>

        <div className="hero-actions">
          <button
            type="button"
            className="btn hero-btn-gold"
            onClick={() => onNavigate('review')}
          >
            <Brain size={17} />
            {t.home.startReview} {dueCount > 0 ? `(${dueCount})` : ''}
          </button>
          <button
            type="button"
            className="btn hero-btn-glass"
            onClick={() => onNavigate('quiz')}
          >
            <Sparkles size={17} />
            {t.home.takeQuiz}
          </button>
          <button
            type="button"
            className="btn hero-btn-glass"
            onClick={onOpenAdd}
          >
            <Plus size={17} />
            {t.common.addWord}
          </button>
        </div>
      </section>

      {/* Quiz Nudge Banner */}
      {showQuizNudge && (
        <div className="banner banner-accent">
          <div>
            <div className="banner-title">{t.home.quizNudgeTitle}</div>
            <div className="banner-body">{t.home.quizNudgeBody}</div>
          </div>
          <button type="button" className="btn btn-accent btn-sm" onClick={() => onNavigate('quiz')}>
            {t.home.takeQuiz}
          </button>
        </div>
      )}

      {/* Install Banner (if not already installed as standalone) */}
      {!isStandalone && (
        <div className="banner banner-primary">
          <div>
            <div className="banner-title">{t.home.installBannerTitle}</div>
            <div className="banner-body">{t.home.installBannerBody}</div>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={onOpenInstallGuide}
          >
            <Download size={15} />
            {canInstall ? t.common.installApp : t.home.installGuideBtn}
          </button>
        </div>
      )}

      {/* Stats Grid */}
      <section className="stats-grid">
        <div className="stat-card">
          <span className="stat-icon" style={{ background: 'var(--warning-soft)', color: 'var(--warning)' }}>
            <Brain size={17} />
          </span>
          <span className="stat-value">{dueCount}</span>
          <span className="stat-label">{t.home.dueNow}</span>
        </div>
        <div className="stat-card">
          <span className="stat-icon" style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}>
            <BookOpen size={17} />
          </span>
          <span className="stat-value">{data.words.length}</span>
          <span className="stat-label">{t.home.totalWords}</span>
        </div>
        <div className="stat-card">
          <span className="stat-icon" style={{ background: 'var(--success-soft)', color: 'var(--success)' }}>
            <CheckCircle2 size={17} />
          </span>
          <span className="stat-value">{masteredCount}</span>
          <span className="stat-label">{t.home.mastered}</span>
        </div>
        <div className="stat-card">
          <span className="stat-icon" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
            <Trophy size={17} />
          </span>
          <span className="stat-value">{data.quizHistory.length}</span>
          <span className="stat-label">{t.home.quizzesTaken}</span>
        </div>
      </section>

      {/* Quick Recall Card */}
      {quickWord && (
        <section className="card">
          <div className="row-between" style={{ marginBottom: 12 }}>
            <span className="badge badge-accent">{t.home.wordOfMoment}</span>
            <div className="row" style={{ gap: 6 }}>
              <button
                type="button"
                className="btn btn-soft btn-sm"
                onClick={() => onTestNotification()}
              >
                <BellRing size={14} />
                {t.home.sendTestNotif}
              </button>
            </div>
          </div>

          <div
            className="card-subtle"
            style={{ cursor: 'pointer', textAlign: 'center', padding: '22px 16px' }}
            onClick={() => setFlippedQuick((f) => !f)}
          >
            <div className="row" style={{ justifyContent: 'center', gap: 10 }}>
              <span className="word-term" style={{ fontSize: '1.5rem' }} dir={detectTextDir(quickWord.term)}>
                {quickWord.term}
              </span>
              <button
                type="button"
                className="icon-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  speakText(quickWord.term, quickWord.language);
                }}
                style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}
                title={t.common.listen}
              >
                <Volume2 size={17} />
              </button>
            </div>

            {quickWord.pronunciation && (
              <div className="word-pron" style={{ marginTop: 4 }}>
                {quickWord.pronunciation}
              </div>
            )}

            {flippedQuick ? (
              <div style={{ marginTop: 12 }}>
                <div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--primary)' }} dir={detectTextDir(quickWord.meaning)}>
                  {quickWord.meaning}
                </div>
                {quickWord.example && (
                  <p className="muted small" dir={detectTextDir(quickWord.example)} style={{ margin: '8px 0 0' }}>
                    {quickWord.example}
                  </p>
                )}
              </div>
            ) : (
              <p className="muted small" style={{ margin: '10px 0 0' }}>
                {t.home.flipHint}
              </p>
            )}
          </div>
        </section>
      )}

      {/* Weak words quick access */}
      {weakWords.length > 0 && (
        <section className="card">
          <div className="row-between" style={{ marginBottom: 10 }}>
            <div className="row" style={{ gap: 8 }}>
              <AlertTriangle size={17} color="var(--danger)" />
              <strong>{t.home.weakWords}</strong>
              <span className="badge badge-danger">{weakWords.length}</span>
            </div>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => onNavigate('quiz')}
            >
              {t.home.takeQuiz}
            </button>
          </div>
          <div className="row-wrap">
            {weakWords.slice(0, 6).map((w) => (
              <button
                key={w.id}
                type="button"
                className="chip"
                onClick={() => onQuickRecall(w)}
              >
                <span dir={detectTextDir(w.term)}>{w.term}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 7-Day Activity */}
      <section className="card">
        <div className="row-between" style={{ marginBottom: 6 }}>
          <strong style={{ fontSize: '0.94rem' }}>{t.home.weeklyActivity}</strong>
          <span className="muted small">
            {days.reduce((acc, k) => acc + (data.activity[k]?.reviewed || 0), 0)} {t.common.words}
          </span>
        </div>
        <div className="activity-bars">
          {days.map((key) => {
            const act = data.activity[key];
            const score = (act?.reviewed || 0) + (act?.quizzes || 0) * 2;
            const hPct = score === 0 ? 10 : Math.max(18, Math.round((score / maxDayCount) * 100));
            return (
              <div className="activity-col" key={key} title={`${act?.reviewed || 0}`}>
                <div
                  className={`activity-bar ${score > 0 ? 'filled' : ''}`}
                  style={{ height: `${hPct}%` }}
                />
                <span className="activity-day">{shortDayLabel(key, uiLang)}</span>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
