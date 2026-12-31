import {
  AuthUser,
  LoginCredentials,
  LoginResponse,
  ChangePasswordPayload,
  ForgotPasswordPayload,
  ForgotPasswordResponse,
  VerifyOtpPayload,
  ResetPasswordPayload,
  UpdateProfilePayload,
  ActiveSessionsResponse,
} from '../types/auth';
import { buildSafeApiUrl } from '../utils/urlUtils';

const API_BASE_URL = (import.meta.env?.VITE_API_BASE_URL as string)?.replace(/\/leads$/, '') || '';
const AUTH_API_URL = `${API_BASE_URL}/api/auth`;

function getAuthUrl(endpoint: string): string {
  return buildSafeApiUrl(`${AUTH_API_URL}${endpoint}`);
}

export const TOKEN_STORAGE_KEY = 'tk_crm_auth_token';
export const USER_STORAGE_KEY = 'tk_crm_auth_user';
export const SESSION_IST_DATE_KEY = 'tk_crm_session_ist_date';
export const LOGOUT_REASON_KEY = 'tk_crm_logout_reason';

/**
 * Returns current date string formatted as 'YYYY-MM-DD' in Indian Standard Time (Asia/Kolkata).
 */
export function getISTDateString(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
  } catch {
    const now = new Date();
    const utc = now.getTime() + now.getTimezoneOffset() * 60000;
    const ist = new Date(utc + 3600000 * 5.5);
    return ist.toISOString().split('T')[0];
  }
}

export function getStoredISTDate(): string | null {
  return localStorage.getItem(SESSION_IST_DATE_KEY) || sessionStorage.getItem(SESSION_IST_DATE_KEY);
}

export function setStoredISTDate(dateStr: string): void {
  try {
    localStorage.setItem(SESSION_IST_DATE_KEY, dateStr);
    sessionStorage.setItem(SESSION_IST_DATE_KEY, dateStr);
  } catch (e) {
    console.error('[AuthService] Storage write error for IST date:', e);
  }
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY) || sessionStorage.getItem(TOKEN_STORAGE_KEY);
}

export function getStoredUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY) || sessionStorage.getItem(USER_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

export function setStoredAuth(token: string, user: AuthUser, rememberMe: boolean = false): void {
  try {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
    sessionStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    const isCollege =
      user?.userType === 'COLLEGE_USER' ||
      ((user?.accessRole || '').trim().toLowerCase() === 'college authority' && !!user?.collegeId) ||
      token.startsWith('tk_clg_');
    if (isCollege) {
      localStorage.removeItem(SESSION_IST_DATE_KEY);
      sessionStorage.removeItem(SESSION_IST_DATE_KEY);
    } else {
      // Persist current Indian Standard Time date of session for Employee EOD rollover checks
      setStoredISTDate(getISTDateString());
    }
  } catch (e) {
    console.error('[AuthService] Storage write error:', e);
  }
}

export function clearStoredAuth(): void {
  try {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
    localStorage.removeItem(SESSION_IST_DATE_KEY);
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    sessionStorage.removeItem(USER_STORAGE_KEY);
    sessionStorage.removeItem(SESSION_IST_DATE_KEY);
  } catch (e) {
    console.error('[AuthService] Storage clear error:', e);
  }
}

/**
 * Authenticate employee with username/email & password
 */
export async function login(credentials: LoginCredentials): Promise<LoginResponse> {
  const res = await fetch(getAuthUrl('/login'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify(credentials),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.message || `Login failed (HTTP ${res.status})`);
  }

  const data: LoginResponse = await res.json();
  try {
    sessionStorage.removeItem(LOGOUT_REASON_KEY);
  } catch { }
  setStoredAuth(data.token, data.user, credentials.rememberMe);
  return data;
}

/**
 * Fetch and strictly verify authenticated employee profile with backend session
 */
export async function getCurrentUser(token?: string): Promise<AuthUser | null> {
  const authToken = token || getStoredToken();
  if (!authToken) {
    clearStoredAuth();
    return null;
  }

  try {
    const res = await fetch(getAuthUrl('/me'), {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${authToken}`,
        Accept: 'application/json',
      },
      credentials: 'include',
    });

    if (!res.ok) {
      try {
        const errData = await res.json().catch(() => null);
        const code = String(errData?.code || '').toUpperCase();
        if (code === 'SESSION_REVOKED') {
          sessionStorage.setItem(LOGOUT_REASON_KEY, 'session_revoked');
        } else if (code === 'EOD_AUTO_LOGOUT') {
          sessionStorage.setItem(LOGOUT_REASON_KEY, 'eod_auto_logout');
        } else if (code === 'COLLEGE_SESSION_CLOSED') {
          sessionStorage.setItem(LOGOUT_REASON_KEY, 'college_session_closed');
        }
      } catch { }
      // Backend rejected or expired the session token -> clear stored credentials
      clearStoredAuth();
      return null;
    }

    const user: AuthUser = await res.json();
    setStoredAuth(authToken, user, true);
    return user;
  } catch (error) {
    console.warn('[AuthService] Error validating token with backend. Clearing session:', error);
    clearStoredAuth();
    return null;
  }
}

/**
 * Log out and invalidate session
 */
export async function logout(): Promise<void> {
  const token = getStoredToken();
  if (token) {
    try {
      await fetch(getAuthUrl('/logout'), {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
        },
        credentials: 'include',
      });
    } catch (error) {
      console.warn('[AuthService] Logout request warning:', error);
    }
  }
  try {
    sessionStorage.removeItem(LOGOUT_REASON_KEY);
  } catch { }
  clearStoredAuth();
}

/**
 * Change / update password for authenticated user
 */
export async function changePassword(payload: ChangePasswordPayload): Promise<AuthUser> {
  const token = getStoredToken();
  if (!token) throw new Error('Not authenticated');

  const res = await fetch(getAuthUrl('/change-password'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.message || `Password update failed (HTTP ${res.status})`);
  }

  const updatedUser: AuthUser = await res.json();
  setStoredAuth(token, updatedUser, true);
  return updatedUser;
}

/**
 * Request password reset OTP (Strictly restricted to Super Admin accounts)
 */
export async function forgotPassword(payload: ForgotPasswordPayload): Promise<ForgotPasswordResponse> {
  const res = await fetch(getAuthUrl('/forgot-password'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.message || 'Forgot password request failed');
  }

  return await res.json();
}

/**
 * Verify 6-digit OTP code sent to Super Admin corporate email
 */
export async function verifyOtp(payload: VerifyOtpPayload): Promise<{ success: boolean; valid: boolean; message: string }> {
  const res = await fetch(getAuthUrl('/verify-otp'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.message || 'OTP verification failed');
  }

  return await res.json();
}

/**
 * Reset Super Admin password using verified OTP code
 */
export async function resetPassword(payload: ResetPasswordPayload): Promise<{ success: boolean; message: string }> {
  const res = await fetch(getAuthUrl('/reset-password'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.message || 'Password reset failed');
  }

  return await res.json();
}

/**
 * Verify token validity
 */
export async function verifyToken(token: string): Promise<boolean> {
  try {
    const res = await fetch(getAuthUrl('/verify'), {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
      credentials: 'include',
    });
    if (!res.ok) return false;
    const data = await res.json();
    return data.valid === true;
  } catch {
    return false;
  }
}

/**
 * Upload profile photo to server storage and update DB
 */
export async function uploadProfilePhoto(file: File): Promise<AuthUser> {
  const token = getStoredToken();
  if (!token) throw new Error('Not authenticated');

  const formData = new FormData();
  formData.append('photo', file);

  const res = await fetch(getAuthUrl('/profile-photo'), {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    },
    credentials: 'include',
    body: formData,
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.message || `Photo upload failed (HTTP ${res.status})`);
  }

  const updatedUser: AuthUser = await res.json();
  setStoredAuth(token, updatedUser, true);
  return updatedUser;
}

/**
 * Update personal profile details
 */
export async function updateProfile(payload: UpdateProfilePayload): Promise<AuthUser> {
  const token = getStoredToken();
  if (!token) throw new Error('Not authenticated');

  const res = await fetch(getAuthUrl('/profile'), {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.message || `Profile update failed (HTTP ${res.status})`);
  }

  const updatedUser: AuthUser = await res.json();
  setStoredAuth(token, updatedUser, true);
  return updatedUser;
}

/**
 * List all active sessions (max 5 devices) for the authenticated user (Employee or College Authority).
 */
export async function fetchActiveSessions(): Promise<ActiveSessionsResponse> {
  const token = getStoredToken();
  if (!token) throw new Error('Not authenticated');

  const res = await fetch(getAuthUrl('/sessions'), {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    },
    credentials: 'include',
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.message || `Failed to load active sessions (HTTP ${res.status})`);
  }

  return await res.json();
}

/**
 * Remotely log out a specific active session belonging to the authenticated user.
 */
export async function revokeSessionById(
  sessionId: number
): Promise<{ success: boolean; revokedCurrent?: boolean; activeCount?: number; message?: string }> {
  const token = getStoredToken();
  if (!token) throw new Error('Not authenticated');

  const res = await fetch(getAuthUrl(`/sessions/${sessionId}`), {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    },
    credentials: 'include',
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.message || `Failed to sign out device (HTTP ${res.status})`);
  }

  const data = await res.json();
  if (data.revokedCurrent) {
    clearStoredAuth();
  }
  return data;
}

/**
 * Sign out all other devices while keeping the current session active.
 */
export async function revokeOtherSessions(): Promise<{ success: boolean; revokedCount: number; message: string }> {
  const token = getStoredToken();
  if (!token) throw new Error('Not authenticated');

  const res = await fetch(getAuthUrl('/sessions/others'), {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    },
    credentials: 'include',
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.message || `Failed to sign out other devices (HTTP ${res.status})`);
  }

  return await res.json();
}

/**
 * End work shift and sign out from ALL active devices at once.
 */
export async function logoutAllDevices(): Promise<void> {
  const token = getStoredToken();
  if (token) {
    try {
      await fetch(getAuthUrl('/sessions/logout-all'), {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
        },
        credentials: 'include',
      });
    } catch (error) {
      console.warn('[AuthService] Logout all warning:', error);
    }
  }
  try {
    sessionStorage.removeItem(LOGOUT_REASON_KEY);
  } catch { }
  clearStoredAuth();
}
