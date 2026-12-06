import { Component, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ChangelogItem } from '../../core/models/erp.model';
import { ErpService } from '../../core/services/erp.service';

@Component({
  selector: 'app-changelog',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './changelog.html'
})
export class Changelog {
  changelog = input<ChangelogItem[]>([]);
  logSaved = output<void>();

  showModal = signal(false);
  isSaving = signal(false);
  errorMsg = signal('');

  version = signal('v2.1.0');
  updateType = signal('Feature');
  moduleAffected = signal('Dashboard');
  changeSummary = signal('');

  constructor(private erpService: ErpService) {}

  openModal(): void {
    this.errorMsg.set('');
    this.showModal.set(true);
  }

  closeModal(): void {
    this.showModal.set(false);
  }

  async onSubmit(): Promise<void> {
    this.errorMsg.set('');
    if (!this.version().trim() || !this.changeSummary().trim()) {
      this.errorMsg.set('ভার্সন এবং পরিবর্তনের বিবরণ দিন।');
      return;
    }

    this.isSaving.set(true);
    const res = await this.erpService.logSystemUpdate({
      version: this.version().trim(),
      updateType: this.updateType(),
      moduleAffected: this.moduleAffected(),
      changeSummary: this.changeSummary().trim()
    });
    this.isSaving.set(false);

    if (res?.status !== 'success') {
      this.errorMsg.set(res?.message || 'আপডেট লগ করা যায়নি।');
      return;
    }

    this.changeSummary.set('');
    this.closeModal();
    this.logSaved.emit();
  }
}