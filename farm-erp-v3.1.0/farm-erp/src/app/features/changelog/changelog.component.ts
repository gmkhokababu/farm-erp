import { Component, inject, signal } from '@angular/core';
import { NgClass } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ChangelogEntry } from '../../core/models/erp.model';
import { AuthService } from '../../core/services/auth.service';
import { ErpService } from '../../core/services/erp.service';
import { ModalComponent } from '../../shared/modal.component';

@Component({
  selector: 'app-changelog',
  imports: [FormsModule, NgClass, ModalComponent],
  templateUrl: './changelog.component.html'
})
export class ChangelogComponent {
  protected erp = inject(ErpService);
  protected auth = inject(AuthService);

  readonly moduleOptions = ['System', 'Transactions', 'Batches', 'Dairy', 'Land', 'Investors', 'Users', 'Changelog', 'Backend'];

  showForm = signal(false);
  form: Partial<ChangelogEntry> = {};
  formError = signal<string | null>(null);

  openAdd(): void {
    this.form = { Version: '', Update_Type: 'Minor', Date: new Date().toISOString().slice(0, 10), Module_Affected: 'System', Change_Summary: '' };
    this.formError.set(null);
    this.showForm.set(true);
  }

  async save(): Promise<void> {
    if (!this.form.Version?.trim() || !this.form.Change_Summary?.trim()) {
      this.formError.set('Version and change summary are required.');
      return;
    }
    const res = await this.erp.addChangelog({ ...this.form, Version: this.form.Version.trim() });
    if (res.status === 'success') this.showForm.set(false);
    else this.formError.set(res.message ?? 'Could not save.');
  }

  typeClass(t: string): string { return t === 'Major' ? 'red' : t === 'Minor' ? 'purple' : 'cyan'; }
}
