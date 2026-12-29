'use client';

import Link from 'next/link';
import React from 'react';
import { AppShell } from '@/components/shell/AppShell';
import { InfoModal } from '@/components/shell/InfoModal';
import { useAuth } from '@/features/auth/AuthContext';

interface StatusRow {
  label: string;
  value: string;
  accent?: boolean;
}

export default function HomePage(): React.ReactElement {
  const { status, user, isAdmin, isShadowMode } = useAuth();

  const sessionLabel =
    status === 'authenticated' && user
      ? isAdmin
        ? 'Açık • Yönetici'
        : 'Açık'
      : status === 'pending_approval'
        ? 'Onay Bekliyor'
        : status === 'needs_password_upgrade'
          ? 'Şifre Yenileme'
          : 'Kapalı';

  const rows: StatusRow[] = [
    { label: 'Görsel Kabuk', value: 'Hazır', accent: true },
    { label: 'Oturum', value: sessionLabel, accent: status === 'authenticated' },
    { label: 'Güvenlik Başlıkları', value: 'Aktif' },
    { label: 'Bulut Yazma', value: isShadowMode ? 'Salt-Okunur' : 'Açık' },
    { label: 'Çevrimdışı Açılış', value: 'Ağ Öncelikli' },
  ];

  return (
    <AppShell activeTab="generator">
      <section className="rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] px-4 py-3.5">
        <div className="flex items-center justify-between gap-2 pb-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <span
              aria-hidden="true"
              className="inline-block h-[7px] w-[7px] shrink-0 rounded-full bg-[#8B5CF6]"
            />
            <h1 className="m-0 whitespace-nowrap text-[14px] font-semibold text-[#F8FAFC]">
              Hazırlık Durumu
            </h1>
          </div>
          <InfoModal title="Hazırlık Özeti" label="Hazırlık bilgisi">
            <p className="m-0 text-[13px] leading-relaxed text-[#CBD5E1]">
              Yeni sürümün temel kabuğu doğrulama modunda çalışır. Mevcut kullanıcı kayıtları bu
              aşamada değiştirilmez.
            </p>
          </InfoModal>
        </div>

        <div className="border-t border-[rgba(255,255,255,0.06)]">
          {rows.map((row, index) => (
            <div
              key={row.label}
              className={`flex items-center justify-between gap-4 py-2.5 text-[13px] ${
                index < rows.length - 1 ? 'border-b border-[rgba(255,255,255,0.06)]' : ''
              }`}
            >
              <span className="text-[#CBD5E1]">{row.label}</span>
              <span className={`font-medium ${row.accent ? 'text-[#F8FAFC]' : 'text-[#CBD5E1]'}`}>
                {row.value}
              </span>
            </div>
          ))}
        </div>

        {status === 'signed_out' ? (
          <div className="mt-3 border-t border-[rgba(255,255,255,0.06)] pt-3">
            <Link
              href="/login"
              className="inline-flex h-[40px] w-full items-center justify-center rounded-lg bg-[#6D28D9] px-4 text-[13px] font-semibold text-[#FFFFFF] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B5CF6]"
            >
              Hesap ile Giriş Yap
            </Link>
          </div>
        ) : null}
      </section>
    </AppShell>
  );
}
