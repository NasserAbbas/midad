import React, { useMemo, useState } from 'react';
import { BookOpen, Edit3, Plus, Search, Star, Trash2, Volume2 } from 'lucide-react';
import type { Translations } from '../i18n';
import { getMasteryPercent, isWordDue, isWordMastered, isWordNew, isWordWeak } from '../sm2';
import { CATEGORY_META, LANGUAGE_META, type UILang, type Word, type WordLangCode } from '../types';
import { detectTextDir, formatNextReview, speakText } from '../utils';

interface WordsViewProps {
  words: Word[];
  t: Translations;
  uiLang: UILang;
  onAdd: () => void;
  onEdit: (word: Word) => void;
  onDelete: (id: string) => void;
  onToggleStar: (id: string) => void;
}

type StatusFilter = 'all' | 'due' | 'new' | 'learning' | 'mastered' | 'starred' | 'weak';
type SortMode = 'newest' | 'due' | 'alpha' | 'weak';

export const WordsView: React.FC<WordsViewProps> = ({
  words,
  t,
  uiLang,
  onAdd,
  onEdit,
  onDelete,
  onToggleStar,
}) => {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [langFilter, setLangFilter] = useState<WordLangCode | 'all'>('all');
  const [sortMode, setSortMode] = useState<SortMode>('newest');

  const usedLangs = useMemo(() => {
    const set = new Set<WordLangCode>();
    words.forEach((w) => set.add(w.language));
    return Array.from(set);
  }, [words]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = words.filter((w) => {
      if (langFilter !== 'all' && w.language !== langFilter) return false;
      if (statusFilter === 'due' && !isWordDue(w)) return false;
      if (statusFilter === 'new' && !isWordNew(w)) return false;
      if (statusFilter === 'mastered' && !isWordMastered(w)) return false;
      if (statusFilter === 'learning' && (isWordNew(w) || isWordMastered(w))) return false;
      if (statusFilter === 'starred' && !w.starred) return false;
      if (statusFilter === 'weak' && !isWordWeak(w)) return false;
      if (!q) return true;
      return (
        w.term.toLowerCase().includes(q) ||
        w.meaning.toLowerCase().includes(q) ||
        (w.example || '').toLowerCase().includes(q) ||
        (w.notes || '').toLowerCase().includes(q)
      );
    });

    list = [...list].sort((a, b) => {
      if (sortMode === 'alpha') return a.term.localeCompare(b.term);
      if (sortMode === 'due') return a.sm2.dueAt - b.sm2.dueAt;
      if (sortMode === 'weak') return b.stats.wrong - a.stats.wrong;
      return b.createdAt - a.createdAt;
    });
    return list;
  }, [words, query, statusFilter, langFilter, sortMode]);

  const filterChips: Array<{ id: StatusFilter; label: string }> = [
    { id: 'all', label: t.common.all },
    { id: 'due', label: t.home.dueNow },
    { id: 'starred', label: t.words.filterStarred },
    { id: 'weak', label: t.words.filterWeak },
    { id: 'new', label: t.words.filterNew },
    { id: 'learning', label: t.words.filterLearning },
    { id: 'mastered', label: t.words.filterMastered },
  ];

  return (
    <div className="stack">
      <div className="section-header" style={{ marginBottom: 4 }}>
        <div>
          <h1 className="page-title">{t.words.title}</h1>
          <p className="page-subtitle">
            {filtered.length} / {words.length} {t.common.words}
          </p>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={onAdd}>
          <Plus size={16} />
          {t.common.addWord}
        </button>
      </div>

      {/* Search & Sort */}
      <div className="row" style={{ alignItems: 'stretch' }}>
        <div className="search-wrap" style={{ flex: 1 }}>
          <Search size={18} />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.common.search}
          />
        </div>
        <select
          value={sortMode}
          onChange={(e) => setSortMode(e.target.value as SortMode)}
          style={{ width: 'auto', minWidth: 118, borderRadius: 'var(--radius-md)' }}
          aria-label="Sort"
        >
          <option value="newest">{t.words.sortNewest}</option>
          <option value="due">{t.words.sortDue}</option>
          <option value="alpha">{t.words.sortAlpha}</option>
          <option value="weak">{t.words.sortWeak}</option>
        </select>
      </div>

      {/* Filter Chips */}
      <div className="chip-scroll">
        {filterChips.map((chip) => (
          <button
            key={chip.id}
            type="button"
            className={`chip ${statusFilter === chip.id ? 'active' : ''}`}
            onClick={() => setStatusFilter(chip.id)}
          >
            {chip.label}
          </button>
        ))}
        {usedLangs.length > 1 &&
          usedLangs.map((code) => (
            <button
              key={code}
              type="button"
              className={`chip ${langFilter === code ? 'active' : ''}`}
              onClick={() => setLangFilter((cur) => (cur === code ? 'all' : code))}
            >
              {LANGUAGE_META[code][uiLang]}
            </button>
          ))}
      </div>

      {/* Word Cards */}
      {filtered.length === 0 ? (
        <div className="card empty-state">
          <div className="empty-icon">
            <BookOpen size={26} />
          </div>
          <h3>{t.words.emptyTitle}</h3>
          <p>{t.words.emptyBody}</p>
          <button type="button" className="btn btn-primary" style={{ marginTop: 16 }} onClick={onAdd}>
            <Plus size={17} />
            {t.common.addWord}
          </button>
        </div>
      ) : (
        <div className="stack-sm">
          {filtered.map((word) => {
            const mastery = getMasteryPercent(word);
            const due = isWordDue(word);
            return (
              <article className="word-card" key={word.id}>
                <div className="row-between" style={{ alignItems: 'flex-start' }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="row-wrap" style={{ gap: 8 }}>
                      <span className="word-term" dir={detectTextDir(word.term)}>
                        {word.term}
                      </span>
                      {word.pronunciation && <span className="word-pron">{word.pronunciation}</span>}
                    </div>
                    <div className="word-meaning" dir={detectTextDir(word.meaning)}>
                      {word.meaning}
                    </div>
                  </div>

                  <div className="row" style={{ gap: 2, flexShrink: 0 }}>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => speakText(word.term, word.language)}
                      title={t.common.listen}
                    >
                      <Volume2 size={17} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => onToggleStar(word.id)}
                      title={t.words.starWord}
                      style={{ color: word.starred ? 'var(--accent)' : undefined }}
                    >
                      <Star size={17} fill={word.starred ? 'currentColor' : 'none'} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => onEdit(word)}
                      title={t.common.edit}
                    >
                      <Edit3 size={16} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => {
                        if (window.confirm(t.words.deleteConfirm)) onDelete(word.id);
                      }}
                      title={t.common.delete}
                      style={{ color: 'var(--danger)' }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>

                {word.example && (
                  <div className="word-example" dir={detectTextDir(word.example)}>
                    {word.example}
                  </div>
                )}

                <div className="row-between" style={{ marginTop: 11, flexWrap: 'wrap', gap: 8 }}>
                  <div className="row-wrap" style={{ gap: 6 }}>
                    <span className="badge badge-primary">{LANGUAGE_META[word.language][uiLang]}</span>
                    <span className="badge badge-neutral">{CATEGORY_META[word.category][uiLang]}</span>
                    {due ? (
                      <span className="badge badge-accent">{t.words.dueNow}</span>
                    ) : (
                      <span className="badge badge-neutral">
                        {formatNextReview(word.sm2.dueAt, uiLang)}
                      </span>
                    )}
                  </div>

                  <div className="row" style={{ gap: 8 }}>
                    <span className="muted small">{mastery}%</span>
                    <div className="mastery-track" title={t.words.masteryLabel}>
                      <div
                        className={`mastery-fill ${mastery >= 75 ? 'high' : mastery < 35 && word.stats.seen > 0 ? 'low' : ''}`}
                        style={{ width: `${mastery}%` }}
                      />
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
