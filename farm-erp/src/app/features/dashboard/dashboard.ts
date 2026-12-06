import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../core/services/auth.service';
import { ErpService } from '../../core/services/erp.service';
import { KpiCards } from '../../shared/components/kpi-cards/kpi-cards';
import { Transactions } from '../transactions/transactions';
import { Batches } from '../batches/batches';
import { Dairy } from '../dairy/dairy';
import { Land } from '../land/land';
import { Investors } from '../investors/investors';
import { Users } from '../users/users';
import { Changelog } from '../changelog/changelog';

export type DashboardTab =
  | 'dashboard'
  | 'transactions'
  | 'batches'
  | 'dairy'
  | 'land'
  | 'investors'
  | 'users'
  | 'changelog';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    KpiCards,
    Transactions,
    Batches,
    Dairy,
    Land,
    Investors,
    Users,
    Changelog
  ],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css'
})
export class Dashboard implements OnInit {
  activeTab = signal<DashboardTab>('dashboard');
  errorMsg = signal('');
  isMarkingRead = signal(false);
  mobileNavOpen = signal(false);

  constructor(
    public authService: AuthService,
    public erpService: ErpService
  ) {}

  async ngOnInit(): Promise<void> {
    await this.refreshData();
  }

  async refreshData(): Promise<void> {
    this.errorMsg.set('');
    const res = await this.erpService.loadDashboardData();
    if (!res.ok) {
      this.errorMsg.set(res.message || 'Data load kora jayni.');
    }
  }

  async onMarkNotificationsRead(): Promise<void> {
    this.isMarkingRead.set(true);
    await this.erpService.markNotificationRead(true);
    await this.refreshData();
    this.isMarkingRead.set(false);
  }

  setTab(tab: DashboardTab): void {
    this.activeTab.set(tab);
    this.mobileNavOpen.set(false);
  }

  toggleMobileNav(): void {
    this.mobileNavOpen.set(!this.mobileNavOpen());
  }

  isAdmin(): boolean {
    return this.authService.hasRole(['Admin']);
  }

  onLogout(): void {
    this.authService.logout();
  }
}