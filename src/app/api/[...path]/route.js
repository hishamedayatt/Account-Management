import { backendRequest, SESSION_COOKIE, sessionHeaders } from '@/lib/backend';

export const dynamic = 'force-dynamic';

async function forward(request, { params }) {
  const { path } = await params;
  if (!path.every(segment => /^[a-zA-Z0-9_-]+$/.test(segment))) {
    return Response.json({ error: 'Invalid API path' }, { status: 400 });
  }

  const headers = sessionHeaders(request.cookies.get(SESSION_COOKIE)?.value);
  for (const name of ['content-type', 'content-length']) {
    const value = request.headers.get(name);
    if (value !== null && request.body) headers.set(name, value);
  }
  const ifNoneMatch = request.headers.get('if-none-match');
  if (request.method === 'GET' && ifNoneMatch) headers.set('if-none-match', ifNoneMatch);

  try {
    const upstream = await backendRequest(`/api/${path.join('/')}${request.nextUrl.search}`, {
      method: request.method,
      headers,
      ...(request.body ? { body: request.body, duplex: 'half' } : {}),
    });
    const responseHeaders = new Headers({ 'cache-control': 'no-store' });
    const contentType = upstream.headers.get('content-type');
    if (contentType) responseHeaders.set('content-type', contentType);
    const etag = upstream.headers.get('etag');
    if (etag) responseHeaders.set('etag', etag);
    for (const cookie of upstream.headers.getSetCookie()) responseHeaders.append('set-cookie', cookie);
    return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
  } catch {
    return Response.json({ error: 'Backend service unavailable' }, { status: 503 });
  }
}

export { forward as GET, forward as POST, forward as PUT, forward as PATCH, forward as DELETE };
