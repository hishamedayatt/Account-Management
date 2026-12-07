/**
 * Production-ready server-side Odoo ERP client.
 * Supports Odoo JSON-RPC (/jsonrpc, Odoo 14-18+) and JSON-2 API (/json/2, Odoo 19+).
 * Never import this module from client components.
 */

export class OdooConfigError extends Error {
  constructor(message, missing = []) {
    super(message);
    this.name = 'OdooConfigError';
    this.statusCode = 503;
    this.missing = missing;
  }
}

export class OdooApiError extends Error {
  constructor(message, statusCode = 502, details = null) {
    super(message);
    this.name = 'OdooApiError';
    this.statusCode = statusCode;
    this.details = details;
  }
}

const uidCache = new Map();

function assertServer() {
  if (typeof window !== 'undefined') {
    throw new Error('Odoo client must only be used on the server.');
  }
}

export function getOdooConfig() {
  assertServer();
  const url = (process.env.ODOO_URL || '').trim().replace(/\/+$/, '');
  const db = (process.env.ODOO_DB || '').trim();
  const username = (process.env.ODOO_USERNAME || '').trim();
  const apiKey = (process.env.ODOO_API_KEY || '').trim();
  const mode = (process.env.ODOO_API_MODE || 'jsonrpc').trim().toLowerCase();
  const timeoutMs = Math.max(3000, Number(process.env.ODOO_TIMEOUT_MS) || 15000);

  const missing = [];
  if (!url) missing.push('ODOO_URL');
  if (!db) missing.push('ODOO_DB');
  if (!username) missing.push('ODOO_USERNAME');
  if (!apiKey) missing.push('ODOO_API_KEY');

  if (missing.length > 0) {
    throw new OdooConfigError(
      `Odoo is not configured. Missing environment variables: ${missing.join(', ')}.`,
      missing,
    );
  }

  return { url, db, username, apiKey, mode, timeoutMs };
}

async function fetchWithRetry(url, init, timeoutMs, retries = 2) {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const response = await fetch(url, {
        ...init,
        cache: 'no-store',
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (response.status >= 500 && attempt < retries) {
        await new Promise((r) => setTimeout(r, 300 * (attempt + 1)));
        continue;
      }
      return response;
    } catch (error) {
      lastError = error;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 300 * (attempt + 1)));
      }
    }
  }
  throw new OdooApiError(
    `Failed to reach Odoo server: ${lastError?.message || 'Network error'}`,
    502,
  );
}

async function jsonRpcCall(config, service, method, args) {
  const response = await fetchWithRetry(
    `${config.url}/jsonrpc`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        method: 'call',
        params: { service, method, args },
        id: Date.now(),
      }),
    },
    config.timeoutMs,
  );

  if (!response.ok) {
    throw new OdooApiError(`Odoo HTTP ${response.status}`, response.status);
  }

  const payload = await response.json();
  if (payload.error) {
    const detail = payload.error.data?.message || payload.error.message || 'Odoo RPC error';
    throw new OdooApiError(detail, 502, payload.error.data?.name || null);
  }
  return payload.result;
}

async function authenticate(config, forceRefresh = false) {
  const cacheKey = `${config.url}|${config.db}|${config.username}`;
  if (!forceRefresh && uidCache.has(cacheKey)) {
    return uidCache.get(cacheKey);
  }

  const uid = await jsonRpcCall(config, 'common', 'authenticate', [
    config.db,
    config.username,
    config.apiKey,
    {},
  ]);

  if (!uid) {
    uidCache.delete(cacheKey);
    throw new OdooApiError(
      'Odoo authentication failed. Check ODOO_DB, ODOO_USERNAME, and ODOO_API_KEY.',
      401,
    );
  }

  uidCache.set(cacheKey, uid);
  return uid;
}

async function json2Call(config, model, method, body = {}) {
  const response = await fetchWithRetry(
    `${config.url}/json/2/${model}/${method}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `bearer ${config.apiKey}`,
        'X-Odoo-Database': config.db,
      },
      body: JSON.stringify(body),
    },
    config.timeoutMs,
  );

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new OdooApiError(
      `Odoo JSON-2 HTTP ${response.status}${text ? `: ${text.slice(0, 200)}` : ''}`,
      response.status,
    );
  }

  return response.json();
}

/**
 * Execute any Odoo model method (`search_read`, `create`, `write`, etc.).
 */
export async function odooExecute(model, method, args = [], kwargs = {}) {
  const config = getOdooConfig();

  if (config.mode === 'json2') {
    const payload = method === 'search_read'
      ? {
          domain: args[0] ?? [],
          fields: kwargs.fields ?? [],
          limit: kwargs.limit,
          offset: kwargs.offset,
          order: kwargs.order,
        }
      : { args, ...kwargs };
    return json2Call(config, model, method, payload);
  }

  let uid = await authenticate(config);
  try {
    return await jsonRpcCall(config, 'object', 'execute_kw', [
      config.db,
      uid,
      config.apiKey,
      model,
      method,
      args,
      kwargs,
    ]);
  } catch (error) {
    // Retry once if cached uid/session became invalid
    if (error instanceof OdooApiError && /AccessDenied|SessionExpired/i.test(String(error.details || error.message))) {
      uid = await authenticate(config, true);
      return jsonRpcCall(config, 'object', 'execute_kw', [
        config.db,
        uid,
        config.apiKey,
        model,
        method,
        args,
        kwargs,
      ]);
    }
    throw error;
  }
}

export async function searchRead(model, domain = [], fields = [], options = {}) {
  return odooExecute(model, 'search_read', [domain], {
    fields,
    ...(options.limit ? { limit: options.limit } : {}),
    ...(options.offset ? { offset: options.offset } : {}),
    ...(options.order ? { order: options.order } : {}),
  });
}

export async function createRecord(model, values) {
  return odooExecute(model, 'create', [values]);
}

export async function writeRecord(model, ids, values) {
  const idList = Array.isArray(ids) ? ids : [ids];
  return odooExecute(model, 'write', [idList, values]);
}

/**
 * Check Odoo reachability, server version, and credentials.
 */
export async function getOdooHealth() {
  const config = getOdooConfig();
  const versionInfo = await jsonRpcCall(config, 'common', 'version', []);
  const uid = config.mode === 'json2' ? 'json2-bearer' : await authenticate(config, true);

  return {
    connected: true,
    url: config.url,
    db: config.db,
    username: config.username,
    mode: config.mode,
    uid,
    serverVersion: versionInfo?.server_version || 'unknown',
    serverSerie: versionInfo?.server_serie || null,
  };
}
