import { cookies } from 'next/headers';
import { canWriteModule } from './rbac';
import { getBackendSession, SESSION_COOKIE } from '@/lib/backend';

export async function dashboardWriteAccess(moduleName) {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const { user } = await getBackendSession(token);
  return { allowed: Boolean(user && canWriteModule(user.role, moduleName)) };
}
