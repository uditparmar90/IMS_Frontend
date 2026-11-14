import { isPlatformBrowser } from '@angular/common';
import { inject, Injectable, PLATFORM_ID, signal } from '@angular/core';
import { Router } from '@angular/router';

type JwtPayload = {
  exp?: number;
  [claim: string]: unknown;
};

/**
 * Owns the JWT for the whole app: storage, expiry detection and the
 * "session ended" redirect. Components should never read the token directly.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private static readonly TOKEN_KEY = 'token';
  /** Treat the token as expired slightly early to avoid races with the server. */
  private static readonly EXPIRY_SKEW_SECONDS = 10;

  private readonly platformId = inject(PLATFORM_ID);
  private readonly router = inject(Router);

  private readonly token = signal<string | null>(null);
  /** True while a non-expired token is held. Drives the navbar state. */
  readonly sessionActive = signal(false);

  private expiryTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    if (!this.isBrowser) {
      return;
    }

    const stored = this.readStoredToken();
    if (stored) {
      this.token.set(stored);
      if (!this.isExpired(stored)) {
        this.sessionActive.set(true);
        this.scheduleExpiry();
      }
    }

    // Background tabs throttle timers, so re-check when the tab is focused again.
    document.addEventListener('visibilitychange', () => {
      const current = this.token();
      if (document.visibilityState === 'visible' && current && this.isExpired(current)) {
        this.expireSession();
      }
    });
  }

  get isBrowser(): boolean {
    return isPlatformBrowser(this.platformId);
  }

  getToken(): string | null {
    return this.token() ?? this.readStoredToken();
  }

  hasToken(): boolean {
    return this.getToken() !== null;
  }

  isAuthenticated(): boolean {
    const token = this.getToken();
    return token !== null && !this.isExpired(token);
  }

  setSession(token: string): void {
    if (!token) {
      return;
    }

    this.writeStoredToken(token);
    this.token.set(token);

    if (this.isExpired(token)) {
      this.expireSession();
      return;
    }

    this.sessionActive.set(true);
    this.scheduleExpiry();
  }

  clearSession(): void {
    this.cancelExpiry();
    this.token.set(null);
    this.sessionActive.set(false);
    this.removeStoredToken();
  }

  logout(): void {
    this.clearSession();
    if (this.isBrowser) {
      void this.router.navigate(['/']);
    }
  }

  /** Clears the session and sends the user back to the login screen. */
  expireSession(): void {
    const hadSession = this.getToken() !== null;
    this.clearSession();

    if (!hadSession || !this.isBrowser) {
      return;
    }

    const currentUrl = this.router.url;
    if (currentUrl === '/' || currentUrl.startsWith('/?')) {
      return;
    }

    void this.router.navigate(['/'], {
      queryParams: { reason: 'expired', returnUrl: currentUrl },
    });
  }

  isExpired(token: string): boolean {
    const exp = this.readExpiry(token);
    if (exp === null) {
      return true;
    }
    return Date.now() / 1000 >= exp - AuthService.EXPIRY_SKEW_SECONDS;
  }

  private readExpiry(token: string): number | null {
    const payload = this.decodePayload(token);
    const exp = payload?.['exp'];
    return typeof exp === 'number' ? exp : null;
  }

  private decodePayload(token: string): JwtPayload | null {
    try {
      const part = token.split('.')[1];
      if (!part) {
        return null;
      }

      const base64 = part.replace(/-/g, '+').replace(/_/g, '/');
      const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
      const bytes = Uint8Array.from(atob(padded), (char) => char.charCodeAt(0));
      return JSON.parse(new TextDecoder().decode(bytes)) as JwtPayload;
    } catch {
      return null;
    }
  }

  private scheduleExpiry(): void {
    this.cancelExpiry();

    const token = this.token();
    if (!token || !this.isBrowser) {
      return;
    }

    const exp = this.readExpiry(token);
    if (exp === null) {
      return;
    }

    // +500ms keeps the timeout from firing while the service is still booting.
    const delay = exp * 1000 - Date.now() + 500;
    if (delay <= 0) {
      this.expireSession();
      return;
    }

    // setTimeout overflows above 2^31-1 ms; re-arm for very long sessions.
    this.expiryTimer = setTimeout(
      () => (delay > 2_147_483_647 ? this.scheduleExpiry() : this.expireSession()),
      Math.min(delay, 2_147_483_647),
    );
  }

  private cancelExpiry(): void {
    if (this.expiryTimer !== null) {
      clearTimeout(this.expiryTimer);
      this.expiryTimer = null;
    }
  }

  private readStoredToken(): string | null {
    if (!this.isBrowser) {
      return null;
    }
    return localStorage.getItem(AuthService.TOKEN_KEY) ?? sessionStorage.getItem(AuthService.TOKEN_KEY);
  }

  private writeStoredToken(token: string): void {
    if (!this.isBrowser) {
      return;
    }
    // localStorage is the single source of truth; drop the old sessionStorage copy.
    localStorage.setItem(AuthService.TOKEN_KEY, token);
    sessionStorage.removeItem(AuthService.TOKEN_KEY);
  }

  private removeStoredToken(): void {
    if (!this.isBrowser) {
      return;
    }
    localStorage.removeItem(AuthService.TOKEN_KEY);
    sessionStorage.removeItem(AuthService.TOKEN_KEY);
  }
}
