import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ApiResponse, AuthPayload, Role, User } from '../models/erp.model';
import { ApiService } from './api.service';

const STORAGE_KEY = 'farm_erp_session_v1';

export async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private api = inject(ApiService);
  private router = inject(Router);

  private readonly _user = signal<User | null>(null);
  private readonly _token = signal<string | null>(null);

  readonly user = this._user.asReadonly();
  readonly isLoggedIn = computed(() => !!this._user() && !!this._token());
  readonly role = computed<Role | null>(() => this._user()?.Role ?? null);
  readonly isAdmin = computed(() => this.role() === 'Admin');
  readonly isManager = computed(() => this.role() === 'Admin' || this.role() === 'ManagingPartner');
  readonly canWriteTransactions = computed(() => ['Admin', 'ManagingPartner', 'Staff'].includes(this.role() ?? ''));
  readonly canManageUsers = computed(() => this.isAdmin() || !!this._user()?.Can_Add_Users);

  constructor() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const s = JSON.parse(raw) as { user: User; token: string };
        if (s?.user && s?.token) {
          this._user.set(s.user);
          this._token.set(s.token);
        }
      }
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    }
  }

  authPayload(): AuthPayload | null {
    const u = this._user();
    const t = this._token();
    return u && t ? { username: u.Username, token: t } : null;
  }

  hasRole(...roles: Role[]): boolean {
    const r = this.role();
    return !!r && roles.includes(r);
  }

  /** Whether the current user may see/use a specific project/asset id. */
  hasProjectAccess(id: string): boolean {
    const u = this._user();
    if (!u) return false;
    if (u.Role === 'Admin') return true;
    const ap = (u.Allowed_Projects || '').trim().toUpperCase();
    if (ap === 'ALL') return true;
    return (u.Allowed_Projects || '').split(',').map(s => s.trim()).includes(id);
  }

  async login(username: string, password: string): Promise<ApiResponse> {
    const passwordHash = await sha256(password);
    const res = await this.api.post('login', { username: username.trim(), passwordHash });
    if (res.status === 'success' && res.user && res.token) {
      this._user.set(res.user);
      this._token.set(res.token);
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ user: res.user, token: res.token }));
    }
    return res;
  }

  logout(expired = false): void {
    const auth = this.authPayload();
    if (auth && !expired) void this.api.post('logout', {}, auth);
    this._user.set(null);
    this._token.set(null);
    localStorage.removeItem(STORAGE_KEY);
    void this.router.navigate(['/login'], expired ? { queryParams: { expired: 1 } } : {});
  }
}
