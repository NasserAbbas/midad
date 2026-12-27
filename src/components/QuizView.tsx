import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Flame,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  XCircle,
} from 'lucide-react';
import type { Translations } from '../i18n';
import { isWordDue, isWordWeak } from '../sm2';
import {
  LANGUAGE_META,
  type QuizDirection,
  type QuizMode,
  type QuizResult,
  type QuizScope,
  type UILang,
  type Word,
  type WordLangCode,
} from '../types';
import { checkTypingMatch, detectTextDir, generateId, playTone, speakText } from '../utils';

interface QuizViewProps {
  words: Word[];
  history: QuizResult[];
  t: Translations;
  uiLang: UILang;
  soundEffects: boolean;
  onComplete: (result: QuizResult, outcomes: Array<{ wordId: string; correct: boolean }>) => void;
}

interface QuizQuestion {
  word: Word;
  mode: 'mcq' | 'type' | 'listen';
  direction: 'termToMeaning' | 'meaningToTerm';
  options: Word[]; // for mcq & listen
}

type Stage = 'setup' | 'playing' | 'results';

export const QuizView: React.FC<QuizViewProps> = ({
  words,
  history,
  t,
  uiLang,
  soundEffects,
  onComplete,
}) => {
  const [stage, setStage] = useState<Stage>('setup');
  const [mode, setMode] = useState<QuizMode>('mixed');
  const [direction, setDirection] = useState<QuizDirection>('termToMeaning');
  const [scope, setScope] = useState<QuizScope>('all');
  const [count, setCount] = useState<number>(8);

  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [combo, setCombo] = useState(0);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [typedAnswer, setTypedAnswer] = useState('');
  const [answered, setAnswered] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [outcomes, setOutcomes] = useState<Array<{ wordId: string; correct: boolean }>>([]);

  const usedLangs = useMemo(() => {
    const s = new Set<WordLangCode>();
    words.forEach((w) => s.add(w.language));
    return Array.from(s);
  }, [words]);

  const getPool = (selectedScope: QuizScope): Word[] => {
    if (selectedScope === 'due') return words.filter((w) => isWordDue(w));
    if (selectedScope === 'weak') return words.filter((w) => isWordWeak(w));
    if (selectedScope === 'starred') return words.filter((w) => w.starred);
    if (selectedScope.startsWith('lang:')) {
      const code = selectedScope.replace('lang:', '');
      return words.filter((w) => w.language === code);
    }
    return words;
  };

  const buildQuestions = (sourcePool: Word[], maxCount: number): QuizQuestion[] => {
    const chosen = [...sourcePool].sort(() => Math.random() - 0.5).slice(0, maxCount);
    return chosen.map((word) => {
      const qMode: 'mcq' | 'type' | 'listen' =
        mode === 'mixed'
          ? (['mcq', 'mcq', 'type', 'listen'][Math.floor(Math.random() * 4)] as 'mcq' | 'type' | 'listen')
          : mode;
      const qDir: 'termToMeaning' | 'meaningToTerm' =
        qMode === 'listen'
          ? 'termToMeaning'
          : direction === 'mixed'
            ? Math.random() < 0.5
              ? 'termToMeaning'
              : 'meaningToTerm'
            : direction;

      const distractors = words
        .filter((w) => w.id !== word.id)
        .sort(() => Math.random() - 0.5)
        .slice(0, 3);
      const options = [word, ...distractors].sort(() => Math.random() - 0.5);

      return { word, mode: qMode, direction: qDir, options };
    });
  };

  const startQuiz = (customPool?: Word[]) => {
    const pool = customPool && customPool.length > 0 ? customPool : getPool(scope);
    if (pool.length < 2 && words.length >= 2 && !customPool) {
      // Fall back gracefully to all words if chosen subset is too small
      const built = buildQuestions(words, Math.min(count, words.length));
      beginSession(built);
      return;
    }
    if (pool.length === 0 || words.length < 2) return;
    const built = buildQuestions(pool, Math.min(count, pool.length));
    beginSession(built);
  };

  const beginSession = (built: QuizQuestion[]) => {
    setQuestions(built);
    setIndex(0);
    setCombo(0);
    setSelectedOptionId(null);
    setTypedAnswer('');
    setAnswered(false);
    setIsCorrect(false);
    setOutcomes([]);
    setStage('playing');
    if (built[0]?.mode === 'listen') {
      setTimeout(() => speakText(built[0].word.term, built[0].word.language), 250);
    }
  };

  const currentQ = questions[index];

  const recordOutcome = (correct: boolean, optId?: string) => {
    if (!currentQ || answered) return;
    setAnswered(true);
    setIsCorrect(correct);
    if (optId) setSelectedOptionId(optId);
    setCombo((c) => (correct ? c + 1 : 0));
    playTone(correct ? 'success' : 'error', soundEffects);
    setOutcomes((prev) => [...prev, { wordId: currentQ.word.id, correct }]);
  };

  const handleNext = () => {
    if (index + 1 >= questions.length) {
      const correctCount = outcomes.filter((o) => o.correct).length;
      const wrongWordIds = outcomes.filter((o) => !o.correct).map((o) => o.wordId);
      const result: QuizResult = {
        id: generateId(),
        date: Date.now(),
        total: questions.length,
        correct: correctCount,
        mode,
        wrongWordIds,
      };
      onComplete(result, outcomes);
      setStage('results');
      return;
    }
    const nextIdx = index + 1;
    setIndex(nextIdx);
    setSelectedOptionId(null);
    setTypedAnswer('');
    setAnswered(false);
    setIsCorrect(false);
    const nextQ = questions[nextIdx];
    if (nextQ?.mode === 'listen') {
      setTimeout(() => speakText(nextQ.word.term, nextQ.word.language), 220);
    }
  };

  const handleCheckTyping = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentQ || answered) return;
    const expected =
      currentQ.direction === 'termToMeaning' ? currentQ.word.meaning : currentQ.word.term;
    recordOutcome(checkTypingMatch(typedAnswer, expected));
  };

  if (stage === 'setup') {
    const pool = getPool(scope);
    const effectivePool = pool.length >= 2 ? pool : words;
    return (
      <div className="stack">
        <div>
          <h1 className="page-title">{t.quiz.title}</h1>
          <p className="page-subtitle">{t.quiz.subtitle}</p>
        </div>

        <section className="card stack">
          <div className="field">
            <label>{t.quiz.modeLabel}</label>
            <div className="segment-group">
              {(
                [
                  ['mixed', t.quiz.modeMixed],
                  ['mcq', t.quiz.modeMcq],
                  ['type', t.quiz.modeType],
                  ['listen', t.quiz.modeListen],
                ] as Array<[QuizMode, string]>
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  className={`segment-btn ${mode === val ? 'active' : ''}`}
                  onClick={() => setMode(val)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label>{t.quiz.directionLabel}</label>
            <div className="segment-group">
              {(
                [
                  ['termToMeaning', t.quiz.dirTermToMeaning],
                  ['meaningToTerm', t.quiz.dirMeaningToTerm],
                  ['mixed', t.quiz.dirMixed],
                ] as Array<[QuizDirection, string]>
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  className={`segment-btn ${direction === val ? 'active' : ''}`}
                  onClick={() => setDirection(val)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label>{t.quiz.scopeLabel}</label>
            <div className="row-wrap">
              {(
                [
                  ['all', `${t.quiz.scopeAll} (${words.length})`],
                  ['due', `${t.quiz.scopeDue} (${words.filter((w) => isWordDue(w)).length})`],
                  ['weak', `${t.quiz.scopeWeak} (${words.filter((w) => isWordWeak(w)).length})`],
                  ['starred', `${t.quiz.scopeStarred} (${words.filter((w) => w.starred).length})`],
                ] as Array<[QuizScope, string]>
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  className={`chip ${scope === val ? 'active' : ''}`}
                  onClick={() => setScope(val)}
                >
                  {label}
                </button>
              ))}
              {usedLangs.length > 1 &&
                usedLangs.map((code) => (
                  <button
                    key={code}
                    type="button"
                    className={`chip ${scope === `lang:${code}` ? 'active' : ''}`}
                    onClick={() => setScope(`lang:${code}`)}
                  >
                    {LANGUAGE_META[code][uiLang]}
                  </button>
                ))}
            </div>
          </div>

          <div className="field">
            <label>{t.quiz.countLabel}</label>
            <div className="segment-group">
              {[5, 8, 12, 20].map((num) => (
                <button
                  key={num}
                  type="button"
                  className={`segment-btn ${count === num ? 'active' : ''}`}
                  onClick={() => setCount(num)}
                >
                  {num}
                </button>
              ))}
            </div>
          </div>

          {words.length < 2 ? (
            <div className="card-subtle muted small">{t.quiz.needMoreWords}</div>
          ) : (
            <button type="button" className="btn btn-primary btn-full" onClick={() => startQuiz()}>
              <Play size={17} />
              {t.quiz.startQuiz} ({Math.min(count, effectivePool.length)})
            </button>
          )}
        </section>

        {/* Recent History */}
        <section className="card">
          <strong style={{ fontSize: '0.96rem', display: 'block', marginBottom: 12 }}>
            {t.quiz.historyTitle}
          </strong>
          {history.length === 0 ? (
            <p className="muted small" style={{ margin: 0 }}>
              {t.quiz.noHistory}
            </p>
          ) : (
            <div className="stack-sm">
              {history.slice(0, 5).map((item) => {
                const pct = Math.round((item.correct / Math.max(1, item.total)) * 100);
                return (
                  <div key={item.id} className="card-subtle row-between">
                    <div>
                      <strong style={{ fontSize: '0.9rem' }}>
                        {item.correct}/{item.total} ({pct}%)
                      </strong>
                      <div className="muted small">
                        {new Date(item.date).toLocaleDateString(uiLang === 'ar' ? 'ar-SA' : 'en-US', {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    </div>
                    <span className={`badge ${pct >= 80 ? 'badge-success' : pct >= 50 ? 'badge-accent' : 'badge-danger'}`}>
                      {pct}%
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    );
  }

  if (stage === 'playing' && currentQ) {
    const promptText =
      currentQ.direction === 'termToMeaning' ? currentQ.word.term : currentQ.word.meaning;
    const expectedText =
      currentQ.direction === 'termToMeaning' ? currentQ.word.meaning : currentQ.word.term;
    const progressPct = Math.round(((index + (answered ? 1 : 0)) / questions.length) * 100);

    return (
      <div className="stack">
        <div className="row-between">
          <button type="button" className="btn btn-outline btn-sm" onClick={() => setStage('setup')}>
            {t.common.back}
          </button>
          <div className="row" style={{ gap: 10 }}>
            {combo >= 2 && (
              <span className="badge badge-accent">
                <Flame size={13} />
                {combo}x
              </span>
            )}
            <span className="badge badge-primary">
              {t.quiz.question} {index + 1}/{questions.length}
            </span>
          </div>
        </div>

        <div className="progress-bar">
          <div className="progress-bar-fill" style={{ width: `${progressPct}%` }} />
        </div>

        <section className="card stack" style={{ padding: '26px 20px' }}>
          <div style={{ textAlign: 'center' }}>
            {currentQ.mode === 'listen' ? (
              <div className="stack-sm" style={{ alignItems: 'center' }}>
                <span className="badge badge-accent">{t.quiz.modeListen}</span>
                <p className="muted small" style={{ margin: 0 }}>
                  {t.quiz.listenPrompt}
                </p>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ marginTop: 8, padding: '14px 26px', borderRadius: 99 }}
                  onClick={() => speakText(currentQ.word.term, currentQ.word.language)}
                >
                  <Volume2 size={20} />
                  {t.quiz.playAgain}
                </button>
              </div>
            ) : (
              <div>
                <div className="row" style={{ justifyContent: 'center', gap: 10 }}>
                  <span className="flashcard-word" dir={detectTextDir(promptText)}>
                    {promptText}
                  </span>
                  {currentQ.direction === 'termToMeaning' && (
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => speakText(currentQ.word.term, currentQ.word.language)}
                      style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}
                    >
                      <Volume2 size={18} />
                    </button>
                  )}
                </div>
                {currentQ.direction === 'termToMeaning' && currentQ.word.pronunciation && (
                  <div className="word-pron" style={{ marginTop: 6 }}>
                    {currentQ.word.pronunciation}
                  </div>
                )}
              </div>
            )}
          </div>

          {currentQ.mode === 'type' ? (
            <form onSubmit={handleCheckTyping} className="stack-sm">
              <input
                autoFocus
                disabled={answered}
                dir="auto"
                value={typedAnswer}
                onChange={(e) => setTypedAnswer(e.target.value)}
                placeholder={t.quiz.typePlaceholder}
                style={{ fontSize: '1.05rem', textAlign: 'center', padding: '14px' }}
              />
              {!answered && (
                <div className="row">
                  <button type="submit" className="btn btn-primary btn-full">
                    {t.quiz.checkAnswer}
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => recordOutcome(false)}
                  >
                    {t.quiz.dontKnow}
                  </button>
                </div>
              )}
            </form>
          ) : (
            <div className="option-grid">
              {currentQ.options.map((opt) => {
                const label =
                  currentQ.direction === 'termToMeaning' ? opt.meaning : opt.term;
                const isRightOpt = opt.id === currentQ.word.id;
                let cls = 'quiz-option';
                if (answered) {
                  if (isRightOpt) cls += ' correct';
                  else if (selectedOptionId === opt.id) cls += ' wrong';
                }
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={answered}
                    className={cls}
                    onClick={() => recordOutcome(isRightOpt, opt.id)}
                  >
                    <span dir={detectTextDir(label)}>{label}</span>
                    {answered && isRightOpt && <CheckCircle2 size={18} />}
                    {answered && !isRightOpt && selectedOptionId === opt.id && <XCircle size={18} />}
                  </button>
                );
              })}
            </div>
          )}

          {answered && (
            <div
              className="card-subtle stack-sm"
              style={{
                borderColor: isCorrect ? 'var(--success)' : 'var(--danger)',
                background: isCorrect ? 'var(--success-soft)' : 'var(--danger-soft)',
              }}
            >
              <div className="row" style={{ fontWeight: 800, color: isCorrect ? 'var(--success)' : 'var(--danger)' }}>
                {isCorrect ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
                {isCorrect ? t.quiz.correctFeedback : `${t.quiz.wrongFeedback} ${expectedText}`}
              </div>
              {currentQ.word.example && (
                <div className="small muted" dir={detectTextDir(currentQ.word.example)}>
                  “{currentQ.word.example}”
                </div>
              )}
              <button type="button" className="btn btn-primary btn-full" onClick={handleNext}>
                {index + 1 >= questions.length ? t.quiz.resultsTitle : t.common.next}
              </button>
            </div>
          )}
        </section>
      </div>
    );
  }

  // Results Stage
  const correctCount = outcomes.filter((o) => o.correct).length;
  const total = questions.length;
  const pct = Math.round((correctCount / Math.max(1, total)) * 100);
  const wrongWords = outcomes
    .filter((o) => !o.correct)
    .map((o) => words.find((w) => w.id === o.wordId))
    .filter((w): w is Word => Boolean(w));

  const message =
    pct === 100
      ? t.quiz.perfect
      : pct >= 80
        ? t.quiz.great
        : pct >= 55
          ? t.quiz.good
          : t.quiz.keepGoing;

  return (
    <div className="stack">
      <section className="card" style={{ textAlign: 'center', padding: '32px 22px' }}>
        <div
          className="empty-icon"
          style={{
            width: 68,
            height: 68,
            background: pct >= 70 ? 'var(--success-soft)' : 'var(--accent-soft)',
            color: pct >= 70 ? 'var(--success)' : 'var(--accent)',
          }}
        >
          <Trophy size={34} />
        </div>
        <h1 className="page-title" style={{ marginTop: 6 }}>
          {pct}%
        </h1>
        <p style={{ fontWeight: 700, margin: '4px 0' }}>{message}</p>
        <p className="muted small" style={{ margin: 0 }}>
          {correctCount} / {total}
        </p>

        <div className="row-wrap" style={{ justifyContent: 'center', marginTop: 22 }}>
          {wrongWords.length > 0 && (
            <button
              type="button"
              className="btn btn-accent"
              onClick={() => startQuiz(wrongWords)}
            >
              <RotateCcw size={16} />
              {t.quiz.retryMistakes} ({wrongWords.length})
            </button>
          )}
          <button type="button" className="btn btn-primary" onClick={() => setStage('setup')}>
            <Sparkles size={16} />
            {t.quiz.newQuiz}
          </button>
        </div>
      </section>

      {wrongWords.length > 0 && (
        <section className="card stack-sm">
          <strong>{t.quiz.reviewMistakes}</strong>
          {wrongWords.map((w) => (
            <div key={w.id} className="card-subtle row-between">
              <div>
                <div style={{ fontWeight: 800 }} dir={detectTextDir(w.term)}>
                  {w.term}
                </div>
                <div className="muted small" dir={detectTextDir(w.meaning)}>
                  {w.meaning}
                </div>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => speakText(w.term, w.language)}
              >
                <Volume2 size={17} />
              </button>
            </div>
          ))}
        </section>
      )}
    </div>
  );
};
