import { Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe, NgClass } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Category, Reference, Transaction, TransactionInput, TxnType } from '../../core/models/erp.model';
import { AuthService } from '../../core/services/auth.service';
import { ErpService } from '../../core/services/erp.service';
import { compressImage } from '../../core/utils/image';
import { ModalComponent } from '../../shared/modal.component';
import { ConfirmModalComponent } from '../../shared/confirm-modal.component';
import { RefBlockedModalComponent } from '../../shared/ref-blocked-modal.component';

const MODULES = ['Poultry', 'Dairy/Cow', 'Crops/Field', 'General'] as const;
const TYPES: TxnType[] = ['Income', 'Expense', 'Capital/Asset'];

@Component({
  selector: 'app-transactions',
  imports: [FormsModule, DecimalPipe, NgClass, ModalComponent, ConfirmModalComponent, RefBlockedModalComponent],
  templateUrl: './transactions.component.html'
})
export class TransactionsComponent {
  protected erp = inject(ErpService);
  protected auth = inject(AuthService);

  readonly modules = MODULES;
  readonly types = TYPES;

  /* ---- filters ---- */
  search = signal('');
  fModule = signal('');
  fType = signal('');
  fAsset = signal('');
  fMonth = signal('');
  fInvestor = signal('');
  fSettle = signal('');

  months = computed(() => [...new Set(this.erp.transactions().map(t => t.Month_Year || t.Date.slice(0, 7)))].sort().reverse());

  filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    return this.erp
      .transactions()
      .filter(t =>
        (!this.fModule() || t.Module === this.fModule()) &&
        (!this.fType() || t.Type === this.fType()) &&
        (!this.fAsset() || t.Project_Or_Asset_ID === this.fAsset()) &&
        (!this.fMonth() || (t.Month_Year || t.Date.slice(0, 7)) === this.fMonth()) &&
        (!this.fInvestor() || t.Investor_Or_Paid_By === this.fInvestor()) &&
        (!this.fSettle() || t.Settlement_Status === this.fSettle()) &&
        (!q || `${t.Txn_ID} ${t.Category} ${t.Note} ${t.Added_By} ${this.erp.assetLabel(t.Project_Or_Asset_ID)}`.toLowerCase().includes(q))
      )
      .sort((a, b) => b.Date.localeCompare(a.Date) || b.Txn_ID.localeCompare(a.Txn_ID));
  });

  totals = computed(() => {
    let inc = 0, exp = 0, cap = 0;
    for (const t of this.filtered()) {
      const a = Number(t.Amount) || 0;
      if (t.Type === 'Income') inc += a;
      else if (t.Type === 'Expense') exp += a;
      else cap += a;
    }
    return { inc, exp, cap, net: inc - exp };
  });

  clearFilters(): void {
    this.search.set(''); this.fModule.set(''); this.fType.set(''); this.fAsset.set('');
    this.fMonth.set(''); this.fInvestor.set(''); this.fSettle.set('');
  }

  /* ---- form ---- */
  showForm = signal(false);
  form: TransactionInput = {};
  formError = signal<string | null>(null);
  previewUrl = signal<string | null>(null);
  imageBusy = signal(false);

  /** Categories for the selected module + type (module "General" categories apply everywhere). */
  formCategories = computed<Category[]>(() => {
    this.formTick();
    const module = this.moduleOfAsset(this.form.Project_Or_Asset_ID);
    return this.erp.categories().filter(c =>
      (!this.form.Type || c.Type === this.form.Type) && (!module || c.Module === module || c.Module === 'General')
    );
  });
  /** bumps whenever a form field changes so computed() re-evaluates (form is a plain object) */
  private formTick = signal(0);
  touch(): void { this.formTick.update(n => n + 1); }

  moduleOfAsset(id?: string): string {
    if (!id) return '';
    if (id === 'GENERAL') return 'General';
    const p = this.erp.projects().find(x => x.Project_ID === id);
    if (p) return p.Module_Type;
    if (this.erp.cattle().some(c => c.Cattle_ID === id)) return 'Dairy/Cow';
    if (this.erp.land().some(l => l.Field_ID === id)) return 'Crops/Field';
    return '';
  }

  openAdd(): void {
    this.form = {
      Date: new Date().toISOString().slice(0, 10),
      Type: 'Expense',
      Settlement_Status: 'Settled',
      Investor_Or_Paid_By: 'Company',
      Project_Or_Asset_ID: this.fAsset() || ''
    };
    this.previewUrl.set(null);
    this.formError.set(null);
    this.touch();
    this.showForm.set(true);
  }

  openEdit(t: Transaction): void {
    this.form = { ...t };
    this.previewUrl.set(null);
    this.formError.set(null);
    this.touch();
    this.showForm.set(true);
  }

  canEdit(t: Transaction): boolean {
    const r = this.auth.role();
    if (r === 'Admin' || r === 'ManagingPartner') return true;
    return r === 'Staff' && t.Added_By.toLowerCase() === (this.auth.user()?.Username ?? '').toLowerCase();
  }

  onAssetOrTypeChange(): void {
    // drop a category that no longer fits the selection
    this.touch();
    if (this.form.Category && !this.formCategories().some(c => c.Category_Name === this.form.Category)) {
      this.form.Category = '';
    }
  }

  async onFile(ev: Event): Promise<void> {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    this.imageBusy.set(true);
    try {
      const dataUrl = await compressImage(file);
      this.form.imageBase64 = dataUrl;
      this.form.imageName = file.name;
      this.previewUrl.set(dataUrl);
    } catch (e) {
      this.formError.set((e as Error).message);
    } finally {
      this.imageBusy.set(false);
    }
  }

  removeNewImage(): void {
    delete this.form.imageBase64;
    delete this.form.imageName;
    this.previewUrl.set(null);
  }

  async save(): Promise<void> {
    const f = this.form;
    if (!f.Date || !f.Project_Or_Asset_ID || !f.Type || !f.Category || !(Number(f.Amount) > 0)) {
      this.formError.set('Date, project/asset, type, category and a positive amount are required.');
      return;
    }
    this.formError.set(null);
    const res = await this.erp.saveTransaction({ ...f, Amount: Number(f.Amount) });
    if (res.status === 'success') this.showForm.set(false);
    else this.formError.set(res.message ?? 'Could not save.');
  }

  /* ---- delete ---- */
  toDelete = signal<Transaction | null>(null);
  blocked = signal<{ subject: string; refs: Reference[] } | null>(null);

  async doDelete(): Promise<void> {
    const t = this.toDelete();
    if (!t) return;
    const res = await this.erp.deleteTransaction(t.Txn_ID);
    this.toDelete.set(null);
    if (res.code === 'IN_USE') this.blocked.set({ subject: t.Txn_ID, refs: res.references ?? [] });
  }

  /* ---- quick category add ---- */
  showCat = signal(false);
  cat: Category = { Category_Name: '', Module: 'General', Type: 'Expense' };
  async saveCategory(): Promise<void> {
    if (!this.cat.Category_Name.trim()) return;
    const res = await this.erp.addCategory({ ...this.cat, Category_Name: this.cat.Category_Name.trim() });
    if (res.status === 'success') { this.showCat.set(false); this.touch(); }
  }
  openCat(): void {
    this.cat = { Category_Name: '', Module: (this.moduleOfAsset(this.form.Project_Or_Asset_ID) || 'General') as Category['Module'], Type: (this.form.Type ?? 'Expense') as TxnType };
    this.showCat.set(true);
  }
}
