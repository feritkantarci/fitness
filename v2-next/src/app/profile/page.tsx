'use client';

import React from 'react';
import { AppShell } from '@/components/shell/AppShell';
import { useAuth } from '@/features/auth/AuthContext';
import { AuthGate } from '@/features/auth/AuthGate';

function ProfilePlaceholderContent(): React.ReactElement {
  const { user, isAdmin, signOut } = useAuth();

  return (
    <section className="rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] px-4 py-3.5">
      <div className="flex items-center gap-2 pb-2.5">
        <span
          aria-hidden="true"
          className="inline-block h-[7px] w-[7px] shrink-0 rounded-full bg-[#8B5CF6]"
        />
        <h1 className="m-0 whitespace-nowrap text-[14px] font-semibold text-[#F8FAFC]">
          Profil Özeti
        </h1>
      </div>

      {user ? (
        <div className="border-t border-[rgba(255,255,255,0.06)]">
          <div className="flex items-center justify-between gap-4 border-b border-[rgba(255,255,255,0.06)] py-2.5 text-[13px]">
            <span className="text-[#CBD5E1]">Ad Soyad</span>
            <span className="truncate font-medium text-[#F8FAFC]">{user.name}</span>
          </div>
          {user.username ? (
            <div className="flex items-center justify-between gap-4 border-b border-[rgba(255,255,255,0.06)] py-2.5 text-[13px]">
              <span className="text-[#CBD5E1]">Kullanıcı Adı</span>
              <span className="truncate font-medium text-[#F8FAFC]">{user.username}</span>
            </div>
          ) : null}
          {user.email ? (
            <div className="flex items-center justify-between gap-4 border-b border-[rgba(255,255,255,0.06)] py-2.5 text-[13px]">
              <span className="text-[#CBD5E1]">E-posta</span>
              <span className="truncate font-medium text-[#CBD5E1]">{user.email}</span>
            </div>
          ) : null}
          <div className="flex items-center justify-between gap-4 py-2.5 text-[13px]">
            <span className="text-[#CBD5E1]">Yetki</span>
            <span className="font-medium text-[#F8FAFC]">{isAdmin ? 'Yönetici' : 'Sporcu'}</span>
          </div>
        </div>
      ) : null}

      <div className="mt-3 border-t border-[rgba(255,255,255,0.06)] pt-3">
        <button
          type="button"
          onClick={() => {
            void signOut();
          }}
          className="inline-flex h-[40px] w-full items-center justify-center rounded-lg border border-[rgba(167,139,250,0.18)] bg-[#121024] px-4 text-[13px] font-medium text-[#F8FAFC] transition-colors hover:border-[rgba(167,139,250,0.38)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6]"
        >
          Çıkış Yap
        </button>
      </div>
    </section>
  );
}

export default function ProfilePage(): React.ReactElement {
  return (
    <AppShell activeTab="profile">
      <AuthGate title="Profil">
        <ProfilePlaceholderContent />
      </AuthGate>
    </AppShell>
  );
}
