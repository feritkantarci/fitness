'use client';

import React from 'react';
import { AppShell } from '@/components/shell/AppShell';
import { RoomErrorBoundary } from '@/components/shell/RoomErrorBoundary';
import { WorkoutView } from '@/features/workout/WorkoutView';

export default function WorkoutPage(): React.ReactElement {
  return (
    <AppShell activeTab="workout">
      <RoomErrorBoundary roomName="Stüdyo">
        <WorkoutView />
      </RoomErrorBoundary>
    </AppShell>
  );
}
