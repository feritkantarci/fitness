'use client';

import React from 'react';
import { AppShell } from '@/components/shell/AppShell';
import { RoomErrorBoundary } from '@/components/shell/RoomErrorBoundary';
import { LibraryView } from '@/features/library/LibraryView';

export default function LibraryPage(): React.ReactElement {
  return (
    <AppShell activeTab="library">
      <RoomErrorBoundary roomName="Kütüphane">
        <LibraryView />
      </RoomErrorBoundary>
    </AppShell>
  );
}
