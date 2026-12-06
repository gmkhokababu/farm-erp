import { Component, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { InvestorItem, ProjectBatchItem } from '../../core/models/erp.model';
import { ErpService } from '../../core/services/erp.service';

@Component({
  selector: 'app-investors',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './investors.html'
})
export class Investors {
  protected readonly Number = Number;
  investors = input<InvestorItem[]>([]);
  projects = input<ProjectBatchItem[]>([]);
  investorSaved = output<void>();

  showModal = signal(false);
  isSaving = signal(false);
  errorMsg = signal('');

  investorName = signal('');
  assignedProjects = signal('ALL');
  profitSharePercent = signal<number | null>(null);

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
    if (!this.investorName().trim()) {
      this.errorMsg.set('ইনভেস্টরের নাম দিন।');
      return;
    }

    const share =
      this.profitSharePercent() !== null && this.profitSharePercent() !== undefined
        ? Number(this.profitSharePercent())
        : 0;

    this.isSaving.set(true);
    try {
      const res = await this.erpService.addInvestor({
        investorName: this.investorName().trim(),
        assignedProjects: this.assignedProjects().trim() || 'ALL',
        profitSharePercent: isNaN(share) ? 0 : share
      });

      if (res?.status !== 'success') {
        this.errorMsg.set(res?.message || 'ইনভেস্টর যুক্ত করা যায়নি।');
        return;
      }

      this.investorName.set('');
      this.assignedProjects.set('ALL');
      this.profitSharePercent.set(null);
      this.closeModal();
      this.investorSaved.emit();
    } catch (e: any) {
      this.errorMsg.set(e?.message || 'সার্ভার এরর হয়েছে।');
    } finally {
      this.isSaving.set(false);
    }
  }
}