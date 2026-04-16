/**
 * Authenticated API client for the web app — Fix #6.
 * - Attaches Bearer token to every request.
 * - On 401: silently tries token refresh, retries request once.
 * - On refresh failure: fires 'auth:logout' event so App.tsx can redirect.
 */
import { webAuthService } from './authService';

const API_URL = import.meta.env.VITE_API_URL || '';
const BASE = `${API_URL}/api`;

class ApiClient {
  private isRefreshing = false;
  private refreshQueue: Array<(token: string | null) => void> = [];

  private async getRefreshedToken(): Promise<string | null> {
    if (this.isRefreshing) {
      // Wait for the in-progress refresh
      return new Promise((resolve) => this.refreshQueue.push(resolve));
    }
    this.isRefreshing = true;
    const newToken = await webAuthService.refreshToken();
    this.isRefreshing = false;
    this.refreshQueue.forEach((cb) => cb(newToken));
    this.refreshQueue = [];
    return newToken;
  }

  private async request<T>(path: string, options: RequestInit = {}): Promise<T> {
    const token = webAuthService.getToken();

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string>),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };

    const response = await fetch(`${BASE}${path}`, { ...options, headers, credentials: 'include' });

    // ── 401 handling: try refresh then retry once ──────────────────
    if (response.status === 401) {
      const newToken = await this.getRefreshedToken();
      if (newToken) {
        const retried = await fetch(`${BASE}${path}`, {
          ...options,
          headers: { ...headers, Authorization: `Bearer ${newToken}` },
          credentials: 'include',
        });
        if (!retried.ok) {
          const err = await retried.json().catch(() => ({}));
          throw new Error((err as any).message || `HTTP ${retried.status}`);
        }
        const text = await retried.text();
        return text ? JSON.parse(text) : (undefined as T);
      } else {
        // Refresh failed — force logout
        webAuthService.logout();
        throw new Error('Session expired. Please log in again.');
      }
    }

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error((err as any).message || `HTTP ${response.status}`);
    }

    const text = await response.text();
    return text ? JSON.parse(text) : (undefined as T);
  }

  get<T>(path: string): Promise<T> {
    return this.request<T>(path, { method: 'GET' });
  }

  post<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>(path, {
      method: 'POST',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  }

  put<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>(path, {
      method: 'PUT',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  }

  delete<T>(path: string): Promise<T> {
    return this.request<T>(path, { method: 'DELETE' });
  }

  patch<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>(path, {
      method: 'PATCH',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  }

  /**
   * Upload a file (avatar, etc.) using FormData.
   * Omits Content-Type so the browser sets the correct multipart boundary.
   */
  async upload<T>(path: string, formData: FormData): Promise<T> {
    const token = webAuthService.getToken();
    const headers: Record<string, string> = token
      ? { Authorization: `Bearer ${token}` }
      : {};

    const response = await fetch(`${BASE}${path}`, {
      method: 'POST',
      headers,
      body: formData,
      credentials: 'include',
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error((err as any).message || `HTTP ${response.status}`);
    }

    const text = await response.text();
    return text ? JSON.parse(text) : (undefined as T);
  }
}

export const apiClient = new ApiClient();
