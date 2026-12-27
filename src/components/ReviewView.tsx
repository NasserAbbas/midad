import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Home, RotateCw, Shuffle, Volume2 } from 'lucide-react';
import type { Translations } from '../i18n';
import { isWordDue, previewIntervalLabel } from '../sm2';
import { LANGUAGE_META, type Rating, type UILang, type Word } from '../types';
import { detectTextDir, playTone, speakText } from '../utils';

interface ReviewViewProps {
  words: Word[];
  t: Translations;
  uiLang: UILang;
  autoSpeak: boolean;
  soundEffects: boolean;
  onRate: (wordId: string, rating: Rating) => void;
  onGoHome: () => void;
}

export const ReviewView: React.FC<ReviewViewProps> = ({
  words,
  t,
  uiLang,
  autoSpeak,
  soundEffects,
  onRate,
  onGoHome,
}) => {
  const [queue, setQueue] = useState<string[]>(() => {
    const due = words.filter((w) => isWordDue(w)).sort((a, b) => a.sm2.dueAt - b.sm2.dueAt);
    return due.map((w) => w.id);
  });
  const [initialCount, setInitialCount] = useState(() => words.filter((w) => isWordDue(w)).length);
  const [flipped, setFlipped] = useState(false);
  const [sessionDone, setSessionDone] = useState(false);

  const currentId = queue[0];
  const currentWord = words.find((w) => w.id === currentId) || null;
  const doneCount = Math.max(0, initialCount - queue.length);
  const progressPct = initialCount > 0 ? Math.min(100, Math.round((doneCount / initialCount) * 100)) : 100;

  useEffect(() => {
    if (autoSpeak && currentWord && !flipped) {
      speakText(currentWord.term, currentWord.language);
    }
  }, [currentWord?.id, autoSpeak, flipped]);

  const handleFlip = useCallback(() => {
    setFlipped((f) => !f);
    playTone('flip', soundEffects);
  }, [soundEffects]);

  const handleRate = useCallback(
    (rating: Rating) => {
      if (!currentWord) return;
      onRate(currentWord.id, rating);
      if (rating === 'again') {
        playTone('error', soundEffects);
        // Re-insert near end of queue for immediate reinforcement
        setQueue((prev) => {
          const rest = prev.slice(1);
          const pos = Math.min(rest.length, 2);
          rest.splice(pos, 0, currentWord.id);
          return rest;
        });
      } else {
        playTone('success', soundEffects);
        setQueue((prev) => {
          const rest = prev.slice(1);
          if (rest.length === 0) setSessionDone(true);
          return rest;
        });
      }
      setFlipped(false);
    },
    [currentWord, onRate, soundEffects]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!currentWord) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        handleFlip();
      } else if (e.key.toLowerCase() === 's') {
        speakText(currentWord.term, currentWord.language);
      } else if (flipped) {
        if (e.key === '1') handleRate('again');
        if (e.key === '2') handleRate('hard');
        if (e.key === '3') handleRate('good');
        if (e.key === '4') handleRate('easy');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [currentWord, flipped, handleFlip, handleRate]);

  const startPracticeRandom = () => {
    const shuffled = [...words].sort(() => Math.random() - 0.5).slice(0, 10);
    setQueue(shuffled.map((w) => w.id));
    setInitialCount(shuffled.length);
    setFlipped(false);
    setSessionDone(false);
  };

  if (!currentWord) {
    return (
      <div className="stack">
        <h1 className="page-title">{t.review.title}</h1>
        <div className="card empty-state" style={{ padding: '48px 24px' }}>
          <div
            className="empty-icon"
            style={{ background: 'var(--success-soft)', color: 'var(--success)', width: 64, height: 64 }}
          >
            <CheckCircle2 size={32} />
          </div>
          <h3>{sessionDone ? t.review.completeTitle : t.review.emptyTitle}</h3>
          <p>{sessionDone ? t.review.completeBody : t.review.emptyBody}</p>
          <div className="row-wrap" style={{ justifyContent: 'center', marginTop: 20 }}>
            {words.length > 0 && (
              <button type="button" className="btn btn-primary" onClick={startPracticeRandom}>
                <Shuffle size={16} />
                {t.review.practiceMore}
              </button>
            )}
            <button type="button" className="btn btn-outline" onClick={onGoHome}>
              <Home size={16} />
              {t.review.backHome}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="stack">
      <div className="row-between">
        <div>
          <h1 className="page-title">{t.review.title}</h1>
          <p className="page-subtitle">
            {queue.length} {t.review.remaining}
          </p>
        </div>
        <span className="badge badge-primary">
          {doneCount}/{initialCount}
        </span>
      </div>

      <div className="progress-bar">
        <div className="progress-bar-fill" style={{ width: `${progressPct}%` }} />
      </div>

      <div className="flashcard-stage">
        <div
          className={`flashcard-inner ${flipped ? 'flipped' : ''}`}
          onClick={handleFlip}
          role="button"
          tabIndex={0}
        >
          {/* Front */}
          <div className="flashcard-face">
            <span className="badge badge-neutral">
              {LANGUAGE_META[currentWord.language][uiLang]}
            </span>
            <div className="flashcard-word" dir={detectTextDir(currentWord.term)}>
              {currentWord.term}
            </div>
            {currentWord.pronunciation && (
              <div className="word-pron">{currentWord.pronunciation}</div>
            )}
            <button
              type="button"
              className="btn btn-soft btn-sm"
              onClick={(e) => {
                e.stopPropagation();
                speakText(currentWord.term, currentWord.language);
              }}
            >
              <Volume2 size={16} />
              {t.common.listen}
            </button>
            <p className="muted small" style={{ margin: '10px 0 0' }}>
              {t.review.tapToFlip}
            </p>
          </div>

          {/* Back */}
          <div className="flashcard-face flashcard-back">
            <span className="badge badge-accent">{currentWord.term}</span>
            <div className="flashcard-meaning" dir={detectTextDir(currentWord.meaning)}>
              {currentWord.meaning}
            </div>
            {currentWord.example && (
              <p className="muted" dir={detectTextDir(currentWord.example)} style={{ margin: '4px 0 0', maxWidth: 420 }}>
                “{currentWord.example}”
              </p>
            )}
            {currentWord.notes && (
              <p className="small" style={{ margin: '4px 0 0', color: 'var(--accent)' }}>
                {currentWord.notes}
              </p>
            )}
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={(e) => {
                e.stopPropagation();
                speakText(currentWord.example || currentWord.term, currentWord.language);
              }}
            >
              <Volume2 size={15} />
              {t.common.listen}
            </button>
          </div>
        </div>
      </div>

      {flipped ? (
        <div className="stack-sm">
          <div style={{ textAlign: 'center', fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-muted)' }}>
            {t.review.ratePrompt}
          </div>
          <div className="rating-grid">
            {(['again', 'hard', 'good', 'easy'] as Rating[]).map((r) => (
              <button
                key={r}
                type="button"
                className={`rating-btn rating-${r}`}
                onClick={() => handleRate(r)}
              >
                {t.review[r]}
                <span>{previewIntervalLabel(currentWord.sm2, r, uiLang)}</span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <button type="button" className="btn btn-primary btn-full" onClick={handleFlip}>
          <RotateCw size={17} />
          {t.review.showAnswer}
        </button>
      )}

      <p className="muted small" style={{ textAlign: 'center', margin: 0 }}>
        {t.review.keyboardHint}
      </p>
    </div>
  );
};
