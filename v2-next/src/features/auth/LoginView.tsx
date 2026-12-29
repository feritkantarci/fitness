'use client';

import Link from 'next/link';
import React, { useEffect, useId, useMemo, useState } from 'react';
import { evaluatePasswordSecurity } from '@/domain/auth/password-policy';
import { isValidUsernameDocId, toUsernameDocId } from '@/domain/auth/username-codec';
import { useAuth } from './AuthContext';

export type LoginViewMode = 'login' | 'register' | 'reset';

export interface LoginViewProps {
  initialMode?: LoginViewMode;
  onAuthenticated?: () => void;
  onReturnToMode?: (mode: 'login' | 'register') => void;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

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

function GoogleMarkIcon(): React.ReactElement {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 12h-9" />
      <path d="M12 3a9 9 0 1 0 9 9" />
    </svg>
  );
}

function StatusMessage({
  tone,
  message,
}: {
  tone: 'error' | 'info';
  message: string;
}): React.ReactElement {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className="flex items-start gap-2 pt-1 text-[12px] leading-snug"
    >
      <span
        aria-hidden="true"
        className={`mt-1.5 inline-block h-[6px] w-[6px] shrink-0 rounded-full ${
          tone === 'error' ? 'bg-[#F87171]' : 'bg-[#8B5CF6]'
        }`}
      />
      <span className={tone === 'error' ? 'text-[#FCA5A5]' : 'text-[#CBD5E1]'}>{message}</span>
    </div>
  );
}

function PasswordStrengthMeter({
  password,
  username,
  name,
  email,
}: {
  password: string;
  username?: string;
  name?: string;
  email?: string;
}): React.ReactElement | null {
  const result = useMemo(
    () =>
      evaluatePasswordSecurity(password, {
        username,
        name,
        email,
      }),
    [email, name, password, username]
  );

  if (!password) {
    return null;
  }

  const widthPercent = Math.max(12, Math.min(100, result.score * 20));

  return (
    <div className="space-y-1.5 pt-1" aria-live="polite">
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="text-[#94A3B8]">Şifre Gücü</span>
        <span className={result.isValid ? 'font-medium text-[#F8FAFC]' : 'text-[#CBD5E1]'}>
          {result.levelLabel}
        </span>
      </div>
      <div className="h-[4px] w-full overflow-hidden rounded-full bg-[#121024]">
        <div
          className={`h-full rounded-full transition-all ${
            result.isValid ? 'bg-[#8B5CF6]' : 'bg-[#64748B]'
          }`}
          style={{ width: `${widthPercent}%` }}
        />
      </div>
      {!result.isValid ? (
        <p className="m-0 text-[11px] leading-snug text-[#94A3B8]">{result.reason}</p>
      ) : null}
    </div>
  );
}

const INPUT_CLASS =
  'h-[42px] w-full rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#121024] px-3 text-[14px] text-[#F8FAFC] placeholder:text-[#94A3B8] focus:border-[#8B5CF6] focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[#8B5CF6]';

const LABEL_CLASS = 'block text-[12px] font-medium text-[#CBD5E1]';

const PRIMARY_BUTTON_CLASS =
  'inline-flex h-[42px] w-full items-center justify-center rounded-lg border-0 bg-[#6D28D9] px-4 text-[14px] font-semibold text-[#FFFFFF] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-55 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6]';

const SECONDARY_BUTTON_CLASS =
  'inline-flex h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#121024] px-4 text-[13px] font-medium text-[#F8FAFC] transition-colors hover:border-[rgba(167,139,250,0.38)] disabled:cursor-not-allowed disabled:opacity-55 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6]';

export function LoginView({
  initialMode = 'login',
  onAuthenticated,
  onReturnToMode,
}: LoginViewProps): React.ReactElement {
  const {
    status,
    user,
    authError,
    signIn,
    signInWithGoogle,
    register,
    requestPasswordReset,
    upgradePassword,
    signOut,
    clearAuthError,
  } = useAuth();

  const idPrefix = useId();
  const [mode, setMode] = useState<LoginViewMode>(initialMode);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);
  const [localError, setLocalError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  // Login & Reset fields
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Register fields
  const [regName, setRegName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regPasswordConfirm, setRegPasswordConfirm] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);

  // Upgrade fields
  const [upgradeNewPassword, setUpgradeNewPassword] = useState('');
  const [upgradeConfirmPassword, setUpgradeConfirmPassword] = useState('');
  const [showUpgradePassword, setShowUpgradePassword] = useState(false);

  const normalizedRegUsername = useMemo(() => toUsernameDocId(regUsername), [regUsername]);
  const visibleError = localError ?? authError;

  const switchMode = (nextMode: LoginViewMode): void => {
    setMode(nextMode);
    setLocalError(null);
    setInfoMessage(null);
    clearAuthError();
  };

  const handleReturnToMode = async (targetMode: 'login' | 'register'): Promise<void> => {
    setSubmitting(true);
    setLocalError(null);
    setInfoMessage(null);
    try {
      await signOut();
      if (onReturnToMode) {
        onReturnToMode(targetMode);
      } else {
        setMode(targetMode);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleLoginSubmit = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault();
    setLocalError(null);
    setInfoMessage(null);
    clearAuthError();

    const cleanIdentifier = identifier.trim();
    if (!cleanIdentifier) {
      setLocalError('Kullanıcı adı veya e-posta girin.');
      return;
    }
    if (!password) {
      setLocalError('Şifrenizi girin.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await signIn(cleanIdentifier, password);
      if (res.status === 'approved') {
        onAuthenticated?.();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async (): Promise<void> => {
    setLocalError(null);
    setInfoMessage(null);
    clearAuthError();
    setSubmitting(true);
    try {
      const res = await signInWithGoogle();
      if (res.status === 'approved') {
        onAuthenticated?.();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault();
    setLocalError(null);
    setInfoMessage(null);
    clearAuthError();

    const cleanName = regName.trim().replace(/\s+/g, ' ');
    const cleanEmail = regEmail.trim().toLowerCase();
    const cleanUsername = toUsernameDocId(regUsername);

    if (cleanName.length < 2 || cleanName.length > 120) {
      setLocalError('Ad Soyad 2–120 karakter olmalıdır.');
      return;
    }
    if (!isValidUsernameDocId(cleanUsername)) {
      setLocalError('Geçerli bir kullanıcı adı girin.');
      return;
    }
    if (!EMAIL_RE.test(cleanEmail) || cleanEmail.length > 254) {
      setLocalError('Geçerli bir e-posta adresi girin.');
      return;
    }

    const secCheck = evaluatePasswordSecurity(regPassword, {
      username: cleanUsername,
      name: cleanName,
      email: cleanEmail,
    });
    if (!secCheck.isValid) {
      setLocalError(secCheck.reason);
      return;
    }
    if (regPassword !== regPasswordConfirm) {
      setLocalError('Girilen şifreler eşleşmiyor.');
      return;
    }

    setSubmitting(true);
    try {
      await register({
        name: cleanName,
        username: cleanUsername,
        email: cleanEmail,
        password: regPassword,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetSubmit = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault();
    setLocalError(null);
    setInfoMessage(null);
    clearAuthError();

    const cleanIdentifier = identifier.trim();
    if (!cleanIdentifier) {
      setLocalError('Kullanıcı adı veya e-posta girin.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await requestPasswordReset(cleanIdentifier);
      if (res.ok) {
        setInfoMessage('Şifre sıfırlama bağlantısı e-posta adresinize gönderildi.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpgradeSubmit = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault();
    setLocalError(null);
    setInfoMessage(null);
    clearAuthError();

    const secCheck = evaluatePasswordSecurity(upgradeNewPassword, {
      username: user?.username,
      name: user?.name,
      email: user?.email,
    });
    if (!secCheck.isValid) {
      setLocalError(secCheck.reason);
      return;
    }
    if (upgradeNewPassword !== upgradeConfirmPassword) {
      setLocalError('Girilen şifreler eşleşmiyor.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await upgradePassword(upgradeNewPassword);
      if (res.ok) {
        setUpgradeNewPassword('');
        setUpgradeConfirmPassword('');
        onAuthenticated?.();
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (status === 'loading' && !submitting) {
    return (
      <section className="rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] p-4">
        <div role="status" className="flex items-center gap-2.5 text-[13px] text-[#CBD5E1]">
          <span
            aria-hidden="true"
            className="inline-block h-[7px] w-[7px] shrink-0 rounded-full bg-[#8B5CF6]"
          />
          <span>Oturum kontrol ediliyor</span>
        </div>
      </section>
    );
  }

  if (status === 'pending_approval') {
    return (
      <section className="rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] p-4">
        <div className="flex items-center gap-2 pb-2.5">
          <span
            aria-hidden="true"
            className="inline-block h-[7px] w-[7px] shrink-0 rounded-full bg-[#8B5CF6]"
          />
          <h1 className="m-0 whitespace-nowrap text-[15px] font-semibold text-[#F8FAFC]">
            Onay Bekleniyor
          </h1>
        </div>
        <p className="m-0 border-t border-[rgba(255,255,255,0.06)] pt-3 text-[13px] leading-relaxed text-[#CBD5E1]">
          {authError ||
            'Hesabınız yönetici onayı bekliyor. Onaylandıktan sonra giriş yapabilirsiniz.'}
        </p>

        {user && (user.name || user.username || user.email) ? (
          <div className="mt-3 border-t border-[rgba(255,255,255,0.06)]">
            {user.name ? (
              <div className="flex items-center justify-between gap-4 border-b border-[rgba(255,255,255,0.06)] py-2 text-[12px]">
                <span className="text-[#94A3B8]">Ad Soyad</span>
                <span className="truncate font-medium text-[#F8FAFC]">{user.name}</span>
              </div>
            ) : null}
            {user.username ? (
              <div className="flex items-center justify-between gap-4 border-b border-[rgba(255,255,255,0.06)] py-2 text-[12px]">
                <span className="text-[#94A3B8]">Kullanıcı Adı</span>
                <span className="truncate font-medium text-[#F8FAFC]">{user.username}</span>
              </div>
            ) : null}
            {user.email ? (
              <div className="flex items-center justify-between gap-4 py-2 text-[12px]">
                <span className="text-[#94A3B8]">E-posta</span>
                <span className="truncate font-medium text-[#CBD5E1]">{user.email}</span>
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="mt-4">
          <button
            type="button"
            disabled={submitting}
            onClick={() => {
              void handleReturnToMode('login');
            }}
            className={SECONDARY_BUTTON_CLASS}
          >
            Giriş Ekranına Dön
          </button>
        </div>
      </section>
    );
  }

  if (status === 'rejected') {
    return (
      <section className="rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] p-4">
        <div className="flex items-center gap-2 pb-2.5">
          <span
            aria-hidden="true"
            className="inline-block h-[7px] w-[7px] shrink-0 rounded-full bg-[#F87171]"
          />
          <h1 className="m-0 whitespace-nowrap text-[15px] font-semibold text-[#F8FAFC]">
            Başvuru Reddedildi
          </h1>
        </div>
        <p className="m-0 border-t border-[rgba(255,255,255,0.06)] pt-3 text-[13px] leading-relaxed text-[#CBD5E1]">
          {authError ||
            'Önceki üyelik başvurunuz onaylanmadı. Dilerseniz tekrar başvuru gönderebilirsiniz.'}
        </p>
        <div className="mt-4 flex flex-col gap-2">
          <button
            type="button"
            disabled={submitting}
            onClick={() => {
              void handleReturnToMode('register');
            }}
            className={PRIMARY_BUTTON_CLASS}
          >
            Tekrar Başvur
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => {
              void handleReturnToMode('login');
            }}
            className={SECONDARY_BUTTON_CLASS}
          >
            Giriş Ekranına Dön
          </button>
        </div>
      </section>
    );
  }

  if (status === 'needs_password_upgrade') {
    const newId = `${idPrefix}-upgrade-new`;
    const confirmId = `${idPrefix}-upgrade-confirm`;

    return (
      <section className="rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] p-4">
        <div className="flex items-center gap-2 pb-2.5">
          <span
            aria-hidden="true"
            className="inline-block h-[7px] w-[7px] shrink-0 rounded-full bg-[#8B5CF6]"
          />
          <h1 className="m-0 whitespace-nowrap text-[15px] font-semibold text-[#F8FAFC]">
            Şifre Yenileme
          </h1>
        </div>
        <p className="m-0 border-t border-[rgba(255,255,255,0.06)] pt-3 text-[13px] leading-relaxed text-[#CBD5E1]">
          Devam etmek için geçici şifrenizi yenilemeniz gerekiyor.
        </p>

        <form onSubmit={handleUpgradeSubmit} noValidate className="mt-4 space-y-3">
          <div className="space-y-1.5">
            <label htmlFor={newId} className={LABEL_CLASS}>
              Yeni Şifre
            </label>
            <div className="relative">
              <input
                id={newId}
                type={showUpgradePassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={upgradeNewPassword}
                onChange={(e) => {
                  setUpgradeNewPassword(e.target.value);
                  setLocalError(null);
                }}
                placeholder="En az 8 karakter"
                className={`${INPUT_CLASS} pr-10`}
              />
              <button
                type="button"
                aria-label={showUpgradePassword ? 'Şifreyi gizle' : 'Şifreyi göster'}
                aria-pressed={showUpgradePassword}
                onClick={() => setShowUpgradePassword((prev) => !prev)}
                className="absolute top-1/2 right-1 inline-flex h-[34px] w-[34px] -translate-y-1/2 items-center justify-center rounded-md border-0 bg-transparent text-[#94A3B8] hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-[#8B5CF6]"
              >
                <EyeIcon visible={showUpgradePassword} />
              </button>
            </div>
            <PasswordStrengthMeter
              password={upgradeNewPassword}
              username={user?.username}
              name={user?.name}
              email={user?.email}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor={confirmId} className={LABEL_CLASS}>
              Yeni Şifre Tekrar
            </label>
            <input
              id={confirmId}
              type={showUpgradePassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={upgradeConfirmPassword}
              onChange={(e) => {
                setUpgradeConfirmPassword(e.target.value);
                setLocalError(null);
              }}
              placeholder="Yeni şifrenizi tekrar girin"
              className={INPUT_CLASS}
            />
          </div>

          {visibleError ? <StatusMessage tone="error" message={visibleError} /> : null}

          <div className="space-y-2 pt-1">
            <button type="submit" disabled={submitting} className={PRIMARY_BUTTON_CLASS}>
              {submitting ? 'Güncelleniyor' : 'Şifreyi Güncelle'}
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                void handleReturnToMode('login');
              }}
              className={SECONDARY_BUTTON_CLASS}
            >
              Çıkış Yap
            </button>
          </div>
        </form>
      </section>
    );
  }

  if (status === 'authenticated' && user) {
    return (
      <section className="rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] p-4">
        <div className="flex items-center gap-2 pb-2.5">
          <span
            aria-hidden="true"
            className="inline-block h-[7px] w-[7px] shrink-0 rounded-full bg-[#8B5CF6]"
          />
          <h1 className="m-0 whitespace-nowrap text-[15px] font-semibold text-[#F8FAFC]">
            Oturum Açık
          </h1>
        </div>
        <div className="border-t border-[rgba(255,255,255,0.06)] py-2.5">
          <div className="flex items-center justify-between gap-4 text-[13px]">
            <span className="text-[#94A3B8]">Kullanıcı</span>
            <span className="truncate font-medium text-[#F8FAFC]">{user.name}</span>
          </div>
        </div>
        <div className="mt-3 flex flex-col gap-2">
          <Link href="/" className={PRIMARY_BUTTON_CLASS}>
            Üreticiye Dön
          </Link>
          <Link href="/profile" className={SECONDARY_BUTTON_CLASS}>
            Profili Aç
          </Link>
          <button
            type="button"
            disabled={submitting}
            onClick={() => {
              void handleReturnToMode('login');
            }}
            className="h-[36px] w-full rounded-lg border-0 bg-transparent text-[13px] font-medium text-[#94A3B8] hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-[#8B5CF6]"
          >
            Çıkış Yap
          </button>
        </div>
      </section>
    );
  }

  const loginIdInput = `${idPrefix}-login-id`;
  const loginPwInput = `${idPrefix}-login-pw`;
  const resetIdInput = `${idPrefix}-reset-id`;
  const regNameInput = `${idPrefix}-reg-name`;
  const regUserInput = `${idPrefix}-reg-user`;
  const regEmailInput = `${idPrefix}-reg-email`;
  const regPwInput = `${idPrefix}-reg-pw`;
  const regPwConfirmInput = `${idPrefix}-reg-pw-confirm`;

  return (
    <section className="rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] p-4">
      {mode === 'reset' ? (
        <>
          <div className="flex items-center gap-2 pb-2.5">
            <span
              aria-hidden="true"
              className="inline-block h-[7px] w-[7px] shrink-0 rounded-full bg-[#8B5CF6]"
            />
            <h1 className="m-0 whitespace-nowrap text-[15px] font-semibold text-[#F8FAFC]">
              Şifre Sıfırlama
            </h1>
          </div>
          <p className="m-0 border-t border-[rgba(255,255,255,0.06)] pt-3 text-[13px] leading-relaxed text-[#CBD5E1]">
            Kayıtlı kullanıcı adınızı veya e-posta adresinizi girin.
          </p>
          <form onSubmit={handleResetSubmit} noValidate className="mt-4 space-y-3">
            <div className="space-y-1.5">
              <label htmlFor={resetIdInput} className={LABEL_CLASS}>
                Kullanıcı Adı veya E-posta
              </label>
              <input
                id={resetIdInput}
                type="text"
                autoComplete="username"
                value={identifier}
                onChange={(e) => {
                  setIdentifier(e.target.value);
                  setLocalError(null);
                  setInfoMessage(null);
                }}
                placeholder="ornek veya ornek@mail.com"
                className={INPUT_CLASS}
              />
            </div>

            {visibleError ? <StatusMessage tone="error" message={visibleError} /> : null}
            {infoMessage ? <StatusMessage tone="info" message={infoMessage} /> : null}

            <div className="space-y-2 pt-1">
              <button type="submit" disabled={submitting} className={PRIMARY_BUTTON_CLASS}>
                {submitting ? 'Gönderiliyor' : 'Bağlantı Gönder'}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => switchMode('login')}
                className={SECONDARY_BUTTON_CLASS}
              >
                Giriş Ekranına Dön
              </button>
            </div>
          </form>
        </>
      ) : (
        <>
          <h1 className="sr-only">{mode === 'login' ? 'Hesap Girişi' : 'Üyelik Başvurusu'}</h1>
          <div
            role="tablist"
            aria-label="Hesap işlemleri"
            className="grid grid-cols-2 border-b border-[rgba(255,255,255,0.06)]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => switchMode('login')}
              className={`relative h-[40px] border-0 bg-transparent text-[13px] font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#8B5CF6] ${
                mode === 'login' ? 'text-[#F8FAFC]' : 'text-[#94A3B8] hover:text-[#CBD5E1]'
              }`}
            >
              Giriş Yap
              {mode === 'login' ? (
                <span
                  aria-hidden="true"
                  className="absolute right-4 bottom-0 left-4 h-[2px] rounded-full bg-[#8B5CF6]"
                />
              ) : null}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => switchMode('register')}
              className={`relative h-[40px] border-0 bg-transparent text-[13px] font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#8B5CF6] ${
                mode === 'register' ? 'text-[#F8FAFC]' : 'text-[#94A3B8] hover:text-[#CBD5E1]'
              }`}
            >
              Kayıt Ol
              {mode === 'register' ? (
                <span
                  aria-hidden="true"
                  className="absolute right-4 bottom-0 left-4 h-[2px] rounded-full bg-[#8B5CF6]"
                />
              ) : null}
            </button>
          </div>

          {mode === 'login' ? (
            <form onSubmit={handleLoginSubmit} noValidate className="mt-4 space-y-3">
              <div className="space-y-1.5">
                <label htmlFor={loginIdInput} className={LABEL_CLASS}>
                  Kullanıcı Adı veya E-posta
                </label>
                <input
                  id={loginIdInput}
                  type="text"
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => {
                    setIdentifier(e.target.value);
                    setLocalError(null);
                  }}
                  placeholder="ornek veya ornek@mail.com"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor={loginPwInput} className={LABEL_CLASS}>
                    Şifre
                  </label>
                  <button
                    type="button"
                    onClick={() => switchMode('reset')}
                    className="border-0 bg-transparent p-0 text-[12px] font-medium text-[#CBD5E1] hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-[#8B5CF6]"
                  >
                    Şifremi Unuttum
                  </button>
                </div>
                <div className="relative">
                  <input
                    id={loginPwInput}
                    type={showLoginPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setLocalError(null);
                    }}
                    placeholder="Şifreniz"
                    className={`${INPUT_CLASS} pr-10`}
                  />
                  <button
                    type="button"
                    aria-label={showLoginPassword ? 'Şifreyi gizle' : 'Şifreyi göster'}
                    aria-pressed={showLoginPassword}
                    onClick={() => setShowLoginPassword((prev) => !prev)}
                    className="absolute top-1/2 right-1 inline-flex h-[34px] w-[34px] -translate-y-1/2 items-center justify-center rounded-md border-0 bg-transparent text-[#94A3B8] hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-[#8B5CF6]"
                  >
                    <EyeIcon visible={showLoginPassword} />
                  </button>
                </div>
              </div>

              {visibleError ? <StatusMessage tone="error" message={visibleError} /> : null}
              {infoMessage ? <StatusMessage tone="info" message={infoMessage} /> : null}

              <div className="pt-1">
                <button type="submit" disabled={submitting} className={PRIMARY_BUTTON_CLASS}>
                  {submitting ? 'Giriş Yapılıyor' : 'Giriş Yap'}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleRegisterSubmit} noValidate className="mt-4 space-y-3">
              <div className="space-y-1.5">
                <label htmlFor={regNameInput} className={LABEL_CLASS}>
                  Ad Soyad
                </label>
                <input
                  id={regNameInput}
                  type="text"
                  autoComplete="name"
                  value={regName}
                  onChange={(e) => {
                    setRegName(e.target.value);
                    setLocalError(null);
                  }}
                  placeholder="Adınız ve soyadınız"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor={regUserInput} className={LABEL_CLASS}>
                  Kullanıcı Adı
                </label>
                <input
                  id={regUserInput}
                  type="text"
                  autoComplete="username"
                  value={regUsername}
                  onChange={(e) => {
                    setRegUsername(e.target.value);
                    setLocalError(null);
                  }}
                  placeholder="sporcu.adi"
                  className={INPUT_CLASS}
                />
                {regUsername.trim() && normalizedRegUsername !== regUsername.trim() ? (
                  <p className="m-0 text-[11px] text-[#94A3B8]">
                    Kayıt adı: {normalizedRegUsername || 'geçersiz'}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <label htmlFor={regEmailInput} className={LABEL_CLASS}>
                  E-posta
                </label>
                <input
                  id={regEmailInput}
                  type="email"
                  autoComplete="email"
                  value={regEmail}
                  onChange={(e) => {
                    setRegEmail(e.target.value);
                    setLocalError(null);
                  }}
                  placeholder="ornek@mail.com"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor={regPwInput} className={LABEL_CLASS}>
                  Şifre
                </label>
                <div className="relative">
                  <input
                    id={regPwInput}
                    type={showRegPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={regPassword}
                    onChange={(e) => {
                      setRegPassword(e.target.value);
                      setLocalError(null);
                    }}
                    placeholder="En az 8 karakter"
                    className={`${INPUT_CLASS} pr-10`}
                  />
                  <button
                    type="button"
                    aria-label={showRegPassword ? 'Şifreyi gizle' : 'Şifreyi göster'}
                    aria-pressed={showRegPassword}
                    onClick={() => setShowRegPassword((prev) => !prev)}
                    className="absolute top-1/2 right-1 inline-flex h-[34px] w-[34px] -translate-y-1/2 items-center justify-center rounded-md border-0 bg-transparent text-[#94A3B8] hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-[#8B5CF6]"
                  >
                    <EyeIcon visible={showRegPassword} />
                  </button>
                </div>
                <PasswordStrengthMeter
                  password={regPassword}
                  username={normalizedRegUsername}
                  name={regName}
                  email={regEmail}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor={regPwConfirmInput} className={LABEL_CLASS}>
                  Şifre Tekrar
                </label>
                <input
                  id={regPwConfirmInput}
                  type={showRegPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={regPasswordConfirm}
                  onChange={(e) => {
                    setRegPasswordConfirm(e.target.value);
                    setLocalError(null);
                  }}
                  placeholder="Şifrenizi tekrar girin"
                  className={INPUT_CLASS}
                />
              </div>

              {visibleError ? <StatusMessage tone="error" message={visibleError} /> : null}
              {infoMessage ? <StatusMessage tone="info" message={infoMessage} /> : null}

              <div className="pt-1">
                <button type="submit" disabled={submitting} className={PRIMARY_BUTTON_CLASS}>
                  {submitting ? 'Gönderiliyor' : 'Başvuru Gönder'}
                </button>
              </div>
            </form>
          )}

          <div className="my-3.5 flex items-center gap-3">
            <span className="h-[1px] flex-1 bg-[rgba(255,255,255,0.06)]" />
            <span className="text-[11px] font-medium text-[#94A3B8]">veya</span>
            <span className="h-[1px] flex-1 bg-[rgba(255,255,255,0.06)]" />
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={() => {
              void handleGoogleSignIn();
            }}
            className={SECONDARY_BUTTON_CLASS}
          >
            <GoogleMarkIcon />
            <span>Google ile Giriş Yap</span>
          </button>
        </>
      )}
    </section>
  );
}
