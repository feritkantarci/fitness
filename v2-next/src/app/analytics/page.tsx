'use client';

import React from 'react';
import { AppShell } from '@/components/shell/AppShell';
import { RoomErrorBoundary } from '@/components/shell/RoomErrorBoundary';
import { AnalyticsView } from '@/features/analytics/AnalyticsView';
import { AuthGate } from '@/features/auth/AuthGate';

export default function AnalyticsPage(): React.ReactElement {
  return (
    <AppShell activeTab="analytics">
      <RoomErrorBoundary roomName="Analiz">
        <AuthGate title="Performans Analizi">
          <AnalyticsView />
        </AuthGate>
      </RoomErrorBoundary>
    </AppShell>
  );
}
