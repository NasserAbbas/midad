import React, { useEffect, useState } from 'react';
import { Star, X } from 'lucide-react';
import type { Translations } from '../i18n';
import {
  CATEGORY_META,
  LANGUAGE_META,
  type UILang,
  type Word,
  type WordCategory,
  type WordLangCode,
} from '../types';
import { detectTextDir } from '../utils';

interface WordModalProps {
  open: boolean;
  editingWord: Word | null;
  t: Translations;
  uiLang: UILang;
  onClose: () => void;
  onSave: (payload: {
    term: string;
    meaning: string;
    pronunciation: string;
    example: string;
    notes: string;
    language: WordLangCode;
    category: WordCategory;
    starred: boolean;
  }) => void;
}

const LANG_CODES = Object.keys(LANGUAGE_META) as WordLangCode[];
const CAT_CODES = Object.keys(CATEGORY_META) as WordCategory[];

export const WordModal: React.FC<WordModalProps> = ({
  open,
  editingWord,
  t,
  uiLang,
  onClose,
  onSave,
}) => {
  const [term, setTerm] = useState('');
  const [meaning, setMeaning] = useState('');
  const [pronunciation, setPronunciation] = useState('');
  const [example, setExample] = useState('');
  const [notes, setNotes] = useState('');
  const [language, setLanguage] = useState<WordLangCode>('en');
  const [category, setCategory] = useState<WordCategory>('general');
  const [starred, setStarred] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingWord) {
      setTerm(editingWord.term);
      setMeaning(editingWord.meaning);
      setPronunciation(editingWord.pronunciation || '');
      setExample(editingWord.example || '');
      setNotes(editingWord.notes || '');
      setLanguage(editingWord.language);
      setCategory(editingWord.category);
      setStarred(editingWord.starred);
    } else {
      setTerm('');
      setMeaning('');
      setPronunciation('');
      setExample('');
      setNotes('');
      setLanguage('en');
      setCategory('daily');
      setStarred(false);
    }
  }, [open, editingWord]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!term.trim() || !meaning.trim()) return;
    onSave({
      term: term.trim(),
      meaning: meaning.trim(),
      pronunciation: pronunciation.trim(),
      example: example.trim(),
      notes: notes.trim(),
      language,
      category,
      starred,
    });
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="row-between" style={{ marginBottom: 18 }}>
          <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800 }}>
            {editingWord ? t.words.formEditTitle : t.words.formAddTitle}
          </h2>
          <div className="row">
            <button
              type="button"
              className="icon-btn"
              onClick={() => setStarred((s) => !s)}
              title={t.words.starWord}
              style={{ color: starred ? 'var(--accent)' : undefined }}
            >
              <Star size={20} fill={starred ? 'currentColor' : 'none'} />
            </button>
            <button type="button" className="icon-btn" onClick={onClose} aria-label={t.common.close}>
              <X size={20} />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="stack">
          <div className="field">
            <label htmlFor="midad-term">{t.words.termLabel} *</label>
            <input
              id="midad-term"
              autoFocus
              required
              dir={term ? detectTextDir(term) : 'auto'}
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              placeholder={t.words.termPlaceholder}
            />
          </div>

          <div className="field">
            <label htmlFor="midad-meaning">{t.words.meaningLabel} *</label>
            <input
              id="midad-meaning"
              required
              dir={meaning ? detectTextDir(meaning) : 'auto'}
              value={meaning}
              onChange={(e) => setMeaning(e.target.value)}
              placeholder={t.words.meaningPlaceholder}
            />
          </div>

          <div className="field-row">
            <div className="field">
              <label htmlFor="midad-lang">{t.words.languageLabel}</label>
              <select
                id="midad-lang"
                value={language}
                onChange={(e) => setLanguage(e.target.value as WordLangCode)}
              >
                {LANG_CODES.map((code) => (
                  <option key={code} value={code}>
                    {LANGUAGE_META[code][uiLang]}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="midad-cat">{t.words.categoryLabel}</label>
              <select
                id="midad-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as WordCategory)}
              >
                {CAT_CODES.map((code) => (
                  <option key={code} value={code}>
                    {CATEGORY_META[code][uiLang]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="field">
            <label htmlFor="midad-pron">
              {t.words.pronunciationLabel}{' '}
              <span className="muted small">({t.common.optional})</span>
            </label>
            <input
              id="midad-pron"
              dir="auto"
              value={pronunciation}
              onChange={(e) => setPronunciation(e.target.value)}
              placeholder={t.words.pronunciationPlaceholder}
            />
          </div>

          <div className="field">
            <label htmlFor="midad-ex">
              {t.words.exampleLabel} <span className="muted small">({t.common.optional})</span>
            </label>
            <textarea
              id="midad-ex"
              dir="auto"
              value={example}
              onChange={(e) => setExample(e.target.value)}
              placeholder={t.words.examplePlaceholder}
            />
          </div>

          <div className="field">
            <label htmlFor="midad-notes">
              {t.words.notesLabel} <span className="muted small">({t.common.optional})</span>
            </label>
            <input
              id="midad-notes"
              dir="auto"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t.words.notesPlaceholder}
            />
          </div>

          <div className="row" style={{ marginTop: 6 }}>
            <button type="submit" className="btn btn-primary btn-full">
              {t.common.save}
            </button>
            <button type="button" className="btn btn-outline" onClick={onClose}>
              {t.common.cancel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
