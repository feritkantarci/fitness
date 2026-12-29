'use client';

import Link from 'next/link';
import React, { useEffect } from 'react';
import { useAuth } from '@/features/auth/AuthContext';
import { InfoModal } from './InfoModal';
import { RoomErrorBoundary } from './RoomErrorBoundary';
import { ShadowModeBanner } from './ShadowModeBanner';

export type ShellTab = 'generator' | 'workout' | 'library' | 'history' | 'analytics' | 'profile';

export interface AppShellProps {
  activeTab: ShellTab;
  isShadowMode?: boolean;
  children: React.ReactNode;
}

interface TabDef {
  id: ShellTab;
  label: string;
  href: string;
  headerSubtitle: string;
}

const TABS: readonly TabDef[] = [
  { id: 'generator', label: 'Üretici', href: '/', headerSubtitle: 'ÜRETİCİ • v2' },
  { id: 'workout', label: 'Stüdyo', href: '/workout', headerSubtitle: 'STÜDYO • v2' },
  { id: 'library', label: 'Kütüphane', href: '/library', headerSubtitle: 'KÜTÜPHANE • v2' },
  { id: 'history', label: 'Geçmiş', href: '/history', headerSubtitle: 'GEÇMİŞ • v2' },
  { id: 'analytics', label: 'Analiz', href: '/analytics', headerSubtitle: 'ANALİZ • v2' },
  { id: 'profile', label: 'Profil', href: '/profile', headerSubtitle: 'PROFİL • v2' },
];

function TabIcon({ tab }: { tab: ShellTab }): React.ReactElement {
  const commonProps = {
    width: 18,
    height: 18,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.65,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
  };

  switch (tab) {
    case 'generator':
      return (
        <svg {...commonProps}>
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <path d="M17.5 14v7M14 17.5h7" />
        </svg>
      );
    case 'workout':
      return (
        <svg {...commonProps}>
          <path d="M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10" />
        </svg>
      );
    case 'library':
      return (
        <svg {...commonProps}>
          <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21V5.5Z" />
          <line x1="8" y1="8" x2="16" y2="8" />
          <line x1="8" y1="12" x2="14" y2="12" />
        </svg>
      );
    case 'history':
      return (
        <svg {...commonProps}>
          <circle cx="12" cy="12" r="9" />
          <polyline points="12 7 12 12 15.5 14" />
        </svg>
      );
    case 'analytics':
      return (
        <svg {...commonProps}>
          <line x1="5" y1="20" x2="5" y2="13" />
          <line x1="12" y1="20" x2="12" y2="6" />
          <line x1="19" y1="20" x2="19" y2="10" />
        </svg>
      );
    case 'profile':
      return (
        <svg {...commonProps}>
          <circle cx="12" cy="8" r="4" />
          <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
        </svg>
      );
  }
}

export function AppShell({
  activeTab,
  isShadowMode,
  children,
}: AppShellProps): React.ReactElement {
  const { isShadowMode: authShadowMode, status, user, isAdmin } = useAuth();
  const effectiveShadowMode = isShadowMode ?? authShadowMode;
  const activeDef = TABS.find((t) => t.id === activeTab) ?? TABS[0]!;

  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }

    const isLocalHost =
      window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    if (window.location.protocol !== 'https:' && !isLocalHost) {
      return;
    }

    navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(() => {
      // Registration may be unavailable in restricted browsing contexts.
    });
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-[#0B0A14] text-[#F8FAFC]">
      <header className="safe-top sticky top-0 z-30 border-b border-[rgba(255,255,255,0.06)] bg-[#0B0A14]">
        <div className="mx-auto flex h-[54px] w-full max-w-[480px] items-center justify-between gap-2 px-4">
          <div className="flex min-w-0 items-baseline gap-2">
            <span
              translate="no"
              className="shrink-0 whitespace-nowrap text-[15px] font-bold tracking-[0.06em] text-[#F8FAFC]"
            >
              ÇELİK KODU
            </span>
            <span className="min-w-0 truncate whitespace-nowrap text-[11px] font-medium text-[#94A3B8]">
              {activeDef.headerSubtitle}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {status === 'authenticated' && user ? (
              <Link
                href="/profile"
                data-header-action="account"
                className="inline-flex h-[34px] max-w-[96px] items-center gap-1.5 rounded-md border border-[rgba(167,139,250,0.18)] bg-[#121024] px-2.5 text-[12px] font-medium text-[#F8FAFC] transition-colors hover:border-[rgba(167,139,250,0.38)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6]"
              >
                {isAdmin ? (
                  <>
                    <span
                      aria-hidden="true"
                      className="inline-block h-[6px] w-[6px] shrink-0 rounded-full bg-[#8B5CF6]"
                    />
                    <span className="sr-only">Yönetici</span>
                  </>
                ) : null}
                <span className="truncate whitespace-nowrap">{user.name}</span>
              </Link>
            ) : (
              <Link
                href="/login"
                data-header-action="login"
                className="inline-flex h-[34px] shrink-0 items-center justify-center rounded-md border border-[rgba(167,139,250,0.18)] bg-[#121024] px-2.5 text-[12px] font-medium whitespace-nowrap text-[#F8FAFC] transition-colors hover:border-[rgba(167,139,250,0.38)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6]"
              >
                Giriş Yap
              </Link>
            )}

            <div className="flex h-[34px] shrink-0 items-center" data-header-action="info">
              <InfoModal title="Çelik Kodu" label="Uygulama bilgisi">
                <div className="flex flex-col">
                  <div className="flex items-center justify-between gap-4 border-b border-[rgba(255,255,255,0.06)] py-2">
                    <span className="text-[#94A3B8]">Sürüm</span>
                    <span className="font-medium text-[#F8FAFC]">v2 Hazırlık</span>
                  </div>
                  <div className="flex items-center justify-between gap-4 border-b border-[rgba(255,255,255,0.06)] py-2">
                    <span className="text-[#94A3B8]">Veri Koruması</span>
                    <span className="font-medium text-[#F8FAFC]">
                      {effectiveShadowMode ? 'Salt-Okunur' : 'Aktif'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4 pt-2">
                    <span className="text-[#94A3B8]">Çevrimdışı</span>
                    <span className="font-medium text-[#F8FAFC]">Ağ Öncelikli</span>
                  </div>
                </div>
              </InfoModal>
            </div>
          </div>
        </div>
      </header>

      <ShadowModeBanner visible={effectiveShadowMode} />

      <main className="mx-auto w-full max-w-[480px] flex-1 px-4 py-4 pb-24">
        <RoomErrorBoundary roomName={activeDef.label}>{children}</RoomErrorBoundary>
      </main>

      <nav
        aria-label="Ana sekmeler"
        className="safe-bottom fixed right-0 bottom-0 left-0 z-30 border-t border-[rgba(255,255,255,0.06)] bg-[#0B0A14]"
      >
        <div className="mx-auto grid w-full max-w-[480px] grid-cols-6">
          {TABS.map((tab) => {
            const isActive = tab.id === activeTab;
            return (
              <Link
                key={tab.id}
                href={tab.href}
                aria-current={isActive ? 'page' : undefined}
                className={`relative flex min-w-0 flex-col items-center justify-center gap-1 px-0.5 py-2.5 text-[10px] font-medium whitespace-nowrap no-underline transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#8B5CF6] ${
                  isActive ? 'text-[#F8FAFC]' : 'text-[#94A3B8] hover:text-[#CBD5E1]'
                }`}
              >
                {isActive ? (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 right-3 left-3 h-[2px] rounded-full bg-[#8B5CF6]"
                  />
                ) : null}
                <TabIcon tab={tab.id} />
                <span className="whitespace-nowrap">{tab.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
