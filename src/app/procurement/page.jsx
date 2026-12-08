import { dashboardWriteAccess } from '@/lib/auth/modulePermissions';
import { DashboardAccess } from '@/lib/auth/DashboardAccess';
import ProcurementPortal from '@/features/procurement/ProcurementPortal';
import '@fontsource-variable/fraunces/standard.css';
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import '@fontsource/ibm-plex-mono/600.css';
import '@fontsource/ibm-plex-sans-arabic/400.css';
import '@fontsource/ibm-plex-sans-arabic/500.css';
import '@fontsource/ibm-plex-sans-arabic/600.css';
import '@fontsource/ibm-plex-sans-arabic/700.css';
import './procurement.css';

export const metadata = { title: 'Procurement Tracking Portal' };

export default async function ProcurementPage() {
  const access = await dashboardWriteAccess('procurement');
  return <DashboardAccess canWrite={access.allowed}><ProcurementPortal /></DashboardAccess>;
}
