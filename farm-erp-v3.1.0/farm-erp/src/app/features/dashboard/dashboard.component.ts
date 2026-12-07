import { Component, HostListener, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { toSignal } from '@angular/core/rxjs-interop';
import { AuthService } from '../../core/services/auth.service';
import { ErpService } from '../../core/services/erp.service';

interface NavItem { path: string; label: string; icon: string; show: boolean; }

@Component({
  selector: 'app-dashboard',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css'
})
export class DashboardComponent {
  protected auth = inject(AuthService);
  protected erp = inject(ErpService);
  private router = inject(Router);

  collapsed = signal(localStorage.getItem('farm_erp_sidebar') === '1');
  mobileOpen = signal(false);
  bellOpen = signal(false);
  userOpen = signal(false);

  private url = toSignal(
    this.router.events.pipe(filter(e => e instanceof NavigationEnd)),
    { initialValue: null }
  );

  nav = computed<NavItem[]>(() => {
    const r = this.auth.role();
    return [
      { path: '/overview', label: 'Overview', icon: 'speedometer2', show: true },
      { path: '/transactions', label: 'Transactions', icon: 'receipt', show: true },
      { path: '/batches', label: 'Batches & Crops', icon: 'egg-fried', show: true },
      { path: '/dairy', label: 'Dairy Cattle', icon: 'droplet-half', show: true },
      { path: '/land', label: 'Land & Leases', icon: 'geo-alt', show: true },
      { path: '/investors', label: 'Investors', icon: 'people', show: r === 'Admin' || r === 'ManagingPartner' || r === 'Investor' },
      { path: '/users', label: 'Users', icon: 'person-gear', show: this.auth.canManageUsers() },
      { path: '/changelog', label: 'Changelog', icon: 'journal-code', show: true }
    ].filter(n => n.show);
  });

  pageTitle = computed(() => {
    this.url();
    const path = '/' + (this.router.url.split('?')[0].split('/')[1] ?? 'overview');
    return this.nav().find(n => n.path === path)?.label ?? 'Farm ERP';
  });

  constructor() {
    void this.erp.loadAll();
  }

  toggleSidebar(): void {
    if (window.innerWidth < 992) {
      this.mobileOpen.update(v => !v);
    } else {
      this.collapsed.update(v => !v);
      localStorage.setItem('farm_erp_sidebar', this.collapsed() ? '1' : '0');
    }
  }
  closeMobile(): void { this.mobileOpen.set(false); }

  @HostListener('document:click', ['$event'])
  onDocClick(e: MouseEvent): void {
    const el = e.target as HTMLElement;
    if (!el.closest('.bell-wrap')) this.bellOpen.set(false);
    if (!el.closest('.user-wrap')) this.userOpen.set(false);
  }

  async markAllRead(): Promise<void> { await this.erp.markNotificationsRead(); }
  logout(): void { this.erp.reset(); this.auth.logout(); }
  retry(): void { void this.erp.loadAll(); }
}
