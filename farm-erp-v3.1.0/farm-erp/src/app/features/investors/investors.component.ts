import { Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe, NgClass } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Investor, Reference } from '../../core/models/erp.model';
import { AuthService } from '../../core/services/auth.service';
import { ErpService } from '../../core/services/erp.service';
import { ModalComponent } from '../../shared/modal.component';
import { ConfirmModalComponent } from '../../shared/confirm-modal.component';
import { RefBlockedModalComponent } from '../../shared/ref-blocked-modal.component';

@Component({
  selector: 'app-investors',
  imports: [FormsModule, DecimalPipe, NgClass, ModalComponent, ConfirmModalComponent, RefBlockedModalComponent],
  templateUrl: './investors.component.html'
})
export class InvestorsComponent {
  protected erp = inject(ErpService);
  protected auth = inject(AuthService);

  totals = computed(() => {
    const l = this.erp.investors();
    const sum = (k: 'Total_Invested' | 'Profit_Share' | 'Withdrawn' | 'Net_Payable_Balance') => l.reduce((s, i) => s + (Number(i[k]) || 0), 0);
    return { invested: sum('Total_Invested'), share: sum('Profit_Share'), withdrawn: sum('Withdrawn'), balance: sum('Net_Payable_Balance') };
  });

  showForm = signal(false);
  isEdit = false;
  form: Partial<Investor> = {};
  selectedProjects = new Set<string>();
  formError = signal<string | null>(null);

  toDelete = signal<Investor | null>(null);
  blocked = signal<{ subject: string; refs: Reference[] } | null>(null);

  withdrawing = signal<Investor | null>(null);
  wd = { Amount: 0, Date: '', Note: '' };
  wdError = signal<string | null>(null);

  openAdd(): void {
    this.isEdit = false;
    this.form = { Status: 'Active', Profit_Share_Percent: 0 };
    this.selectedProjects = new Set();
    this.formError.set(null);
    this.showForm.set(true);
  }
  openEdit(i: Investor): void {
    this.isEdit = true;
    this.form = { ...i };
    this.selectedProjects = new Set((i.Assigned_Projects || '').split(',').map(s => s.trim()).filter(Boolean));
    this.formError.set(null);
    this.showForm.set(true);
  }
  toggleProject(id: string): void {
    if (this.selectedProjects.has(id)) this.selectedProjects.delete(id);
    else this.selectedProjects.add(id);
  }

  async save(): Promise<void> {
    if (!this.form.Investor_Name?.trim()) { this.formError.set('Investor name is required.'); return; }
    const pct = Number(this.form.Profit_Share_Percent);
    if (isNaN(pct) || pct < 0 || pct > 100) { this.formError.set('Profit share must be between 0 and 100.'); return; }
    const payload: Partial<Investor> = {
      Investor_Name: this.form.Investor_Name.trim(),
      Assigned_Projects: [...this.selectedProjects].join(','),
      Profit_Share_Percent: pct,
      Status: this.form.Status
    };
    const res = await this.erp.saveInvestor(payload, this.isEdit);
    if (res.status === 'success') this.showForm.set(false);
    else this.formError.set(res.message ?? 'Could not save.');
  }

  async doDelete(): Promise<void> {
    const i = this.toDelete();
    if (!i) return;
    const res = await this.erp.deleteInvestor(i.Investor_Name);
    this.toDelete.set(null);
    if (res.code === 'IN_USE') this.blocked.set({ subject: i.Investor_Name, refs: res.references ?? [] });
  }

  openWithdraw(i: Investor): void {
    this.wd = { Amount: 0, Date: new Date().toISOString().slice(0, 10), Note: '' };
    this.wdError.set(null);
    this.withdrawing.set(i);
  }
  async doWithdraw(): Promise<void> {
    const i = this.withdrawing();
    if (!i) return;
    if (!(Number(this.wd.Amount) > 0)) { this.wdError.set('Enter an amount above zero.'); return; }
    const res = await this.erp.saveTransaction({
      Date: this.wd.Date, Project_Or_Asset_ID: 'GENERAL', Type: 'Expense', Category: 'Investor Withdrawal',
      Amount: Number(this.wd.Amount), Investor_Or_Paid_By: i.Investor_Name, Settlement_Status: 'Settled',
      Note: this.wd.Note || 'Investor withdrawal'
    });
    if (res.status === 'success') this.withdrawing.set(null);
    else this.wdError.set(res.message ?? 'Could not record withdrawal.');
  }
}
