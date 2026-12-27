import React, { useEffect, useState } from 'react';
import { Bell, Check, RotateCcw, Volume2, X } from 'lucide-react';
import type { Translations } from '../i18n';
import type { Rating, Word } from '../types';
import { detectTextDir, speakText } from '../utils';

interface RecallModalProps {
  word: Word | null;
  t: Translations;
  onRate: (wordId: string, rating: Rating) => void;
  onClose: () => void;
}

export const RecallModal: React.FC<RecallModalProps> = ({ word, t, onRate, onClose }) => {
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    setRevealed(false);
  }, [word?.id]);

  if (!word) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="row-between" style={{ marginBottom: 14 }}>
          <span className="badge badge-accent">
            <Bell size={13} />
            {t.recall.badge}
          </span>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={t.common.close}>
            <X size={20} />
          </button>
        </div>

        <div style={{ textAlign: 'center', padding: '14px 8px 20px' }}>
          <p className="muted small" style={{ margin: '0 0 12px' }}>
            {t.recall.question}
          </p>

          <div
            className="row"
            style={{ justifyContent: 'center', gap: 10, marginBottom: 8 }}
          >
            <span className="flashcard-word" dir={detectTextDir(word.term)}>
              {word.term}
            </span>
            <button
              type="button"
              className="icon-btn"
              onClick={() => speakText(word.term, word.language)}
              title={t.common.listen}
              style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}
            >
              <Volume2 size={18} />
            </button>
          </div>

          {word.pronunciation && <div className="word-pron">{word.pronunciation}</div>}

          {revealed ? (
            <div className="card-subtle" style={{ marginTop: 18 }}>
              <div className="flashcard-meaning" dir={detectTextDir(word.meaning)}>
                {word.meaning}
              </div>
              {word.example && (
                <p className="muted small" dir={detectTextDir(word.example)} style={{ margin: '10px 0 0' }}>
                  “{word.example}”
                </p>
              )}
              {word.notes && (
                <p className="small" style={{ margin: '8px 0 0', color: 'var(--accent)' }}>
                  {word.notes}
                </p>
              )}
            </div>
          ) : (
            <div style={{ marginTop: 22 }}>
              <button type="button" className="btn btn-soft btn-full" onClick={() => setRevealed(true)}>
                {t.recall.reveal}
              </button>
            </div>
          )}
        </div>

        <div className="row" style={{ gap: 10 }}>
          <button
            type="button"
            className="btn btn-danger btn-full"
            onClick={() => onRate(word.id, 'again')}
          >
            <RotateCcw size={16} />
            {t.recall.iForgot}
          </button>
          <button
            type="button"
            className="btn btn-success btn-full"
            onClick={() => onRate(word.id, 'good')}
          >
            <Check size={16} />
            {t.recall.iKnewIt}
          </button>
        </div>
      </div>
    </div>
  );
};
