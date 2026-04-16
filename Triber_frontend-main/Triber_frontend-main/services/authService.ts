/**
 * Web Auth Service — Secure token handling.
 * Access token stored in memory (not localStorage).
 * Refresh token stored in HttpOnly cookie (set by backend).
 */

const API_URL = import.meta.env.VITE_API_URL || '';

export const AUTH_KEYS = {
  USER: 'socialai_user',
} as const;

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  bio?: string;
  profession?: string;
  age?: number;
  dob?: string;
  gender?: string;
  education?: string;
  interests?: Record<string, number>;
  photos?: string[];
  connectionsCount?: number;
  emailVerified?: boolean;
  isProfilePublic?: boolean;
  locationSharingEnabled?: boolean;
  showOnlineStatus?: boolean;
  showInSearchResults?: boolean;
  allowConnectionRequestNotifications?: boolean;
  allowEventUpdateNotifications?: boolean;
  allowMessageNotifications?: boolean;
  allowAiSuggestionNotifications?: boolean;
  allowEmailNotifications?: boolean;
}

const SESSION_TOKEN_KEY = 'socialai_at';

class WebAuthService {
  private accessToken: string | null = null;

  constructor() {
    // Restore access token from sessionStorage on page reload.
    // sessionStorage is cleared when the tab is closed (unlike localStorage)
    // so it won't persist across separate browser sessions.
    const stored = sessionStorage.getItem(SESSION_TOKEN_KEY);
    if (stored) this.accessToken = stored;
  }

  // ── Token accessors ──────────────────────────────────────────────

  getToken(): string | null {
    return this.accessToken;
  }

  getUser(): AuthUser | null {
    try {
      const raw = localStorage.getItem(AUTH_KEYS.USER);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  isAuthenticated(): boolean {
    return !!this.accessToken;
  }

  // ── Auth API calls ──────────────────────────────────────────────

  async login(email: string, password: string): Promise<AuthUser> {
    const res = await fetch(`${API_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ email, password }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error((err as any).message || 'Login failed. Check your credentials.');
    }

    const data = await res.json();
    this._storeSession(data);
    return data.user as AuthUser;
  }

  async register(name: string, email: string, password: string): Promise<AuthUser> {
    const res = await fetch(`${API_URL}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ name, email, password }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error((err as any).message || 'Registration failed. Please try again.');
    }

    const data = await res.json();
    this._storeSession(data);
    return data.user as AuthUser;
  }

  async loginWithGoogle(token: string): Promise<AuthUser> {
    const res = await fetch(`${API_URL}/api/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ token }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error((err as any).message || 'Google sign-in failed. Please try again.');
    }

    const data = await res.json();
    this._storeSession(data);
    return data.user as AuthUser;
  }

  /**
   * Silently refresh the access token using the HttpOnly refresh cookie.
   * Returns the new access token on success, null on failure.
   */
  async refreshToken(): Promise<string | null> {
    try {
      const res = await fetch(`${API_URL}/api/auth/refresh-token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
      });

      if (!res.ok) {
        this.clearSession();
        window.dispatchEvent(new Event('auth:logout'));
        return null;
      }

      const data = await res.json();
      this.accessToken = data.accessToken;
      sessionStorage.setItem(SESSION_TOKEN_KEY, data.accessToken);
      return data.accessToken as string;
    } catch {
      this.clearSession();
      window.dispatchEvent(new Event('auth:logout'));
      return null;
    }
  }

  logout(): void {
    fetch(`${API_URL}/api/auth/logout`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(this.accessToken ? { Authorization: `Bearer ${this.accessToken}` } : {}),
      },
    }).catch(() => {});
    this.clearSession();
    window.dispatchEvent(new Event('auth:logout'));
  }

  updateStoredUser(partial: Partial<AuthUser>): void {
    const current = this.getUser();
    if (current) {
      localStorage.setItem(AUTH_KEYS.USER, JSON.stringify({ ...current, ...partial }));
    }
  }

  // ── Private helpers ──────────────────────────────────────────────

  private _storeSession(data: { user: AuthUser; accessToken: string }) {
    this.accessToken = data.accessToken;
    sessionStorage.setItem(SESSION_TOKEN_KEY, data.accessToken);
    const { ...safeUser } = data.user as any;
    delete safeUser.password;
    localStorage.setItem(AUTH_KEYS.USER, JSON.stringify(safeUser));
    window.dispatchEvent(new Event('auth:login'));
  }

  clearSession(): void {
    this.accessToken = null;
    sessionStorage.removeItem(SESSION_TOKEN_KEY);
    localStorage.removeItem(AUTH_KEYS.USER);
  }
}

export const webAuthService = new WebAuthService();
