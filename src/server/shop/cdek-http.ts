import 'server-only';
import { z } from 'zod';
import { cdekConfig } from './config';

export class CdekHttpError extends Error {
  constructor(public readonly status: number) {
    super('CDEK HTTP ' + status);
  }
}

type Config = NonNullable<ReturnType<typeof cdekConfig>>;
type CachedToken = { token: string; expires: number };
let cached: CachedToken | undefined;
let pending: Promise<CachedToken> | undefined;

async function api(config: Config, path: string, init?: RequestInit) {
  return fetch(config.api + path, {
    ...init,
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
  });
}

async function requestToken(config: Config) {
  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: config.clientId,
    client_secret: config.secret,
  });
  const response = await api(config, '/oauth/token', { method: 'POST', body });
  if (!response.ok) throw new CdekHttpError(response.status);
  const data = z
    .object({ access_token: z.string().min(1), expires_in: z.number().positive() })
    .parse(await response.json());
  return {
    token: data.access_token,
    expires: Date.now() + Math.max(0, data.expires_in - 60) * 1000,
  };
}

async function token(config: Config) {
  if (cached && cached.expires > Date.now()) return cached.token;
  pending ??= requestToken(config)
    .then((result) => (cached = result))
    .finally(() => {
      pending = undefined;
    });
  return (await pending).token;
}

export async function cdekJson(path: string, body?: object) {
  const config = cdekConfig();
  if (!config) throw new Error('CDEK is not configured');
  const send = (accessToken: string) =>
    api(config, path, {
      method: body ? 'POST' : 'GET',
      headers: {
        Authorization: 'Bearer ' + accessToken,
        Accept: 'application/json',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  const accessToken = await token(config);
  let response = await send(accessToken);
  if (response.status === 401) {
    if (cached?.token === accessToken) cached = undefined;
    response = await send(await token(config));
  }
  if (!response.ok) throw new CdekHttpError(response.status);
  return response.json() as Promise<unknown>;
}
