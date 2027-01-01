import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Çelik Kodu | Akıllı Antrenman Mimarı',
    short_name: 'Çelik Kodu',
    description: 'Kişisel Dambıl Süperset Salon Kılavuzu ve Antrenman Takip Uygulaması',
    start_url: '/',
    display: 'standalone',
    background_color: '#0B0A14',
    theme_color: '#0B0A14',
    orientation: 'portrait',
    lang: 'tr',
    icons: [
      {
        src: '/apple-touch-icon.png',
        sizes: '180x180',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'any',
      },
    ],
  };
}
