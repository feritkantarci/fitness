'use client';

import React from 'react';
import { AppShell } from '@/components/shell/AppShell';
import { RoomErrorBoundary } from '@/components/shell/RoomErrorBoundary';
import { AuthGate } from '@/features/auth/AuthGate';
import { HistoryView } from '@/features/history/HistoryView';

export default function HistoryPage(): React.ReactElement {
  return (
    <AppShell activeTab="history">
      <RoomErrorBoundary roomName="Geçmiş">
        <AuthGate title="Antrenman Geçmişi">
          <HistoryView />
        </AuthGate>
      </RoomErrorBoundary>
    </AppShell>
  );
}
