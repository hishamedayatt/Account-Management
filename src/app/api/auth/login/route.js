import { NextResponse } from 'next/server';
import { authenticateOdooEmployee } from '@/lib/auth/odooAuth';
import { SESSION_COOKIE, moduleHomePath, signSessionToken } from '@/lib/auth/session';
import { handleOdooRouteError } from '@/lib/odoo/routeHelpers';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    const body = await request.json().catch(() => ({}));
    const username = String(body.username || '').trim();
    const password = String(body.password || '');

    if (!username || !password) {
      return NextResponse.json(
        {
          ok: false,
          error: 'Username and password are required. · اسم المستخدم وكلمة المرور مطلوبان.',
        },
        { status: 400 },
      );
    }

    const user = await authenticateOdooEmployee(username, password);
    const token = await signSessionToken(user);
    const redirectTo = moduleHomePath(user.module);

    const response = NextResponse.json({
      ok: true,
      user,
      redirectTo,
    });

    response.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 12,
    });

    return response;
  } catch (error) {
    return handleOdooRouteError(error);
  }
}
