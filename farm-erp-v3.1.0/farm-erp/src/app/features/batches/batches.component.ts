import { Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe, NgClass } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Project, Reference } from '../../core/models/erp.model';
import { AuthService } from '../../core/services/auth.service';
import { ErpService } from '../../core/services/erp.service';
import { ModalComponent } from '../../shared/modal.component';
import { ConfirmModalComponent } from '../../shared/confirm-modal.component';
import { RefBlockedModalComponent } from '../../shared/ref-blocked-modal.component';

@Component({
  selector: 'app-batches',
  imports: [FormsModule, DecimalPipe, NgClass, ModalComponent, ConfirmModalComponent, RefBlockedModalComponent],
  templateUrl: './batches.component.html'
})
export class BatchesComponent {
  protected erp = inject(ErpService);
  protected auth = inject(AuthService);

  filter = signal<'All' | 'Poultry' | 'Crops/Field'>('All');
  statusFilter = signal('');
  items = computed(() =>
    this.erp.projects().filter(p => (this.filter() === 'All' || p.Module_Type === this.filter()) && (!this.statusFilter() || p.Status === this.statusFilter()))
  );

  showForm = signal(false);
  form: Partial<Project> = {};
  formError = signal<string | null>(null);

  toDelete = signal<Project | null>(null);
  blocked = signal<{ subject: string; refs: Reference[] } | null>(null);

  openAdd(): void {
    this.form = { Module_Type: 'Poultry', Tracking_Mode: 'Batch-based', Status: 'Running', Start_Date: new Date().toISOString().slice(0, 10), Assigned_Investor: '', Initial_Count_Or_Area: 0 };
    this.formError.set(null);
    this.showForm.set(true);
  }
  openEdit(p: Project): void {
    this.form = { ...p };
    this.formError.set(null);
    this.showForm.set(true);
  }

  async save(): Promise<void> {
    if (!this.form.Project_Name?.trim() || !this.form.Start_Date) {
      this.formError.set('Name and start date are required.');
      return;
    }
    const f = { ...this.form };
    delete f.Total_Income; delete f.Total_Expense; delete f.Net_Profit_Loss; // live formulas
    const res = await this.erp.saveProject(f);
    if (res.status === 'success') this.showForm.set(false);
    else this.formError.set(res.message ?? 'Could not save.');
  }

  async doDelete(): Promise<void> {
    const p = this.toDelete();
    if (!p) return;
    const res = await this.erp.deleteProject(p.Project_ID);
    this.toDelete.set(null);
    if (res.code === 'IN_USE') this.blocked.set({ subject: `${p.Project_ID} · ${p.Project_Name}`, refs: res.references ?? [] });
  }

  statusClass(s: string): string {
    return s === 'Running' ? 'green' : s === 'Paused' ? 'amber' : 'gray';
  }
}
