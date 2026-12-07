import { Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe, NgClass } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LandField, Reference } from '../../core/models/erp.model';
import { AuthService } from '../../core/services/auth.service';
import { ErpService } from '../../core/services/erp.service';
import { ModalComponent } from '../../shared/modal.component';
import { ConfirmModalComponent } from '../../shared/confirm-modal.component';
import { RefBlockedModalComponent } from '../../shared/ref-blocked-modal.component';

@Component({
  selector: 'app-land',
  imports: [FormsModule, DecimalPipe, NgClass, ModalComponent, ConfirmModalComponent, RefBlockedModalComponent],
  templateUrl: './land.component.html'
})
export class LandComponent {
  protected erp = inject(ErpService);
  protected auth = inject(AuthService);

  stats = computed(() => {
    const l = this.erp.land();
    return {
      count: l.length,
      area: l.reduce((s, x) => s + (Number(x.Area_Decimal) || 0), 0),
      overdue: l.filter(x => x.Payment_Alert_Status === 'OVERDUE').length,
      soon: l.filter(x => x.Payment_Alert_Status === 'DUE SOON').length
    };
  });

  showForm = signal(false);
  form: Partial<LandField> = {};
  formError = signal<string | null>(null);

  toDelete = signal<LandField | null>(null);
  blocked = signal<{ subject: string; refs: Reference[] } | null>(null);

  renewing = signal<LandField | null>(null);
  renew = { Amount: 0, Date: '', Investor_Or_Paid_By: 'Company' };
  renewError = signal<string | null>(null);

  openAdd(): void {
    this.form = {
      Ownership_Type: 'Leased/Rented', Rent_Cycle: 'Yearly', Status: 'Active', Area_Decimal: 0, Capital_Or_Rent_Amount: 0,
      Funded_By_Investor: '', Contract_Start_Date: new Date().toISOString().slice(0, 10), Next_Payment_Date: ''
    };
    this.formError.set(null);
    this.showForm.set(true);
  }
  openEdit(l: LandField): void { this.form = { ...l }; this.formError.set(null); this.showForm.set(true); }

  onOwnershipChange(): void {
    if (this.form.Ownership_Type === 'Purchased') {
      this.form.Rent_Cycle = 'N/A';
      this.form.Next_Payment_Date = '';
    } else if (this.form.Rent_Cycle === 'N/A' && this.form.Ownership_Type === 'Leased/Rented') {
      this.form.Rent_Cycle = 'Yearly';
    }
  }

  get amountLabel(): string {
    return this.form.Ownership_Type === 'Leased/Rented' ? 'Rent amount per cycle' : this.form.Ownership_Type === 'Mortgaged' ? 'Mortgage amount' : 'Purchase amount';
  }

  async save(): Promise<void> {
    if (!this.form.Field_Name?.trim()) { this.formError.set('Field name is required.'); return; }
    const f = { ...this.form, Area_Decimal: Number(this.form.Area_Decimal) || 0, Capital_Or_Rent_Amount: Number(this.form.Capital_Or_Rent_Amount) || 0 };
    delete f.Payment_Alert_Status; // live formula
    const res = await this.erp.saveLand(f);
    if (res.status === 'success') this.showForm.set(false);
    else this.formError.set(res.message ?? 'Could not save.');
  }

  async doDelete(): Promise<void> {
    const l = this.toDelete();
    if (!l) return;
    const res = await this.erp.deleteLand(l.Field_ID);
    this.toDelete.set(null);
    if (res.code === 'IN_USE') this.blocked.set({ subject: `${l.Field_ID} · ${l.Field_Name}`, refs: res.references ?? [] });
  }

  canRenew(l: LandField): boolean {
    return this.auth.isManager() && (l.Rent_Cycle === 'Seasonal' || l.Rent_Cycle === 'Yearly');
  }
  openRenew(l: LandField): void {
    this.renew = { Amount: Number(l.Capital_Or_Rent_Amount) || 0, Date: new Date().toISOString().slice(0, 10), Investor_Or_Paid_By: l.Funded_By_Investor || 'Company' };
    this.renewError.set(null);
    this.renewing.set(l);
  }
  nextDuePreview(l: LandField): string {
    const base = l.Next_Payment_Date || l.Contract_Start_Date;
    if (!base) return '—';
    const d = new Date(base + 'T00:00:00');
    const months = l.Rent_Cycle === 'Yearly' ? 12 : 4;
    const target = new Date(d.getFullYear(), d.getMonth() + months, 1);
    const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
    const r = new Date(target.getFullYear(), target.getMonth(), Math.min(d.getDate(), last));
    return `${r.getFullYear()}-${String(r.getMonth() + 1).padStart(2, '0')}-${String(r.getDate()).padStart(2, '0')}`;
  }
  async doRenew(): Promise<void> {
    const l = this.renewing();
    if (!l) return;
    if (!(Number(this.renew.Amount) > 0)) { this.renewError.set('Enter a rent amount above zero.'); return; }
    const res = await this.erp.renewLandLease({ Field_ID: l.Field_ID, ...this.renew, Amount: Number(this.renew.Amount) });
    if (res.status === 'success') this.renewing.set(null);
    else this.renewError.set(res.message ?? 'Could not renew.');
  }

  alertClass(s: string): string {
    return s === 'OVERDUE' ? 'red' : s === 'DUE SOON' ? 'amber' : s === 'OK' ? 'green' : 'gray';
  }
}
