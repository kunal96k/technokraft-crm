import { getStoredToken, getStoredUser, clearStoredAuth, LOGOUT_REASON_KEY } from './authService';
import { buildSafeApiUrl } from '../utils/urlUtils';
import { isCollegePortalUser } from '../utils/securityUtils';

/**
 * Returns request headers populated with session authorization tokens.
 */
export function getAuthHeaders(customHeaders: Record<string, string> = {}): Record<string, string> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...customHeaders,
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
    headers['X-Session-Token'] = token;
  }
  return headers;
}

/**
 * Enhanced fetch wrapper that automatically attaches session credentials and handles 401 Unauthorized.
 */
export async function authFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const safeUrl = buildSafeApiUrl(url);
  const token = getStoredToken();
  const headers = new Headers(init.headers || {});

  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }

  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
    headers.set('X-Session-Token', token);
  }

  const mergedInit: RequestInit = {
    ...init,
    headers,
    credentials: init.credentials || 'include',
  };

  try {
    const res = await fetch(safeUrl, mergedInit);
    if (res.status === 401) {
      const currentPath = window.location.pathname;
      const isPublicAuthPage =
        currentPath.includes('/login') ||
        currentPath.includes('/forgot-password') ||
        currentPath.includes('/reset-password') ||
        currentPath.startsWith('/verify');

      if (!isPublicAuthPage) {
        console.warn('[ApiClient] 401 Unauthorized received. Session expired or missing. Redirecting to login.');
        const storedUser = getStoredUser();
        const isCollege = isCollegePortalUser(storedUser) || Boolean(token && token.startsWith('tk_clg_'));
        let errCode = '';
        try {
          const errBody = await res.clone().json().catch(() => null);
          errCode = String(errBody?.code || '').toUpperCase();
        } catch { }
        if (errCode === 'SESSION_REVOKED') {
          sessionStorage.setItem(LOGOUT_REASON_KEY, 'session_revoked');
        } else if (errCode === 'EOD_AUTO_LOGOUT') {
          sessionStorage.setItem(LOGOUT_REASON_KEY, 'eod_auto_logout');
        } else if (isCollege || errCode === 'COLLEGE_SESSION_CLOSED') {
          sessionStorage.setItem(LOGOUT_REASON_KEY, 'college_session_closed');
        }
        clearStoredAuth();
        window.dispatchEvent(new Event('crm-session-expired'));
      }
    }
    return res;
  } catch (err) {
    throw err;
  }
}
