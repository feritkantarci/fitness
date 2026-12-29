'use client';

import React from 'react';
import { AppShell } from '@/components/shell/AppShell';
import { AuthGate } from '@/features/auth/AuthGate';

export default function AnalyticsPage(): React.ReactElement {
  return (
    <AppShell activeTab="analytics">
      <AuthGate title="Performans Analizi">
        <section className="rounded-xl border border-[rgba(167,139,250,0.18)] bg-[#181530] px-4 py-3.5">
          <div className="flex items-center gap-2 pb-2.5">
            <span
              aria-hidden="true"
              className="inline-block h-[7px] w-[7px] shrink-0 rounded-full bg-[#8B5CF6]"
            />
            <h1 className="m-0 whitespace-nowrap text-[14px] font-semibold text-[#F8FAFC]">
              Performans Analizi
            </h1>
          </div>
          <div className="flex items-center justify-between gap-4 border-t border-[rgba(255,255,255,0.06)] pt-2.5 text-[13px]">
            <span className="text-[#CBD5E1]">Durum</span>
            <span className="font-medium text-[#F8FAFC]">Hazırlanıyor</span>
          </div>
        </section>
      </AuthGate>
    </AppShell>
  );
}
