'use client';

import React from 'react';
import { AppShell } from '@/components/shell/AppShell';
import { RoomErrorBoundary } from '@/components/shell/RoomErrorBoundary';
import { AuthGate } from '@/features/auth/AuthGate';
import { ProfileView } from '@/features/profile/ProfileView';

export default function ProfilePage(): React.ReactElement {
  return (
    <AppShell activeTab="profile">
      <RoomErrorBoundary roomName="Profil">
        <AuthGate title="Profil">
          <ProfileView />
        </AuthGate>
      </RoomErrorBoundary>
    </AppShell>
  );
}
