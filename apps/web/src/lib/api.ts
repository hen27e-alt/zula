const API_PREFIX = '/api/v1';

function readCookie(name: string): string | undefined {
  if (typeof document === 'undefined') return undefined;
  const item = document.cookie.split(';').map(value => value.trim()).find(value => value.startsWith(`${name}=`));
  if (!item) return undefined;
  try {
    return decodeURIComponent(item.slice(name.length + 1));
  } catch {
    return undefined;
  }
}

export async function apiFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const method = (init.method ?? 'GET').toUpperCase();
  const headers = new Headers(init.headers);
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const csrf = readCookie('zoula_csrf');
    if (csrf) headers.set('x-csrf-token', csrf);
  }

  return fetch(input, {
    ...init,
    headers,
    credentials: 'same-origin',
  });
}

export const apiUrl = (path: string): string =>
  path.startsWith('/') ? path : `${API_PREFIX}/${path}`;
