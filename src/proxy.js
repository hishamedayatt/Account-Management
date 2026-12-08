import { NextResponse } from 'next/server';
import { canAccessModule, canManageUsers, homePathForRole } from '@/lib/auth/rbac';
import { getBackendSession, SESSION_COOKIE } from '@/lib/backend';

export async function proxy(request) {
  const { pathname } = request.nextUrl;
  const { user, status } = await getBackendSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (!user) {
    if (pathname === '/login') return NextResponse.next();
    if (status === 503) return NextResponse.json({ error: 'Backend service unavailable' }, { status });
    return NextResponse.redirect(new URL('/login', request.url));
  }

  const { role } = user;
  const home = homePathForRole(role);
  if (
    pathname === '/login' ||
    (pathname === '/' && home !== '/') ||
    (pathname.startsWith('/users') && !canManageUsers(role)) ||
    (pathname.startsWith('/procurement') && !canAccessModule(role, 'procurement')) ||
    (pathname.startsWith('/accounts') && !canAccessModule(role, 'finance'))
  ) {
    return NextResponse.redirect(new URL(home, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/', '/login', '/users/:path*', '/procurement/:path*', '/accounts/:path*'],
};
