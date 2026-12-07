import { Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe, NgClass } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Cattle, Reference } from '../../core/models/erp.model';
import { AuthService } from '../../core/services/auth.service';
import { ErpService } from '../../core/services/erp.service';
import { ModalComponent } from '../../shared/modal.component';
import { ConfirmModalComponent } from '../../shared/confirm-modal.component';
import { RefBlockedModalComponent } from '../../shared/ref-blocked-modal.component';

@Component({
  selector: 'app-dairy',
  imports: [FormsModule, DecimalPipe, NgClass, ModalComponent, ConfirmModalComponent, RefBlockedModalComponent],
  templateUrl: './dairy.component.html'
})
export class DairyComponent {
  protected erp = inject(ErpService);
  protected auth = inject(AuthService);

  tab = signal<'registry' | 'monthly'>('registry');

  stats = computed(() => {
    const c = this.erp.cattle();
    return {
      total: c.length,
      active: c.filter(x => x.Status === 'Active').length,
      sold: c.filter(x => x.Status === 'Sold').length,
      deceased: c.filter(x => x.Status === 'Deceased').length,
      invested: c.reduce((s, x) => s + (Number(x.Purchase_Price) || 0), 0)
    };
  });

  /** Monthly dairy P&L from the ledger (module = Dairy/Cow). */
  monthly = computed(() => {
    const map = new Map<string, { inc: number; exp: number; cap: number; milk: number }>();
    for (const t of this.erp.transactions()) {
      if (t.Module !== 'Dairy/Cow') continue;
      const k = t.Month_Year || t.Date.slice(0, 7);
      const m = map.get(k) ?? { inc: 0, exp: 0, cap: 0, milk: 0 };
      const a = Number(t.Amount) || 0;
      if (t.Type === 'Income') { m.inc += a; if (t.Category === 'Milk Sales') m.milk += a; }
      else if (t.Type === 'Expense') m.exp += a;
      else m.cap += a;
      map.set(k, m);
    }
    return [...map.entries()].map(([month, v]) => ({ month, ...v, net: v.inc - v.exp })).sort((a, b) => b.month.localeCompare(a.month));
  });

  showForm = signal(false);
  form: Partial<Cattle> = {};
  formError = signal<string | null>(null);
  toDelete = signal<Cattle | null>(null);
  blocked = signal<{ subject: string; refs: Reference[] } | null>(null);

  openAdd(): void {
    this.form = { Status: 'Active', Purchase_Date: new Date().toISOString().slice(0, 10), Purchase_Price: 0, Funded_By_Investor: '' };
    this.formError.set(null);
    this.showForm.set(true);
  }
  openEdit(c: Cattle): void { this.form = { ...c }; this.formError.set(null); this.showForm.set(true); }

  async save(): Promise<void> {
    if (!this.form.Tag_Or_Name?.trim()) { this.formError.set('Tag / name is required.'); return; }
    const res = await this.erp.saveCattle({ ...this.form, Purchase_Price: Number(this.form.Purchase_Price) || 0 });
    if (res.status === 'success') this.showForm.set(false);
    else this.formError.set(res.message ?? 'Could not save.');
  }
  async doDelete(): Promise<void> {
    const c = this.toDelete();
    if (!c) return;
    const res = await this.erp.deleteCattle(c.Cattle_ID);
    this.toDelete.set(null);
    if (res.code === 'IN_USE') this.blocked.set({ subject: `${c.Cattle_ID} · ${c.Tag_Or_Name}`, refs: res.references ?? [] });
  }
  statusClass(s: string): string { return s === 'Active' ? 'green' : s === 'Sold' ? 'cyan' : 'red'; }
}
