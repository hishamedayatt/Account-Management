'use client';

import dynamic from 'next/dynamic';
import { BrandLoading } from '@/components/BrandLoading';

const AccountsDashboard = dynamic(() => import('./AccountsDashboard'), {
  ssr: false,
  loading: () => <BrandLoading screen="finance" />,
});

export default function AccountsScreen() {
  return <AccountsDashboard />;
}
