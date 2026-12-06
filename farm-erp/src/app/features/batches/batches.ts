import { Component, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { InvestorItem, ProjectBatchItem, TransactionItem } from '../../core/models/erp.model';
import { ErpService } from '../../core/services/erp.service';
import { getTodayIsoDate } from '../../shared/utils/file.util';

@Component({
  selector: 'app-batches',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './batches.html'
})
export class Batches {
  protected readonly Number = Number;
  projects = input<ProjectBatchItem[]>([]);
  investors = input<InvestorItem[]>([]);
  transactions = input<TransactionItem[]>([]);
  batchSaved = output<void>();

  showModal = signal(false);
  isEditMode = signal(false);
  editingProjectId = signal('');
  isSaving = signal(false);
  deletingId = signal('');
  errorMsg = signal('');

  showRefModal = signal(false);
  refModalTitle = signal('');
  refModalMessage = signal('');
  refModalItems = signal<string[]>([]);

  projectName = signal('');
  moduleType = signal('Poultry');
  startDate = signal(getTodayIsoDate());
  initialCountOrArea = signal('');
  assignedInvestor = signal('');
  status = signal('Running');

  constructor(private erpService: ErpService) {}

  closeRefModal(): void {
    this.showRefModal.set(false);
    this.refModalTitle.set('');
    this.refModalMessage.set('');
    this.refModalItems.set([]);
  }

  private openRefPopup(title: string, message: string, refs: string[]): void {
    this.refModalTitle.set(title);
    this.refModalMessage.set(message);
    this.refModalItems.set(refs);
    this.showRefModal.set(true);
  }

  openModal(): void {
    this.errorMsg.set('');
    this.isEditMode.set(false);
    this.editingProjectId.set('');
    this.projectName.set('');
    this.moduleType.set('Poultry');
    this.startDate.set(getTodayIsoDate());
    this.initialCountOrArea.set('');
    this.assignedInvestor.set(this.investors()[0]?.Investor_Name || '');
    this.status.set('Running');
    this.showModal.set(true);
  }

  openEditModal(item: ProjectBatchItem): void {
    this.errorMsg.set('');
    this.isEditMode.set(true);
    this.editingProjectId.set(item.Project_ID);
    this.projectName.set(item.Project_Name || '');
    this.moduleType.set(item.Module_Type || 'Poultry');
    this.startDate.set(item.Start_Date || getTodayIsoDate());
    this.initialCountOrArea.set(String(item.Initial_Count_Or_Area ?? ''));
    this.assignedInvestor.set(item.Assigned_Investor || '');
    this.status.set(item.Status || 'Running');
    this.showModal.set(true);
  }

  closeModal(): void {
    this.showModal.set(false);
  }

  async onSubmit(): Promise<void> {
    this.errorMsg.set('');
    if (
      !this.projectName().trim() ||
      !this.startDate() ||
      !this.initialCountOrArea().trim() ||
      !this.assignedInvestor().trim()
    ) {
      this.errorMsg.set('ব্যাচের নাম, শুরুর তারিখ, পরিমাণ এবং ইনভেস্টর দিন।');
      return;
    }

    this.isSaving.set(true);
    try {
      const res = this.isEditMode()
        ? await this.erpService.updateProjectBatch({
            projectId: this.editingProjectId(),
            projectName: this.projectName().trim(),
            moduleType: this.moduleType(),
            startDate: this.startDate(),
            initialCountOrArea: this.initialCountOrArea().trim(),
            assignedInvestor: this.assignedInvestor().trim(),
            status: this.status()
          })
        : await this.erpService.addProjectBatch({
            projectName: this.projectName().trim(),
            moduleType: this.moduleType(),
            startDate: this.startDate(),
            initialCountOrArea: this.initialCountOrArea().trim(),
            assignedInvestor: this.assignedInvestor().trim()
          });

      if (res?.status !== 'success') {
        this.errorMsg.set(res?.message || 'ব্যাচ সেভ করা যায়নি।');
        return;
      }

      this.projectName.set('');
      this.initialCountOrArea.set('');
      this.assignedInvestor.set('');
      this.closeModal();
      this.batchSaved.emit();
    } catch (e: any) {
      this.errorMsg.set(e?.message || 'সার্ভার এরর হয়েছে।');
    } finally {
      this.isSaving.set(false);
    }
  }

  async onDelete(item: ProjectBatchItem): Promise<void> {
    const targetId = String(item.Project_ID || '').trim().toUpperCase();
    const matchedTxns = this.transactions().filter(
      t => String(t.Project_Or_Asset_ID || '').trim().toUpperCase() === targetId
    );

    if (matchedTxns.length > 0) {
      this.openRefPopup(
        'ব্যাচ ডিলিট করা যাবে না',
        `"${item.Project_Name}" (${item.Project_ID}) ব্যাচটি ইতিমধ্যে ব্যবহৃত হচ্ছে। আগে নিচের রেফারেন্সগুলো ডিলিট করুন:`,
        [`${matchedTxns.length}টি লেনদেন (Transactions)`]
      );
      return;
    }

    if (!confirm(`"${item.Project_Name}" (${item.Project_ID}) ব্যাচটি ডিলিট করতে চান?`)) {
      return;
    }

    this.errorMsg.set('');
    this.deletingId.set(item.Project_ID);
    try {
      const res = await this.erpService.deleteProjectBatch(item.Project_ID);
      if (res?.status !== 'success') {
        const refs = Array.isArray(res?.references) ? res.references : [];
        if (refs.length > 0 || res?.code === 'IN_USE') {
          this.openRefPopup(
            'ব্যাচ ডিলিট করা যাবে না',
            res?.message || `"${item.Project_Name}" ব্যাচটি অন্য জায়গায় ব্যবহৃত হচ্ছে।`,
            refs
          );
        } else {
          this.errorMsg.set(res?.message || 'ব্যাচ ডিলিট করা যায়নি।');
        }
        return;
      }
      this.batchSaved.emit();
    } catch (e: any) {
      this.errorMsg.set(e?.message || 'সার্ভার এরর হয়েছে।');
    } finally {
      this.deletingId.set('');
    }
  }
}