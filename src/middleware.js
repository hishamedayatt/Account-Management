import { NextResponse } from 'next/server';
import { SESSION_COOKIE, moduleHomePath, verifySessionToken } from '@/lib/auth/session';

const PUBLIC_PATHS = ['/login', '/api/auth/login', '/api/auth/logout', '/api/auth/me', '/api/odoo/health'];

function isStaticAsset(pathname) {
  return (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/brand') ||
    pathname === '/favicon.ico' ||
    pathname === '/manifest.webmanifest'
  );
}

export async function middleware(request) {
  const { pathname } = request.nextUrl;

  if (isStaticAsset(pathname)) {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = await verifySessionToken(token);
  const isPublic = PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  if (!session) {
    if (isPublic) return NextResponse.next();
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    return NextResponse.redirect(new URL('/login', request.url));
  }

  const allowedHome = moduleHomePath(session.module);

  // Authenticated users visiting /login or / go straight to their department module
  if (pathname === '/login' || pathname === '/') {
    return NextResponse.redirect(new URL(allowedHome, request.url));
  }

  // Enforce module isolation
  if (pathname.startsWith('/procurement') && session.module !== 'procurement') {
    return NextResponse.redirect(new URL(allowedHome, request.url));
  }
  if (pathname.startsWith('/accounts') && session.module !== 'finance') {
    return NextResponse.redirect(new URL(allowedHome, request.url));
  }
  if (pathname.startsWith('/api/odoo/procurement') && session.module !== 'procurement') {
    return NextResponse.json({ error: 'Forbidden for your department' }, { status: 403 });
  }
  if (pathname.startsWith('/api/odoo/accounts') && session.module !== 'finance') {
    return NextResponse.json({ error: 'Forbidden for your department' }, { status: 403 });
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
