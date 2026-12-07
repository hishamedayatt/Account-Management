export default function manifest() {
  return {
    id: '/',
    name: 'بوابة وشنه · Washnah Portal',
    short_name: 'وشنه',
    start_url: '/',
    scope: '/',
    lang: 'ar',
    dir: 'rtl',
    display: 'standalone',
    theme_color: '#2a337e',
    background_color: '#f4f5f9',
    icons: [
      { src: '/brand/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/brand/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
    ],
  };
}
