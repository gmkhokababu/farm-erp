import { Injectable, computed, inject, signal } from '@angular/core';
import {
  ApiResponse, AssetOption, Cattle, Category, ChangelogEntry, DashboardData, Investor, LandField, LogEntry,
  Project, Toast, Transaction, TransactionInput, User, UserInput
} from '../models/erp.model';
import { ApiService } from './api.service';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class ErpService {
  private api = inject(ApiService);
  private auth = inject(AuthService);

  readonly projects = signal<Project[]>([]);
  readonly cattle = signal<Cattle[]>([]);
  readonly land = signal<LandField[]>([]);
  readonly investors = signal<Investor[]>([]);
  readonly transactions = signal<Transaction[]>([]);
  readonly categories = signal<Category[]>([]);
  readonly users = signal<User[]>([]);
  readonly logs = signal<LogEntry[]>([]);
  readonly changelog = signal<ChangelogEntry[]>([]);

  readonly loading = signal(false);
  readonly loaded = signal(false);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly toasts = signal<Toast[]>([]);
  private toastSeq = 0;

  /** KPI summary (investor withdrawals are payouts, not business expense). */
  readonly kpis = computed(() => {
    let income = 0, expense = 0, capital = 0;
    for (const t of this.transactions()) {
      const amt = Number(t.Amount) || 0;
      if (t.Type === 'Income') income += amt;
      else if (t.Type === 'Expense' && t.Category !== 'Investor Withdrawal') expense += amt;
      else if (t.Type === 'Capital/Asset') capital += amt;
    }
    return { income, expense, net: income - expense, capital };
  });

  /** Unified, database-driven list for the "Project / Asset" dropdowns. */
  readonly assets = computed<AssetOption[]>(() => [
    ...this.projects().map(p => ({ id: p.Project_ID, label: `${p.Project_ID} · ${p.Project_Name}`, group: 'Projects' as const })),
    ...this.cattle().map(c => ({ id: c.Cattle_ID, label: `${c.Cattle_ID} · ${c.Tag_Or_Name}`, group: 'Cattle' as const })),
    ...this.land().map(l => ({ id: l.Field_ID, label: `${l.Field_ID} · ${l.Field_Name}`, group: 'Land' as const }))
  ]);

  readonly notifications = computed(() => this.logs().filter(l => l.Action_Type === 'PAYMENT_DUE'));
  readonly unreadCount = computed(() => this.notifications().filter(n => !n.Is_Read).length);
  readonly activity = computed(() => this.logs().filter(l => l.Action_Type !== 'PAYMENT_DUE'));

  /* ------------------------------------------------------------- helpers */
  assetLabel(id: string): string {
    if (id === 'GENERAL') return 'General / Overhead';
    return this.assets().find(a => a.id === id)?.label ?? id;
  }

  toast(text: string, kind: Toast['kind'] = 'success'): void {
    const t: Toast = { id: ++this.toastSeq, text, kind };
    this.toasts.update(l => [...l, t]);
    setTimeout(() => this.dismissToast(t.id), 4500);
  }
  dismissToast(id: number): void {
    this.toasts.update(l => l.filter(t => t.id !== id));
  }

  private async call<T = unknown>(action: string, data: unknown): Promise<ApiResponse<T>> {
    const res = await this.api.post<T>(action, data, this.auth.authPayload());
    if (res.status === 'error' && res.code === 'AUTH') {
      this.auth.logout(true);
    }
    return res;
  }

  /* ------------------------------------------------------------- loading */
  async loadAll(silent = false): Promise<void> {
    if (!silent) this.loading.set(true);
    this.error.set(null);
    const res = await this.call<DashboardData>('getDashboard', {});
    if (res.status === 'success' && res.data) {
      this.apply(res.data);
    } else if (res.code !== 'AUTH') {
      this.error.set(res.message ?? 'Failed to load data.');
    }
    this.loading.set(false);
  }

  private apply(d: DashboardData): void {
    this.projects.set(d.projects);
    this.cattle.set(d.cattle);
    this.land.set(d.land);
    this.investors.set(d.investors);
    this.transactions.set(d.transactions);
    this.categories.set(d.categories);
    this.users.set(d.users);
    this.logs.set(d.logs);
    this.changelog.set(d.changelog);
    this.loaded.set(true);
  }

  reset(): void {
    this.projects.set([]); this.cattle.set([]); this.land.set([]); this.investors.set([]);
    this.transactions.set([]); this.categories.set([]); this.users.set([]); this.logs.set([]);
    this.changelog.set([]); this.loaded.set(false);
  }

  /** Runs a write action, refreshes the store on success, toasts errors (except IN_USE, which opens a modal). */
  private async mutate(action: string, data: unknown, successMsg: string): Promise<ApiResponse> {
    this.saving.set(true);
    try {
      const res = await this.call(action, data);
      if (res.status === 'success') {
        if (res.dashboard) this.apply(res.dashboard);
        else await this.loadAll(true);
        this.toast(res.message && action.startsWith('renew') ? res.message : successMsg, 'success');
      } else if (res.code !== 'IN_USE' && res.code !== 'AUTH') {
        this.toast(res.message ?? 'Request failed.', 'danger');
      }
      return res;
    } finally {
      this.saving.set(false);
    }
  }

  /* --------------------------------------------------------- typed CRUD */
  saveProject(p: Partial<Project>) {
    return this.mutate(p.Project_ID ? 'updateProject' : 'addProject', p, p.Project_ID ? 'Batch updated.' : 'Batch added.');
  }
  deleteProject(id: string) { return this.mutate('deleteProject', { Project_ID: id }, 'Batch deleted.'); }

  saveCattle(c: Partial<Cattle>) {
    return this.mutate(c.Cattle_ID ? 'updateCattle' : 'addCattle', c, c.Cattle_ID ? 'Cattle updated.' : 'Cattle added.');
  }
  deleteCattle(id: string) { return this.mutate('deleteCattle', { Cattle_ID: id }, 'Cattle deleted.'); }

  saveLand(l: Partial<LandField>) {
    return this.mutate(l.Field_ID ? 'updateLand' : 'addLand', l, l.Field_ID ? 'Land updated.' : 'Land added.');
  }
  deleteLand(id: string) { return this.mutate('deleteLand', { Field_ID: id }, 'Land deleted.'); }
  renewLandLease(data: { Field_ID: string; Amount: number; Date: string; Investor_Or_Paid_By: string }) {
    return this.mutate('renewLandLease', data, 'Lease renewed.');
  }

  saveInvestor(i: Partial<Investor>, isEdit: boolean) {
    return this.mutate(isEdit ? 'updateInvestor' : 'addInvestor', i, isEdit ? 'Investor updated.' : 'Investor added.');
  }
  deleteInvestor(name: string) { return this.mutate('deleteInvestor', { Investor_Name: name }, 'Investor deleted.'); }

  saveUser(u: UserInput) {
    return this.mutate(u.User_ID ? 'updateUser' : 'addUser', u, u.User_ID ? 'User updated.' : 'User added.');
  }
  deleteUser(id: string) { return this.mutate('deleteUser', { User_ID: id }, 'User deleted.'); }

  saveTransaction(t: TransactionInput) {
    return this.mutate(t.Txn_ID ? 'updateTransaction' : 'addTransaction', t, t.Txn_ID ? 'Transaction updated.' : 'Transaction added.');
  }
  deleteTransaction(id: string) { return this.mutate('deleteTransaction', { Txn_ID: id }, 'Transaction deleted.'); }

  addCategory(c: Category) { return this.mutate('addCategory', c, 'Category added.'); }
  addChangelog(c: Partial<ChangelogEntry>) { return this.mutate('addChangelog', c, 'Release logged.'); }

  async markNotificationsRead(ids?: string[]): Promise<void> {
    const res = await this.call('markNotificationsRead', { ids: ids ?? [] });
    if (res.status === 'success') {
      if (res.dashboard) this.apply(res.dashboard);
      else await this.loadAll(true);
    }
  }
}
