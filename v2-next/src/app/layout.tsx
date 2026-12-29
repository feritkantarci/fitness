import type { Metadata, Viewport } from 'next';
import React from 'react';
import { AuthProvider } from '@/features/auth/AuthContext';
import './globals.css';

export const metadata: Metadata = {
  title: 'Çelik Kodu | Akıllı Antrenman Mimarı',
  description: 'Kişisel Dambıl Süperset Salon Kılavuzu ve Antrenman Takip Uygulaması',
  applicationName: 'Çelik Kodu',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Çelik Kodu',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#0B0A14',
  colorScheme: 'dark',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <html lang="tr" className="dark">
      <body>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
