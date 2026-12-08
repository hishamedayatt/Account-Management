import './globals.css';
import { GlobalReadOnlyGuard } from '@/components/GlobalReadOnlyGuard';

export const metadata = {
  title: { default: 'بوابة وشنه', template: '%s | وشنه' },
  description: 'بوابة وشنه للحسابات والمشتريات',
  applicationName: 'وشنه',
  icons: {
    icon: '/brand/accounts-watermark.png',
    apple: '/brand/icon-192.png',
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <body>
        {children}
        <GlobalReadOnlyGuard />
      </body>
    </html>
  );
}
