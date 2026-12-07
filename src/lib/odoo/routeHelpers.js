import { NextResponse } from 'next/server';
import { OdooApiError, OdooConfigError } from './client';

export function handleOdooRouteError(error) {
  if (error instanceof OdooConfigError) {
    return NextResponse.json(
      {
        connected: false,
        configured: false,
        error: error.message,
        missing: error.missing,
      },
      { status: 503 },
    );
  }

  if (error instanceof OdooApiError) {
    return NextResponse.json(
      {
        connected: false,
        configured: true,
        error: error.message,
      },
      { status: error.statusCode || 502 },
    );
  }

  return NextResponse.json(
    {
      connected: false,
      error: error?.message || 'Unexpected server error',
    },
    { status: 500 },
  );
}
