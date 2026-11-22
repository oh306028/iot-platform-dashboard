const API_BASE = '/api';

export function getAuthToken(): string | null {
  return localStorage.getItem('iot_token');
}

export function setAuthSession(token: string, user: any) {
  localStorage.setItem('iot_token', token);
  localStorage.setItem('iot_user', JSON.stringify(user));
}

export function clearAuthSession() {
  localStorage.removeItem('iot_token');
  localStorage.removeItem('iot_user');
}

export function getStoredUser(): any | null {
  const userJson = localStorage.getItem('iot_user');
  if (!userJson) return null;
  try {
    return JSON.parse(userJson);
  } catch {
    return null;
  }
}

export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getAuthToken();
  const headers = new Headers(options.headers || {});
  
  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  if (response.status === 401) {
    clearAuthSession();
    if (!window.location.pathname.includes('/login')) {
      window.location.href = '/login';
    }
    throw new Error('Sesja wygasła. Zaloguj się ponownie.');
  }

  if (response.status === 204) {
    return null as T;
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const errorMsg = data?.message || data?.error || `Błąd serwera: ${response.status}`;
    throw new Error(errorMsg);
  }

  return data as T;
}
