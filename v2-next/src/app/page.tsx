'use client';

import React from 'react';
import { AppShell } from '@/components/shell/AppShell';
import { RoomErrorBoundary } from '@/components/shell/RoomErrorBoundary';
import { GeneratorView } from '@/features/generator/GeneratorView';

export default function HomePage(): React.ReactElement {
  return (
    <AppShell activeTab="generator">
      <RoomErrorBoundary roomName="Üretici">
        <GeneratorView />
      </RoomErrorBoundary>
    </AppShell>
  );
}
