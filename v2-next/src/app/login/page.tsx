'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React from 'react';
import { ShadowModeBanner } from '@/components/shell/ShadowModeBanner';
import { useAuth } from '@/features/auth/AuthContext';
import { LoginView } from '@/features/auth/LoginView';

export default function LoginPage(): React.ReactElement {
  const router = useRouter();
  const { isShadowMode } = useAuth();

  return (
    <div className="flex min-h-screen flex-col bg-[#0B0A14] text-[#F8FAFC]">
      <header className="safe-top border-b border-[rgba(255,255,255,0.06)] bg-[#0B0A14]">
        <div className="mx-auto flex h-[54px] w-full max-w-[440px] items-center justify-between gap-3 px-4">
          <Link
            href="/"
            translate="no"
            className="whitespace-nowrap text-[15px] font-bold tracking-[0.06em] text-[#F8FAFC] no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6]"
          >
            ÇELİK KODU
          </Link>
          <Link
            href="/"
            className="inline-flex h-[34px] shrink-0 items-center justify-center rounded-md border border-[rgba(167,139,250,0.18)] bg-[#121024] px-2.5 text-[12px] font-medium whitespace-nowrap text-[#CBD5E1] no-underline transition-colors hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6]"
          >
            Ana Sayfa
          </Link>
        </div>
      </header>

      <ShadowModeBanner visible={isShadowMode} />

      <main className="mx-auto flex w-full max-w-[440px] flex-1 flex-col justify-center px-4 py-6">
        <LoginView
          onAuthenticated={() => {
            router.replace('/');
          }}
        />
      </main>
    </div>
  );
}
