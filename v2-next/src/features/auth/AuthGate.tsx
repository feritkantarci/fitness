'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React from 'react';
import { useAuth } from './AuthContext';
import { LoginView } from './LoginView';

export interface AuthGateProps {
  children: React.ReactNode;
  title?: string;
}

export function AuthGate({ children, title = 'Giriş Gerekli' }: AuthGateProps): React.ReactElement {
  const { status } = useAuth();
  const router = useRouter();

  if (status === 'loading') {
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

  if (status === 'signed_out') {
    return (
      <section className="rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] p-4">
        <div className="flex items-center gap-2 pb-2.5">
          <span
            aria-hidden="true"
            className="inline-block h-[7px] w-[7px] shrink-0 rounded-full bg-[#8B5CF6]"
          />
          <h1 className="m-0 whitespace-nowrap text-[14px] font-semibold text-[#F8FAFC]">
            {title}
          </h1>
        </div>
        <p className="m-0 border-t border-[rgba(255,255,255,0.06)] pt-3 text-[13px] leading-relaxed text-[#CBD5E1]">
          Devam etmek için hesabınızla giriş yapın.
        </p>
        <div className="mt-4">
          <Link
            href="/login"
            className="inline-flex h-[40px] w-full items-center justify-center rounded-lg bg-[#6D28D9] px-4 text-[13px] font-semibold text-[#FFFFFF] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6]"
          >
            Giriş Yap
          </Link>
        </div>
      </section>
    );
  }

  if (
    status === 'pending_approval' ||
    status === 'rejected' ||
    status === 'needs_password_upgrade'
  ) {
    return (
      <LoginView
        onReturnToMode={(mode) => {
          router.push(mode === 'register' ? '/login?mode=register' : '/login');
        }}
      />
    );
  }

  return <>{children}</>;
}
