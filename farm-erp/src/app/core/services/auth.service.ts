import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthUser, LoginResponse, UserRole } from '../models/auth.model';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly storageKey = 'farm_erp_auth_user';
  currentUser = signal<AuthUser | null>(this.loadInitialUser());

  constructor(
    private http: HttpClient,
    private router: Router
  ) {}

  private loadInitialUser(): AuthUser | null {
    try {
      const raw = sessionStorage.getItem(this.storageKey);
      return raw ? (JSON.parse(raw) as AuthUser) : null;
    } catch {
      return null;
    }
  }

  private async sha256(text: string): Promise<string> {
    const encoder = new TextEncoder();
    const data = encoder.encode(text);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }

  setSession(user: AuthUser): void {
    this.currentUser.set(user);
    sessionStorage.setItem(this.storageKey, JSON.stringify(user));
  }

  isLoggedIn(): boolean {
    return this.currentUser() !== null;
  }

  hasRole(allowedRoles: UserRole[]): boolean {
    const user = this.currentUser();
    return user ? allowedRoles.includes(user.role) : false;
  }

  async login(username: string, password: string): Promise<{ ok: boolean; message?: string }> {
    try {
      const cleanUsername = username.trim();
      const passwordHash = await this.sha256(password);

      const response = await firstValueFrom(
        this.http.post<LoginResponse>(
          environment.apiBaseUrl,
          JSON.stringify({
            action: 'login',
            auth: {
              username: cleanUsername,
              passwordHash
            },
            username: cleanUsername,
            password: passwordHash
          }),
          {
            headers: { 'Content-Type': 'text/plain;charset=utf-8' }
          }
        )
      );

      if (response?.status === 'success' && response.user) {
        this.setSession(response.user);
        return { ok: true };
      }

      return {
        ok: false,
        message: response?.message || 'Username ba password sothik noy.'
      };
    } catch {
      return {
        ok: false,
        message: 'Server e connect kora jacche na.'
      };
    }
  }

  logout(): void {
    this.currentUser.set(null);
    sessionStorage.removeItem(this.storageKey);
    this.router.navigate(['/login']);
  }
}