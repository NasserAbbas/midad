import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  BellRing,
  Calendar,
  Download,
  FileSpreadsheet,
  Globe,
  Monitor,
  Plus,
  RotateCcw,
  Smartphone,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { Translations } from '../i18n';
import { checkNotificationPermissionAsync, getNotificationPermission, isNativeApp } from '../notifications';
import type { AppData, AppSettings, NotificationSettings, ThemeMode, UILang, Word } from '../types';
import { downloadTextFile, generateICS, wordsToCSV } from '../utils';

interface SettingsViewProps {
  data: AppData;
  t: Translations;
  uiLang: UILang;
  canInstall: boolean;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onUpdateNotifications: (patch: Partial<NotificationSettings>) => void;
  onRequestNotifPermission: () => void;
  onTestNotification: () => void;
  onTriggerInstall: () => void;
  onImportWords: (file: File) => void;
  onAddSampleWords: () => void;
  onClearAll: () => void;
  onToast: (msg: string) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  data,
  t,
  uiLang,
  canInstall,
  onUpdateSettings,
  onUpdateNotifications,
  onRequestNotifPermission,
  onTestNotification,
  onTriggerInstall,
  onImportWords,
  onAddSampleWords,
  onClearAll,
  onToast,
}) => {
  const [newTime, setNewTime] = useState('15:00');
  const [perm, setPerm] = useState<NotificationPermission | 'unsupported'>(() => getNotificationPermission());
  const fileRef = useRef<HTMLInputElement>(null);
  const n = data.settings.notifications;

  useEffect(() => {
    checkNotificationPermissionAsync().then(setPerm);
  }, [n.enabled]);

  const permLabel =
    perm === 'granted'
      ? t.settings.notifStatusGranted
      : perm === 'denied'
        ? t.settings.notifStatusDenied
        : perm === 'unsupported'
          ? t.settings.notifUnsupported
          : t.settings.notifStatusDefault;

  const handleAddTime = () => {
    if (!newTime || n.customTimes.includes(newTime)) return;
    const next = [...n.customTimes, newTime].sort();
    onUpdateNotifications({ customTimes: next });
  };

  const handleRemoveTime = (time: string) => {
    onUpdateNotifications({ customTimes: n.customTimes.filter((x) => x !== time) });
  };

  const handleExportJson = () => {
    const json = JSON.stringify(data, null, 2);
    downloadTextFile(`midad-backup-${new Date().toISOString().slice(0, 10)}.json`, json, 'application/json');
  };

  const handleExportCsv = () => {
    const csv = wordsToCSV(data.words);
    downloadTextFile(`midad-words-${new Date().toISOString().slice(0, 10)}.csv`, csv, 'text/csv;charset=utf-8');
  };

  const handleExportIcs = () => {
    const ics = generateICS(n.customTimes, uiLang);
    downloadTextFile('midad-daily-reminders.ics', ics, 'text/calendar;charset=utf-8');
    onToast(t.settings.icsSuccess);
  };

  return (
    <div className="stack">
      <h1 className="page-title">{t.settings.title}</h1>

      {/* Install Directly Section (hidden inside installed Android APK) */}
      {!isNativeApp() && (
      <section className="card stack-sm" id="install-guide">
        <div className="row" style={{ gap: 8 }}>
          <Smartphone size={19} color="var(--accent)" />
          <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>
            {t.settings.installSection}
          </h2>
        </div>

        {canInstall && (
          <button type="button" className="btn btn-accent btn-full" onClick={onTriggerInstall}>
            <Download size={17} />
            {t.settings.installReadyBtn}
          </button>
        )}

        <div className="install-step-card">
          <h4>
            <Smartphone size={15} color="var(--primary)" />
            {t.settings.installAndroidTitle}
          </h4>
          <p>{t.settings.installAndroidSteps}</p>
          <a
            href="https://github.com/NasserAbbas/midad/releases/download/v1.0.0/Midad-v1.0.0.apk"
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary btn-sm"
            style={{ marginTop: 10, textDecoration: 'none' }}
          >
            <Download size={15} />
            {uiLang === 'ar' ? 'تحميل ملف APK مباشرة (أندرويد)' : 'Download Android APK'}
          </a>
        </div>

        <div className="install-step-card">
          <h4>
            <Smartphone size={15} color="var(--primary)" />
            {t.settings.installIosTitle}
          </h4>
          <p>{t.settings.installIosSteps}</p>
        </div>

        <div className="install-step-card">
          <h4>
            <Monitor size={15} color="var(--primary)" />
            {t.settings.installPcTitle}
          </h4>
          <p>{t.settings.installPcSteps}</p>
        </div>
      </section>
      )}

      {/* Notifications Section */}
      <section className="card stack-sm">
        <div className="row" style={{ gap: 8 }}>
          <Bell size={19} color="var(--primary)" />
          <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>
            {t.settings.notifSection}
          </h2>
        </div>

        <div className="setting-row">
          <div>
            <div className="setting-label">{t.settings.notifEnable}</div>
            <div
              className="setting-desc"
              style={{
                color: perm === 'granted' ? 'var(--success)' : perm === 'denied' ? 'var(--danger)' : undefined,
              }}
            >
              {permLabel}
            </div>
          </div>
          <button
            type="button"
            className={`toggle ${n.enabled ? 'on' : ''}`}
            onClick={() => {
              if (!n.enabled && perm !== 'granted') {
                onRequestNotifPermission();
              } else {
                onUpdateNotifications({ enabled: !n.enabled });
              }
            }}
            aria-label={t.settings.notifEnable}
          />
        </div>

        <div className="row-wrap">
          {perm !== 'granted' && perm !== 'unsupported' && (
            <button type="button" className="btn btn-primary btn-sm" onClick={onRequestNotifPermission}>
              <Bell size={15} />
              {t.settings.notifRequestBtn}
            </button>
          )}
          <button type="button" className="btn btn-soft btn-sm" onClick={onTestNotification}>
            <BellRing size={15} />
            {t.settings.notifTestBtn}
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={handleExportIcs}>
            <Calendar size={15} />
            {t.settings.exportIcs}
          </button>
        </div>

        <div className="field" style={{ marginTop: 6 }}>
          <label>{t.settings.notifMode}</label>
          <select
            value={n.mode}
            onChange={(e) =>
              onUpdateNotifications({ mode: e.target.value as NotificationSettings['mode'] })
            }
          >
            <option value="due">{t.settings.notifModeDue}</option>
            <option value="weak">{t.settings.notifModeWeak}</option>
            <option value="random">{t.settings.notifModeRandom}</option>
            <option value="quiz">{t.settings.notifModeQuiz}</option>
          </select>
        </div>

        <div className="field">
          <label>{t.settings.notifScheduleType}</label>
          <div className="segment-group">
            <button
              type="button"
              className={`segment-btn ${n.scheduleType === 'times' ? 'active' : ''}`}
              onClick={() => onUpdateNotifications({ scheduleType: 'times' })}
            >
              {t.settings.notifScheduleTimes}
            </button>
            <button
              type="button"
              className={`segment-btn ${n.scheduleType === 'interval' ? 'active' : ''}`}
              onClick={() => onUpdateNotifications({ scheduleType: 'interval' })}
            >
              {t.settings.notifScheduleInterval}
            </button>
          </div>
        </div>

        {n.scheduleType === 'interval' ? (
          <div className="field">
            <label>{t.settings.notifInterval}</label>
            <select
              value={n.intervalMinutes}
              onChange={(e) => onUpdateNotifications({ intervalMinutes: Number(e.target.value) })}
            >
              <option value={30}>30 {t.common.minutes}</option>
              <option value={60}>1 {t.common.hours}</option>
              <option value={120}>2 {t.common.hours}</option>
              <option value={180}>3 {t.common.hours}</option>
              <option value={240}>4 {t.common.hours}</option>
              <option value={360}>6 {t.common.hours}</option>
            </select>
          </div>
        ) : (
          <div className="field">
            <label>{t.settings.notifCustomTimes}</label>
            <div className="row-wrap">
              {n.customTimes.map((time) => (
                <span key={time} className="time-chip">
                  {time}
                  <button
                    type="button"
                    onClick={() => handleRemoveTime(time)}
                    style={{ display: 'inline-flex', color: 'var(--primary)' }}
                    aria-label="Remove time"
                  >
                    <X size={13} />
                  </button>
                </span>
              ))}
            </div>
            <div className="row" style={{ marginTop: 6 }}>
              <input
                type="time"
                value={newTime}
                onChange={(e) => setNewTime(e.target.value)}
                style={{ width: 'auto', minWidth: 130 }}
              />
              <button type="button" className="btn btn-outline btn-sm" onClick={handleAddTime}>
                <Plus size={15} />
                {t.settings.notifAddTime}
              </button>
            </div>
          </div>
        )}

        <div className="field">
          <label>{t.settings.notifQuietHours}</label>
          <div className="field-row">
            <input
              type="time"
              value={n.quietStart}
              onChange={(e) => onUpdateNotifications({ quietStart: e.target.value })}
            />
            <input
              type="time"
              value={n.quietEnd}
              onChange={(e) => onUpdateNotifications({ quietEnd: e.target.value })}
            />
          </div>
        </div>

        <div className="field-row">
          <div className="field">
            <label>{t.settings.notifQuizEveryDays}</label>
            <input
              type="number"
              min={1}
              max={14}
              value={n.quizReminderEveryDays}
              onChange={(e) =>
                onUpdateNotifications({ quizReminderEveryDays: Math.max(1, Number(e.target.value)) })
              }
            />
          </div>
          <div className="field">
            <label>{t.settings.notifQuizEveryWords}</label>
            <input
              type="number"
              min={2}
              max={50}
              value={n.quizReminderEveryWords}
              onChange={(e) =>
                onUpdateNotifications({ quizReminderEveryWords: Math.max(2, Number(e.target.value)) })
              }
            />
          </div>
        </div>

        <div className="banner banner-accent" style={{ marginTop: 4 }}>
          <div>
            <div className="banner-title">{t.settings.notifNoteTitle}</div>
            <div className="banner-body">{t.settings.notifNoteBody}</div>
          </div>
        </div>
      </section>

      {/* General & Appearance */}
      <section className="card">
        <div className="row" style={{ gap: 8, marginBottom: 6 }}>
          <Globe size={19} color="var(--primary)" />
          <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>
            {t.settings.generalSection}
          </h2>
        </div>

        <div className="setting-row">
          <div className="setting-label">{t.settings.uiLang}</div>
          <div className="row" style={{ gap: 6 }}>
            <button
              type="button"
              className={`chip ${data.settings.uiLang === 'ar' ? 'active' : ''}`}
              onClick={() => onUpdateSettings({ uiLang: 'ar' })}
            >
              العربية
            </button>
            <button
              type="button"
              className={`chip ${data.settings.uiLang === 'en' ? 'active' : ''}`}
              onClick={() => onUpdateSettings({ uiLang: 'en' })}
            >
              English
            </button>
          </div>
        </div>

        <div className="setting-row">
          <div className="setting-label">{t.settings.theme}</div>
          <div className="row" style={{ gap: 6 }}>
            {(
              [
                ['light', t.settings.themeLight],
                ['dark', t.settings.themeDark],
                ['system', t.settings.themeSystem],
              ] as Array<[ThemeMode, string]>
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                className={`chip ${data.settings.theme === mode ? 'active' : ''}`}
                onClick={() => onUpdateSettings({ theme: mode })}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="setting-row">
          <div className="setting-label">{t.settings.dailyGoal}</div>
          <input
            type="number"
            min={3}
            max={100}
            value={data.settings.dailyGoal}
            onChange={(e) => onUpdateSettings({ dailyGoal: Math.max(1, Number(e.target.value)) })}
            style={{ width: 84, textAlign: 'center', padding: '7px 10px' }}
          />
        </div>

        <div className="setting-row">
          <div className="setting-label">{t.settings.autoSpeak}</div>
          <button
            type="button"
            className={`toggle ${data.settings.autoSpeak ? 'on' : ''}`}
            onClick={() => onUpdateSettings({ autoSpeak: !data.settings.autoSpeak })}
            aria-label={t.settings.autoSpeak}
          />
        </div>

        <div className="setting-row">
          <div className="setting-label">{t.settings.soundEffects}</div>
          <button
            type="button"
            className={`toggle ${data.settings.soundEffects ? 'on' : ''}`}
            onClick={() => onUpdateSettings({ soundEffects: !data.settings.soundEffects })}
            aria-label={t.settings.soundEffects}
          />
        </div>
      </section>

      {/* Backup & Data */}
      <section className="card stack-sm">
        <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>
          {t.settings.dataSection}
        </h2>
        <div className="row-wrap">
          <button type="button" className="btn btn-outline btn-sm" onClick={handleExportJson}>
            <Download size={15} />
            {t.settings.exportJson}
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={handleExportCsv}>
            <FileSpreadsheet size={15} />
            {t.settings.exportCsv}
          </button>
          <button
            type="button"
            className="btn btn-soft btn-sm"
            onClick={() => fileRef.current?.click()}
          >
            <Upload size={15} />
            {t.settings.importFile}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,.csv,application/json,text/csv"
            style={{ display: 'none' }}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onImportWords(file);
              e.target.value = '';
            }}
          />
        </div>

        <div className="divider" />

        <div className="row-wrap">
          <button type="button" className="btn btn-outline btn-sm" onClick={onAddSampleWords}>
            <RotateCcw size={15} />
            {t.settings.restoreSample}
          </button>
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={() => {
              if (window.confirm(t.settings.clearConfirm)) onClearAll();
            }}
          >
            <Trash2 size={15} />
            {t.settings.clearAll}
          </button>
        </div>

        <p className="muted small" style={{ margin: '6px 0 0' }}>
          {t.settings.aboutText}
        </p>
      </section>
    </div>
  );
};
export type { Word };
