import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from './auth.service';
import {
  ApiActionResponse,
  DashboardPayload,
  InvestorItem,
  LandFieldItem,
  ProjectBatchItem,
  TransactionItem,
  CattleItem,
  ErpUserItem,
  NotificationItem,
  ChangelogItem,
  ApiResponse
} from '../models/erp.model';

export interface DashboardApiResponse {
  status: 'success' | 'error';
  message?: string;
  version?: string;
  user?: {
    user_id?: string;
    userId?: string;
    name: string;
    username?: string;
    email?: string;
    role: 'Admin' | 'ManagingPartner' | 'Investor' | 'Staff';
    assigned_projects?: string[];
    allowedProjects?: string[];
    profit_share_percent?: number;
  };
  data?: DashboardPayload;
}

@Injectable({
  providedIn: 'root'
})
export class ErpService {
  isLoading = signal(false);
  version = signal('v2.0.0');
  dashboardData = signal<DashboardPayload | null>(null);

  transactions = signal<TransactionItem[]>([]);
  projects = signal<ProjectBatchItem[]>([]);
  cattle = signal<CattleItem[]>([]);
  land = signal<LandFieldItem[]>([]);
  investors = signal<InvestorItem[]>([]);
  users = signal<ErpUserItem[]>([]);
  notifications = signal<NotificationItem[]>([]);
  changelog = signal<ChangelogItem[]>([]);

  constructor(
    private http: HttpClient,
    private authService: AuthService
  ) {}

  private async postAction<T = ApiActionResponse>(
    action: string,
    payload: Record<string, unknown> = {},
    authOverride?: { username: string; token: string }
  ): Promise<T> {
    const current = this.authService.currentUser() as
      | (typeof this.authService.currentUser extends () => infer U ? NonNullable<U> : never) & {
          username?: string;
        }
      | null;

    const authPayload = authOverride ?? {
      username: current?.username ?? current?.name ?? '',
      token: current?.token ?? ''
    };

    const body = JSON.stringify({
      action,
      auth: authPayload,
      data: payload
    });

    return await firstValueFrom(
      this.http.post<T>(environment.apiBaseUrl, body, {
        headers: { 'Content-Type': 'text/plain;charset=utf-8' }
      })
    );
  }

  async loadDashboardData(): Promise<{ ok: boolean; message?: string }> {
    this.isLoading.set(true);
    try {
      const res = await this.postAction<DashboardApiResponse>('getDashboardData', {});
      if (res?.status !== 'success' || !res.data) {
        return {
          ok: false,
          message: res?.message || 'Dashboard data load kora jayni.'
        };
      }

      if (res.version) {
        this.version.set(res.version);
      }

      const d = res.data;
      this.dashboardData.set(d);
      this.transactions.set(d.transactions ?? []);
      this.projects.set(d.projects ?? []);
      this.cattle.set(d.cattle ?? []);
      this.land.set(d.land ?? []);
      this.investors.set(d.investors ?? []);
      this.users.set(d.users ?? []);
      this.notifications.set(d.notifications ?? []);
      this.changelog.set(d.changelog ?? []);

      return { ok: true };
    } catch {
      return {
        ok: false,
        message: 'Server e connect kora jacche na.'
      };
    } finally {
      this.isLoading.set(false);
    }
  }

  async addTransaction(data: {
    date: string;
    module: string;
    projectOrAssetId: string;
    type: string;
    amount: number;
    category: string;
    investorOrPaidBy: string;
    imageBase64?: string;
    note?: string;
  }): Promise<ApiActionResponse> {
    return await this.postAction<ApiActionResponse>('addTransaction', data);
  }

  async addProjectBatch(data: {
    projectName: string;
    moduleType: string;
    startDate: string;
    initialCountOrArea: string;
    assignedInvestor: string;
  }): Promise<ApiActionResponse> {
    return await this.postAction<ApiActionResponse>('addProjectBatch', data);
  }

  async addCattle(data: {
    tagOrName: string;
    breed?: string;
    purchaseDate: string;
    purchasePrice: number;
    fundedByInvestor: string;
    imageBase64?: string;
  }): Promise<ApiActionResponse> {
    return await this.postAction<ApiActionResponse>('addCattle', data);
  }

  async addLandField(data: {
    fieldName: string;
    areaDecimal: number;
    ownershipType: string;
    capitalOrRentAmount: number;
    fundedByInvestor: string;
    contractStartDate: string;
    rentCycle?: string;
    nextPaymentDate?: string;
  }): Promise<ApiActionResponse> {
    return await this.postAction<ApiActionResponse>('addLandField', data);
  }

  async renewLandLease(data: {
    fieldId: string;
    paymentDate: string;
    amount: number;
    paidBy: string;
  }): Promise<ApiActionResponse> {
    return await this.postAction<ApiActionResponse>('renewLandLease', data);
  }

  async addInvestor(data: {
    investorName: string;
    assignedProjects?: string;
    profitSharePercent?: number;
  }): Promise<ApiActionResponse> {
    return await this.postAction<ApiActionResponse>('addInvestor', data);
  }

  async addUser(data: {
    name: string;
    username: string;
    password: string;
    role: string;
    allowedProjects: string;
    profitSharePercent?: number;
  }): Promise<ApiActionResponse> {
    return await this.postAction<ApiActionResponse>('addUser', data);
  }

  async logSystemUpdate(data: {
    version: string;
    updateType: string;
    moduleAffected: string;
    changeSummary: string;
  }): Promise<ApiActionResponse> {
    return await this.postAction<ApiActionResponse>('logSystemUpdate', data);
  }

  async markNotificationRead(markAll = true): Promise<ApiActionResponse> {
    return await this.postAction<ApiActionResponse>('markNotificationRead', { markAll });
  }

  async updateProjectBatch(payload: {
    projectId: string;
    projectName?: string;
    moduleType?: string;
    startDate?: string;
    initialCountOrArea?: string;
    assignedInvestor?: string;
    status?: string;
    notes?: string;
  }): Promise<ApiResponse> {
    return this.postAction('updateProjectBatch', payload);
  }

  async deleteProjectBatch(projectId: string): Promise<ApiResponse> {
    return this.postAction('deleteProjectBatch', { projectId });
  }
}