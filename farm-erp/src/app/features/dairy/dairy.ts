import { Component, computed, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CattleItem, TransactionItem } from '../../core/models/erp.model';
import { ErpService } from '../../core/services/erp.service';
import { fileToBase64, getCurrentYearMonth, getTodayIsoDate } from '../../shared/utils/file.util';

export interface CattleMonthlySummary {
  cattle: CattleItem;
  income: number;
  expense: number;
  profit: number;
}

@Component({
  selector: 'app-dairy',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './dairy.html'
})
export class Dairy {
  protected readonly Number = Number;
  cattle = input<CattleItem[]>([]);
  transactions = input<TransactionItem[]>([]);
  cattleSaved = output<void>();

  selectedMonth = signal(getCurrentYearMonth());
  showModal = signal(false);
  isSaving = signal(false);
  errorMsg = signal('');

  tagOrName = signal('');
  breed = signal('');
  purchaseDate = signal(getTodayIsoDate());
  purchasePrice = signal<number | null>(null);
  fundedByInvestor = signal('');
  imageBase64 = signal('');

  cattleSummaries = computed<CattleMonthlySummary[]>(() => {
    const month = this.selectedMonth();
    const txns = this.transactions() || [];

    return (this.cattle() || []).map((cow) => {
      const cowTxns = txns.filter(
        (t) => t.Project_Or_Asset_ID === cow.Cattle_ID && String(t.Date || '').startsWith(month)
      );
      const income = cowTxns
        .filter((t) => t.Type === 'Income')
        .reduce((sum, t) => sum + (Number(t.Amount) || 0), 0);
      const expense = cowTxns
        .filter((t) => t.Type === 'Expense')
        .reduce((sum, t) => sum + (Number(t.Amount) || 0), 0);

      return {
        cattle: cow,
        income,
        expense,
        profit: income - expense
      };
    });
  });

  constructor(private erpService: ErpService) {}

  openModal(): void {
    this.errorMsg.set('');
    this.purchaseDate.set(getTodayIsoDate());
    this.showModal.set(true);
  }

  closeModal(): void {
    this.showModal.set(false);
  }

  async onFileSelected(event: Event): Promise<void> {
    const inputEl = event.target as HTMLInputElement;
    const file = inputEl.files?.[0];
    if (!file) {
      this.imageBase64.set('');
      return;
    }
    this.imageBase64.set(await fileToBase64(file));
  }

  async onSubmit(): Promise<void> {
    this.errorMsg.set('');
    const price = Number(this.purchasePrice());
    if (!this.tagOrName().trim() || !this.purchaseDate() || !price || price <= 0 || !this.fundedByInvestor().trim()) {
      this.errorMsg.set('গরুর ট্যাগ/নাম, ক্রয়ের তারিখ, মূল্য এবং ইনভেস্টর দিন।');
      return;
    }

    this.isSaving.set(true);
    const res = await this.erpService.addCattle({
      tagOrName: this.tagOrName().trim(),
      breed: this.breed().trim(),
      purchaseDate: this.purchaseDate(),
      purchasePrice: price,
      fundedByInvestor: this.fundedByInvestor().trim(),
      imageBase64: this.imageBase64()
    });
    this.isSaving.set(false);

    if (res?.status !== 'success') {
      this.errorMsg.set(res?.message || 'গরু যুক্ত করা যায়নি।');
      return;
    }

    this.tagOrName.set('');
    this.breed.set('');
    this.purchasePrice.set(null);
    this.fundedByInvestor.set('');
    this.imageBase64.set('');
    this.closeModal();
    this.cattleSaved.emit();
  }
}