import { currentSession } from '@/lib/auth/currentSession';
import { NextResponse } from 'next/server';
import { canAccessModule, canManageUsers, canWriteModule, homePathForRole, normalizeRole } from '@/lib/auth/rbac';
import { SESSION_COOKIE } from '@/lib/auth/session';

const PUBLIC_PATHS = ['/login', '/api/auth/login', '/api/auth/logout', '/api/auth/me', '/api/health'];

function isStaticAsset(pathname) {
  return (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/brand') ||
    pathname === '/favicon.ico' ||
    pathname === '/manifest.webmanifest'
  );
}

function isWriteMethod(method) {
  return !['GET', 'HEAD', 'OPTIONS'].includes(String(method || 'GET').toUpperCase());
}

export async function proxy(request) {
  const { pathname } = request.nextUrl;

  if (isStaticAsset(pathname)) {
    return NextResponse.next();
  }

  const isPublic = PUBLIC_PATHS.includes(pathname);
  if (isPublic && pathname !== '/login') return NextResponse.next();
  const { user: session, status } = await currentSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) {
    if (isPublic) return NextResponse.next();
    if (status === 503) return NextResponse.json({ error: 'Service unavailable' }, { status });
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    return NextResponse.redirect(new URL('/login', request.url));
  }

  const role = normalizeRole(session.role, session.module);
  const allowedHome = homePathForRole(role);

  // Authenticated users visiting /login go to their role's home
  if (pathname === '/login') {
    return NextResponse.redirect(new URL(allowedHome, request.url));
  }

  // Procurement/Finance users visiting / go directly to their department module
  if (pathname === '/' && allowedHome !== '/') {
    return NextResponse.redirect(new URL(allowedHome, request.url));
  }

  // User Management (/users & /api/users) — Super User only
  if (pathname.startsWith('/users') && !canManageUsers(role)) {
    return NextResponse.redirect(new URL(allowedHome, request.url));
  }
  if (pathname.startsWith('/api/users') && !canManageUsers(role)) {
    return NextResponse.json({ error: 'Super User access required' }, { status: 403 });
  }

  // Procurement module access & write check
  if (pathname.startsWith('/procurement') && !canAccessModule(role, 'procurement')) {
    return NextResponse.redirect(new URL(allowedHome, request.url));
  }
  if (pathname.startsWith('/api/procurement')) {
    if (!canAccessModule(role, 'procurement')) {
      return NextResponse.json({ error: 'Forbidden for your role' }, { status: 403 });
    }
    if (isWriteMethod(request.method) && !canWriteModule(role, 'procurement')) {
      return NextResponse.json({ error: 'Read-only access: changes cannot be saved' }, { status: 403 });
    }
  }

  // Finance/Accounts module access & write check
  if (pathname.startsWith('/accounts') && !canAccessModule(role, 'finance')) {
    return NextResponse.redirect(new URL(allowedHome, request.url));
  }
  if (pathname.startsWith('/api/accounts')) {
    if (!canAccessModule(role, 'finance')) {
      return NextResponse.json({ error: 'Forbidden for your role' }, { status: 403 });
    }
    if (isWriteMethod(request.method) && !canWriteModule(role, 'finance')) {
      return NextResponse.json({ error: 'Read-only access: changes cannot be saved' }, { status: 403 });
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
