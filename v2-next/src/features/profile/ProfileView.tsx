'use client';

import dynamic from 'next/dynamic';
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { InfoModal } from '@/components/shell/InfoModal';
import { evaluatePasswordSecurity } from '@/domain/auth/password-policy';
import type {
  AdminPortalModalProps,
  AdminPortalRepository,
} from '@/features/admin/AdminPortalModal';
import { useAuth } from '@/features/auth/AuthContext';

const LazyAdminPortalModal = dynamic<AdminPortalModalProps>(
  () => import('@/features/admin/AdminPortalModal'),
  { ssr: false }
);

const AVATAR_OPTIONS = ['SP', 'AT', 'GZ', 'KL', 'DM'] as const;
const LEVEL_OPTIONS = ['Başlangıç', 'Orta Seviye', 'İleri Seviye'] as const;
const GENDER_OPTIONS = ['Belirtilmedi', 'Erkek', 'Kadın'] as const;

function withCurrentOption(base: readonly string[], current: string): string[] {
  const clean = current.trim();
  if (!clean || base.includes(clean)) {
    return [...base];
  }
  return [clean, ...base];
}

const INPUT_CLASS =
  'h-[40px] w-full rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#121024] px-3 text-[13px] text-[#F8FAFC] placeholder:text-[#94A3B8] focus:border-[#8B5CF6] focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[#8B5CF6]';

const LABEL_CLASS = 'block text-[12px] font-medium text-[#CBD5E1]';

const PRIMARY_BTN_CLASS =
  'inline-flex h-[40px] w-full items-center justify-center rounded-lg border-0 bg-[#6D28D9] px-4 text-[13px] font-semibold text-[#FFFFFF] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6]';

const SECONDARY_BTN_CLASS =
  'inline-flex h-[40px] items-center justify-center rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#121024] px-4 text-[13px] font-medium text-[#F8FAFC] transition-colors hover:border-[rgba(167,139,250,0.38)] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6]';

function EyeIcon({ visible }: { visible: boolean }): React.ReactElement {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {visible ? (
        <>
          <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20C5 20 1 12 1 12a21.8 21.8 0 0 1 5.06-5.94" />
          <path d="M9.9 4.24A10.94 10.94 0 0 1 12 4c7 0 11 8 11 8a21.8 21.8 0 0 1-2.16 3.19" />
          <line x1="1" y1="1" x2="23" y2="23" />
        </>
      ) : (
        <>
          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8Z" />
          <circle cx="12" cy="12" r="3" />
        </>
      )}
    </svg>
  );
}

const PICTOGRAPHIC_GLOBAL_RE = /[\p{Extended_Pictographic}\uFE0F\u200D]/gu;

function deriveMonogram(avatar: string, name: string): string {
  const rawAvatar = avatar.trim();
  if (rawAvatar && !/\p{Extended_Pictographic}/u.test(rawAvatar)) {
    const cleanAvatar = rawAvatar.toUpperCase().slice(0, 2);
    if (cleanAvatar.length === 2) return cleanAvatar;
  }
  const parts = name
    .replace(PICTOGRAPHIC_GLOBAL_RE, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ''}${parts[1]![0] ?? ''}`.toUpperCase() || 'SP';
  }
  return parts[0]?.slice(0, 2).toUpperCase() || 'SP';
}

function ShadowNotice(): React.ReactElement {
  return (
    <div
      role="status"
      className="flex items-start gap-2 text-[12px] leading-snug text-[#CBD5E1]"
    >
      <span
        aria-hidden="true"
        className="mt-1.5 inline-block h-[6px] w-[6px] shrink-0 rounded-full bg-[#8B5CF6]"
      />
      <span>Salt-Okunur Doğrulama Modu aktif — bulut değişikliği kapalı.</span>
    </div>
  );
}

export interface ProfileViewProps {
  adminRepo?: AdminPortalRepository;
  AdminModalComponent?: React.ComponentType<AdminPortalModalProps>;
}

export function ProfileView({
  adminRepo,
  AdminModalComponent,
}: ProfileViewProps): React.ReactElement | null {
  const {
    user,
    isAdmin,
    isShadowMode,
    deviceKeys,
    updateProfile,
    upgradePassword,
    saveLocalDeviceKeys,
    clearLocalDeviceKeys,
    signOut,
  } = useAuth();

  const idPrefix = useId();

  // Collapsible drawers (closed by default).
  const [profileDrawerOpen, setProfileDrawerOpen] = useState(false);
  const [passwordDrawerOpen, setPasswordDrawerOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);

  // Profile editor state.
  const [editName, setEditName] = useState('');
  const [editAvatar, setEditAvatar] = useState<string>('SP');
  const [editLevel, setEditLevel] = useState<string>('Orta Seviye');
  const [editGender, setEditGender] = useState<string>('Belirtilmedi');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);

  // Password editor state.
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordNotice, setPasswordNotice] = useState<string | null>(null);

  // Device-only keys state.
  const [geminiKey, setGeminiKey] = useState('');
  const [tredictToken, setTredictToken] = useState('');
  const [intervalsToken, setIntervalsToken] = useState('');
  const [showGeminiKey, setShowGeminiKey] = useState(false);
  const [showTredictToken, setShowTredictToken] = useState(false);
  const [showIntervalsToken, setShowIntervalsToken] = useState(false);
  const [keysNotice, setKeysNotice] = useState<string | null>(null);

  const activeUserAppUid = user?.appUid ?? '';
  const prevAppUidRef = useRef(activeUserAppUid);

  // Reset transient drawer/admin/password state when switching away from an active user.
  useEffect(() => {
    const prevAppUid = prevAppUidRef.current;
    prevAppUidRef.current = activeUserAppUid;
    if (!prevAppUid || prevAppUid === activeUserAppUid) {
      return;
    }
    setProfileDrawerOpen(false);
    setPasswordDrawerOpen(false);
    setAdminOpen(false);
    setProfileError(null);
    setProfileNotice(null);
    setPasswordError(null);
    setPasswordNotice(null);
    setNewPassword('');
    setConfirmPassword('');
    setShowNewPassword(false);
    setShowGeminiKey(false);
    setShowTredictToken(false);
    setShowIntervalsToken(false);
    setKeysNotice(null);
  }, [activeUserAppUid]);

  // Sync profile draft fields with session profile.
  useEffect(() => {
    if (!user) return;
    setEditName(user.name);
    setEditAvatar(deriveMonogram(user.avatar, user.name));
    setEditLevel(user.level.trim() || 'Orta Seviye');
    setEditGender(user.gender.trim() || 'Belirtilmedi');
  }, [user]);

  // Sync local device keys cleanly whenever context updates.
  useEffect(() => {
    setGeminiKey(deviceKeys.geminiApiKey);
    setTredictToken(deviceKeys.tredictToken);
    setIntervalsToken(deviceKeys.intervalsToken);
  }, [deviceKeys.geminiApiKey, deviceKeys.tredictToken, deviceKeys.intervalsToken]);

  // Ensure modal never stays mounted if role drops.
  useEffect(() => {
    if (!isAdmin && adminOpen) {
      setAdminOpen(false);
    }
  }, [isAdmin, adminOpen]);

  const handleCloseAdmin = useCallback(() => {
    setAdminOpen(false);
  }, []);

  const levelOptions = useMemo(
    () => withCurrentOption(LEVEL_OPTIONS, user?.level ?? ''),
    [user?.level]
  );

  const genderOptions = useMemo(
    () => withCurrentOption(GENDER_OPTIONS, user?.gender ?? ''),
    [user?.gender]
  );

  const passwordCheck = useMemo(
    () =>
      evaluatePasswordSecurity(newPassword, {
        username: user?.username,
        name: user?.name,
        email: user?.email,
      }),
    [newPassword, user?.email, user?.name, user?.username]
  );

  const hasSavedDeviceKeys = Boolean(
    deviceKeys.geminiApiKey || deviceKeys.tredictToken || deviceKeys.intervalsToken
  );

  if (!user) {
    return null;
  }

  const monogram = deriveMonogram(user.avatar, user.name);
  const ActiveAdminModal = AdminModalComponent ?? LazyAdminPortalModal;

  const handleProfileSave = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault();
    if (isShadowMode) return;
    setProfileError(null);
    setProfileNotice(null);

    const cleanName = editName.trim().replace(/\s+/g, ' ');
    if (cleanName.length < 2) {
      setProfileError('Ad Soyad en az 2 karakter olmalıdır.');
      return;
    }

    setProfileSaving(true);
    try {
      const res = await updateProfile({
        name: cleanName,
        avatar: editAvatar,
        level: editLevel,
        gender: editGender,
      });
      if (!res.ok) {
        setProfileError(res.error ?? 'Profil güncellenemedi.');
        return;
      }
      setProfileNotice('Profil bilgileri kaydedildi.');
    } finally {
      setProfileSaving(false);
    }
  };

  const handlePasswordSave = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault();
    if (isShadowMode) return;
    setPasswordError(null);
    setPasswordNotice(null);

    if (!passwordCheck.isValid) {
      setPasswordError(passwordCheck.reason);
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Girilen şifreler eşleşmiyor.');
      return;
    }

    setPasswordSaving(true);
    try {
      const res = await upgradePassword(newPassword);
      if (!res.ok) {
        setPasswordError(res.error ?? 'Şifre güncellenemedi.');
        return;
      }
      setNewPassword('');
      setConfirmPassword('');
      setPasswordNotice('Şifreniz güncellendi.');
    } finally {
      setPasswordSaving(false);
    }
  };

  const handleSaveKeys = (event: React.FormEvent): void => {
    event.preventDefault();
    saveLocalDeviceKeys({
      geminiApiKey: geminiKey,
      tredictToken,
      intervalsToken,
    });
    setKeysNotice('Anahtarlar bu cihaza kaydedildi.');
  };

  const handleClearKeys = (): void => {
    clearLocalDeviceKeys();
    setGeminiKey('');
    setTredictToken('');
    setIntervalsToken('');
    setKeysNotice('Cihaz içi anahtarlar temizlendi.');
  };

  const nameInputId = `${idPrefix}-name`;
  const levelSelectId = `${idPrefix}-level`;
  const genderSelectId = `${idPrefix}-gender`;
  const newPwId = `${idPrefix}-new-pw`;
  const confirmPwId = `${idPrefix}-confirm-pw`;
  const geminiId = `${idPrefix}-gemini`;
  const tredictId = `${idPrefix}-tredict`;
  const intervalsId = `${idPrefix}-intervals`;

  return (
    <div className="space-y-4">
      {/* 1. Athlete Summary & Collapsible Profile / Password Drawers */}
      <section className="rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] px-4 py-3.5">
        <div className="flex items-center justify-between gap-3 pb-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <div
              aria-hidden="true"
              className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-full border border-[rgba(167,139,250,0.28)] bg-[#121024] text-[14px] font-bold tracking-[0.04em] text-[#F8FAFC]"
            >
              {monogram}
            </div>
            <div className="min-w-0">
              <h1 className="m-0 truncate whitespace-nowrap text-[16px] font-semibold text-[#F8FAFC]">
                {user.name}
              </h1>
              <div className="mt-0.5 flex items-center gap-2 text-[12px] text-[#94A3B8]">
                {user.username ? (
                  <span className="truncate whitespace-nowrap">@{user.username}</span>
                ) : null}
                <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[#CBD5E1]">
                  <span
                    aria-hidden="true"
                    className="inline-block h-[6px] w-[6px] rounded-full bg-[#8B5CF6]"
                  />
                  {isAdmin ? 'Yönetici' : 'Sporcu'}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              void signOut();
            }}
            className="inline-flex h-[34px] shrink-0 items-center justify-center rounded-md border border-[rgba(167,139,250,0.18)] bg-[#121024] px-3 text-[12px] font-medium whitespace-nowrap text-[#F8FAFC] transition-colors hover:border-[rgba(167,139,250,0.38)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6]"
          >
            Çıkış Yap
          </button>
        </div>

        {/* Flat hairline profile facts */}
        <div className="border-t border-[rgba(255,255,255,0.06)]">
          {user.email ? (
            <div className="flex items-center justify-between gap-4 border-b border-[rgba(255,255,255,0.06)] py-2.5 text-[13px]">
              <span className="text-[#94A3B8]">E-posta</span>
              <span className="truncate font-medium text-[#CBD5E1]">{user.email}</span>
            </div>
          ) : null}
          <div className="flex items-center justify-between gap-4 border-b border-[rgba(255,255,255,0.06)] py-2.5 text-[13px]">
            <span className="text-[#94A3B8]">Seviye</span>
            <span className="font-medium text-[#F8FAFC]">
              {user.level || 'Orta Seviye'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4 py-2.5 text-[13px]">
            <span className="text-[#94A3B8]">Cinsiyet</span>
            <span className="font-medium text-[#F8FAFC]">
              {user.gender.trim() || 'Belirtilmedi'}
            </span>
          </div>
        </div>

        {/* Flush Collapsible Drawer: Profil Ayarları */}
        <div className="border-t border-[rgba(255,255,255,0.06)]">
          <button
            type="button"
            aria-expanded={profileDrawerOpen}
            onClick={() => {
              setProfileDrawerOpen((prev) => !prev);
              setProfileError(null);
              setProfileNotice(null);
            }}
            className="flex w-full items-center justify-between gap-3 border-0 bg-transparent py-3 text-left text-[13px] font-medium text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-[#8B5CF6]"
          >
            <span>Profil Ayarları</span>
            <span className="text-[12px] font-normal text-[#CBD5E1]">
              {profileDrawerOpen ? 'Gizle' : 'Düzenle'}
            </span>
          </button>

          {profileDrawerOpen ? (
            <form
              onSubmit={(event) => {
                void handleProfileSave(event);
              }}
              noValidate
              className="space-y-3 border-t border-[rgba(255,255,255,0.06)] pt-3 pb-3"
            >
              <div className="space-y-1.5">
                <label htmlFor={nameInputId} className={LABEL_CLASS}>
                  Ad Soyad
                </label>
                <input
                  id={nameInputId}
                  type="text"
                  autoComplete="name"
                  maxLength={120}
                  value={editName}
                  onChange={(e) => {
                    setEditName(e.target.value);
                    setProfileError(null);
                    setProfileNotice(null);
                  }}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <span className={LABEL_CLASS}>Avatar</span>
                <div className="grid grid-cols-5 gap-2">
                  {AVATAR_OPTIONS.map((code) => {
                    const selected = editAvatar === code;
                    return (
                      <button
                        key={code}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => {
                          setEditAvatar(code);
                          setProfileNotice(null);
                        }}
                        className={`h-[36px] rounded-md text-[12px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6] ${
                          selected
                            ? 'border-0 bg-[#6D28D9] text-[#FFFFFF]'
                            : 'border border-[rgba(167,139,250,0.18)] bg-[#121024] text-[#CBD5E1] hover:text-[#F8FAFC]'
                        }`}
                      >
                        {code}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1.5">
                  <label htmlFor={levelSelectId} className={LABEL_CLASS}>
                    Seviye
                  </label>
                  <select
                    id={levelSelectId}
                    value={editLevel}
                    onChange={(e) => {
                      setEditLevel(e.target.value);
                      setProfileNotice(null);
                    }}
                    className={INPUT_CLASS}
                  >
                    {levelOptions.map((lvl) => (
                      <option key={lvl} value={lvl} className="bg-[#121024] text-[#F8FAFC]">
                        {lvl}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor={genderSelectId} className={LABEL_CLASS}>
                    Cinsiyet
                  </label>
                  <select
                    id={genderSelectId}
                    value={editGender}
                    onChange={(e) => {
                      setEditGender(e.target.value);
                      setProfileNotice(null);
                    }}
                    className={INPUT_CLASS}
                  >
                    {genderOptions.map((g) => (
                      <option key={g} value={g} className="bg-[#121024] text-[#F8FAFC]">
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {isShadowMode ? <ShadowNotice /> : null}

              {profileError ? (
                <div role="alert" className="flex items-start gap-2 text-[12px] text-[#FCA5A5]">
                  <span
                    aria-hidden="true"
                    className="mt-1.5 inline-block h-[6px] w-[6px] shrink-0 rounded-full bg-[#F87171]"
                  />
                  <span>{profileError}</span>
                </div>
              ) : null}

              {profileNotice ? (
                <div role="status" className="flex items-center gap-2 text-[12px] text-[#CBD5E1]">
                  <span
                    aria-hidden="true"
                    className="inline-block h-[6px] w-[6px] shrink-0 rounded-full bg-[#8B5CF6]"
                  />
                  <span>{profileNotice}</span>
                </div>
              ) : null}

              <button
                type="submit"
                disabled={isShadowMode || profileSaving}
                className={PRIMARY_BTN_CLASS}
              >
                {profileSaving ? 'Kaydediliyor' : 'Profili Kaydet'}
              </button>
            </form>
          ) : null}
        </div>

        {/* Flush Collapsible Drawer: Şifre Değiştir */}
        <div className="border-t border-[rgba(255,255,255,0.06)]">
          <button
            type="button"
            aria-expanded={passwordDrawerOpen}
            onClick={() => {
              setPasswordDrawerOpen((prev) => !prev);
              setPasswordError(null);
              setPasswordNotice(null);
            }}
            className="flex w-full items-center justify-between gap-3 border-0 bg-transparent pt-3 text-left text-[13px] font-medium text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-[#8B5CF6]"
          >
            <span>Şifre Değiştir</span>
            <span className="text-[12px] font-normal text-[#CBD5E1]">
              {passwordDrawerOpen ? 'Gizle' : 'Aç'}
            </span>
          </button>

          {passwordDrawerOpen ? (
            <form
              onSubmit={(event) => {
                void handlePasswordSave(event);
              }}
              noValidate
              className="mt-3 space-y-3 border-t border-[rgba(255,255,255,0.06)] pt-3"
            >
              <div className="space-y-1.5">
                <label htmlFor={newPwId} className={LABEL_CLASS}>
                  Yeni Şifre
                </label>
                <div className="relative">
                  <input
                    id={newPwId}
                    type={showNewPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      setPasswordError(null);
                      setPasswordNotice(null);
                    }}
                    placeholder="En az 8 karakter"
                    className={`${INPUT_CLASS} pr-10`}
                  />
                  <button
                    type="button"
                    aria-label={showNewPassword ? 'Şifreyi gizle' : 'Şifreyi göster'}
                    aria-pressed={showNewPassword}
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    className="absolute top-1/2 right-1 inline-flex h-[32px] w-[32px] -translate-y-1/2 items-center justify-center rounded-md border-0 bg-transparent text-[#94A3B8] hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-[#8B5CF6]"
                  >
                    <EyeIcon visible={showNewPassword} />
                  </button>
                </div>

                {newPassword ? (
                  <div className="space-y-1 pt-0.5" aria-live="polite">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-[#94A3B8]">Şifre Gücü</span>
                      <span
                        className={
                          passwordCheck.isValid
                            ? 'font-medium text-[#F8FAFC]'
                            : 'text-[#CBD5E1]'
                        }
                      >
                        {passwordCheck.levelLabel}
                      </span>
                    </div>
                    <div className="h-[4px] w-full overflow-hidden rounded-full bg-[#121024]">
                      <div
                        className={`h-full rounded-full transition-all ${
                          passwordCheck.isValid ? 'bg-[#8B5CF6]' : 'bg-[#64748B]'
                        }`}
                        style={{
                          width: `${Math.max(12, Math.min(100, passwordCheck.score * 20))}%`,
                        }}
                      />
                    </div>
                  </div>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <label htmlFor={confirmPwId} className={LABEL_CLASS}>
                  Yeni Şifre Tekrar
                </label>
                <input
                  id={confirmPwId}
                  type={showNewPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    setPasswordError(null);
                    setPasswordNotice(null);
                  }}
                  placeholder="Yeni şifrenizi tekrar girin"
                  className={INPUT_CLASS}
                />
              </div>

              {isShadowMode ? <ShadowNotice /> : null}

              {passwordError ? (
                <div role="alert" className="flex items-start gap-2 text-[12px] text-[#FCA5A5]">
                  <span
                    aria-hidden="true"
                    className="mt-1.5 inline-block h-[6px] w-[6px] shrink-0 rounded-full bg-[#F87171]"
                  />
                  <span>{passwordError}</span>
                </div>
              ) : null}

              {passwordNotice ? (
                <div role="status" className="flex items-center gap-2 text-[12px] text-[#CBD5E1]">
                  <span
                    aria-hidden="true"
                    className="inline-block h-[6px] w-[6px] shrink-0 rounded-full bg-[#8B5CF6]"
                  />
                  <span>{passwordNotice}</span>
                </div>
              ) : null}

              <button
                type="submit"
                disabled={isShadowMode || passwordSaving}
                className={PRIMARY_BTN_CLASS}
              >
                {passwordSaving ? 'Güncelleniyor' : 'Şifreyi Güncelle'}
              </button>
            </form>
          ) : null}
        </div>
      </section>

      {/* 2. Cihaz İçi Anahtarlar (3A: Strictly Local-Only) */}
      <section className="rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] px-4 py-3.5">
        <div className="flex items-center justify-between gap-2 pb-2.5">
          <div className="flex min-w-0 items-center gap-1.5">
            <span
              aria-hidden="true"
              className="inline-block h-[7px] w-[7px] shrink-0 rounded-full bg-[#8B5CF6]"
            />
            <h2 className="m-0 whitespace-nowrap text-[14px] font-semibold text-[#F8FAFC]">
              Cihaz İçi Anahtarlar
            </h2>
            <InfoModal title="Anahtar Gizliliği" label="Cihaz içi anahtar gizliliği">
              <div className="space-y-2">
                <p className="m-0 border-b border-[rgba(255,255,255,0.06)] pb-2 text-[#CBD5E1]">
                  Bu anahtarlar yalnızca bu cihazda saklanır.
                </p>
                <p className="m-0 border-b border-[rgba(255,255,255,0.06)] pb-2 text-[#CBD5E1]">
                  Google Firebase bulut veritabanına gönderilmez.
                </p>
                <p className="m-0 text-[#CBD5E1]">
                  Hesabınıza özeldir ve tek tıkla temizlenebilir.
                </p>
              </div>
            </InfoModal>
          </div>
          <span className="shrink-0 whitespace-nowrap text-[11px] font-medium text-[#94A3B8]">
            {hasSavedDeviceKeys ? 'Kayıtlı' : 'Boş'}
          </span>
        </div>

        <form
          onSubmit={handleSaveKeys}
          autoComplete="off"
          className="space-y-3 border-t border-[rgba(255,255,255,0.06)] pt-3"
        >
          <div className="space-y-1.5">
            <label htmlFor={geminiId} className={LABEL_CLASS}>
              Gemini API Anahtarı
            </label>
            <div className="relative">
              <input
                id={geminiId}
                name="device_gemini_key"
                type={showGeminiKey ? 'text' : 'password'}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={geminiKey}
                onChange={(e) => {
                  setGeminiKey(e.target.value);
                  setKeysNotice(null);
                }}
                placeholder="İsteğe bağlı"
                className={`${INPUT_CLASS} pr-10`}
              />
              <button
                type="button"
                aria-label={showGeminiKey ? 'Gemini anahtarını gizle' : 'Gemini anahtarını göster'}
                aria-pressed={showGeminiKey}
                onClick={() => setShowGeminiKey((prev) => !prev)}
                className="absolute top-1/2 right-1 inline-flex h-[32px] w-[32px] -translate-y-1/2 items-center justify-center rounded-md border-0 bg-transparent text-[#94A3B8] hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-[#8B5CF6]"
              >
                <EyeIcon visible={showGeminiKey} />
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor={tredictId} className={LABEL_CLASS}>
              Tredict Anahtarı
            </label>
            <div className="relative">
              <input
                id={tredictId}
                name="device_tredict_token"
                type={showTredictToken ? 'text' : 'password'}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={tredictToken}
                onChange={(e) => {
                  setTredictToken(e.target.value);
                  setKeysNotice(null);
                }}
                placeholder="İsteğe bağlı"
                className={`${INPUT_CLASS} pr-10`}
              />
              <button
                type="button"
                aria-label={showTredictToken ? 'Tredict anahtarını gizle' : 'Tredict anahtarını göster'}
                aria-pressed={showTredictToken}
                onClick={() => setShowTredictToken((prev) => !prev)}
                className="absolute top-1/2 right-1 inline-flex h-[32px] w-[32px] -translate-y-1/2 items-center justify-center rounded-md border-0 bg-transparent text-[#94A3B8] hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-[#8B5CF6]"
              >
                <EyeIcon visible={showTredictToken} />
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor={intervalsId} className={LABEL_CLASS}>
              Intervals.icu Anahtarı
            </label>
            <div className="relative">
              <input
                id={intervalsId}
                name="device_intervals_token"
                type={showIntervalsToken ? 'text' : 'password'}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={intervalsToken}
                onChange={(e) => {
                  setIntervalsToken(e.target.value);
                  setKeysNotice(null);
                }}
                placeholder="İsteğe bağlı"
                className={`${INPUT_CLASS} pr-10`}
              />
              <button
                type="button"
                aria-label={
                  showIntervalsToken
                    ? 'Intervals.icu anahtarını gizle'
                    : 'Intervals.icu anahtarını göster'
                }
                aria-pressed={showIntervalsToken}
                onClick={() => setShowIntervalsToken((prev) => !prev)}
                className="absolute top-1/2 right-1 inline-flex h-[32px] w-[32px] -translate-y-1/2 items-center justify-center rounded-md border-0 bg-transparent text-[#94A3B8] hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-[#8B5CF6]"
              >
                <EyeIcon visible={showIntervalsToken} />
              </button>
            </div>
          </div>

          {deviceKeys.hasLegacyWatchVault ? (
            <p className="m-0 text-[12px] text-[#94A3B8]">
              Eski saat kasası bu cihazda mevcut.
            </p>
          ) : null}

          {keysNotice ? (
            <div role="status" className="flex items-center gap-2 text-[12px] text-[#CBD5E1]">
              <span
                aria-hidden="true"
                className="inline-block h-[6px] w-[6px] shrink-0 rounded-full bg-[#8B5CF6]"
              />
              <span>{keysNotice}</span>
            </div>
          ) : null}

          <div className="grid grid-cols-[1fr_auto] gap-2 pt-0.5">
            <button type="submit" className={PRIMARY_BTN_CLASS}>
              Anahtarları Kaydet
            </button>
            <button
              type="button"
              onClick={handleClearKeys}
              className={SECONDARY_BTN_CLASS}
            >
              Temizle
            </button>
          </div>
        </form>
      </section>

      {/* 3. Admin Portal Entry (strictly mounted only when verified admin opens it) */}
      {isAdmin ? (
        <section className="rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] px-4 py-3.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2">
              <span
                aria-hidden="true"
                className="inline-block h-[7px] w-[7px] shrink-0 rounded-full bg-[#8B5CF6]"
              />
              <h2 className="m-0 whitespace-nowrap text-[14px] font-semibold text-[#F8FAFC]">
                Yönetim
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setAdminOpen(true)}
              className="inline-flex h-[36px] shrink-0 items-center justify-center rounded-lg border-0 bg-[#6D28D9] px-3.5 text-[12px] font-semibold whitespace-nowrap text-[#FFFFFF] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6]"
            >
              Yönetici Portalı
            </button>
          </div>
        </section>
      ) : null}

      {isAdmin && adminOpen ? (
        <ActiveAdminModal
          open={adminOpen}
          onClose={handleCloseAdmin}
          currentUser={user}
          isShadowMode={isShadowMode}
          adminRepo={adminRepo}
        />
      ) : null}
    </div>
  );
}
