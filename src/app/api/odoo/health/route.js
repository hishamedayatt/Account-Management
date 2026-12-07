import { NextResponse } from 'next/server';
import { getOdooHealth } from '@/lib/odoo/client';
import { handleOdooRouteError } from '@/lib/odoo/routeHelpers';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const status = await getOdooHealth();
    return NextResponse.json({
      configured: true,
      ...status,
      checkedAt: new Date().toISOString(),
    });
  } catch (error) {
    return handleOdooRouteError(error);
  }
}
