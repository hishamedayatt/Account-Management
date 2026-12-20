import { dashboardWriteAccess } from '@/lib/auth/modulePermissions';
import { DashboardAccess } from '@/lib/auth/DashboardAccess';
import AccountsScreen from '@/features/accounts/AccountsScreen';
import '@fontsource/almarai/400.css';
import '@fontsource/almarai/700.css';
import '@fontsource/almarai/800.css';
import '@fontsource/ibm-plex-sans-arabic/400.css';
import '@fontsource/ibm-plex-sans-arabic/500.css';
import '@fontsource/ibm-plex-sans-arabic/600.css';
import '@fontsource/ibm-plex-sans-arabic/700.css';
import '@fontsource-variable/readex-pro';
import './accounts.css';
import './dashboard.css';

export const metadata = { title: 'لوحة النقد والالتزامات' };

export default async function AccountsPage() {
  const access = await dashboardWriteAccess('finance');
  return <DashboardAccess canWrite={access.allowed}><AccountsScreen /></DashboardAccess>;
}
