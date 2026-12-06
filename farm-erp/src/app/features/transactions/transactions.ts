import { Component, computed, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  CategoryItem,
  ProjectBatchItem,
  CattleItem,
  LandFieldItem,
  TransactionItem
} from '../../core/models/erp.model';
import { ErpService } from '../../core/services/erp.service';
import { fileToBase64, getTodayIsoDate } from '../../shared/utils/file.util';

@Component({
  selector: 'app-transactions',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './transactions.html'
})
export class Transactions {
  protected readonly Number = Number;
  transactions = input<TransactionItem[]>([]);
  projects = input<ProjectBatchItem[]>([]);
  cattle = input<CattleItem[]>([]);
  land = input<LandFieldItem[]>([]);
  categories = input<CategoryItem[]>([]);
  transactionSaved = output<void>();

  showModal = signal(false);
  isSaving = signal(false);
  errorMsg = signal('');

  date = signal(getTodayIsoDate());
  module = signal('Poultry');
  projectOrAssetId = signal('GEN-001');
  type = signal('Expense');
  amount = signal<number | null>(null);
  category = signal('');
  investorOrPaidBy = signal('');
  note = signal('');
  imageBase64 = signal('');

  categoryOptions = computed(() =>
    (this.categories() || [])
      .map((c) => c.Category_Name || c['Category Name (বাংলা / English)'] || '')
      .filter((v) => Boolean(v))
  );

  constructor(private erpService: ErpService) {}

  openModal(): void {
    this.errorMsg.set('');
    this.date.set(getTodayIsoDate());
    if (!this.category() && this.categoryOptions().length > 0) {
      this.category.set(this.categoryOptions()[0]);
    }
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
    const amt = Number(this.amount());
    if (!this.date() || !amt || amt <= 0 || !this.investorOrPaidBy().trim()) {
      this.errorMsg.set('তারিখ, সঠিক টাকা এবং ইনভেস্টর/পরিশোধকারী দিন।');
      return;
    }

    this.isSaving.set(true);
    const res = await this.erpService.addTransaction({
      date: this.date(),
      module: this.module(),
      projectOrAssetId: this.projectOrAssetId(),
      type: this.type(),
      amount: amt,
      category: this.category() || 'General',
      investorOrPaidBy: this.investorOrPaidBy().trim(),
      imageBase64: this.imageBase64(),
      note: this.note().trim()
    });
    this.isSaving.set(false);

    if (res?.status !== 'success') {
      this.errorMsg.set(res?.message || 'লেনদেন সেভ করা যায়নি।');
      return;
    }

    this.amount.set(null);
    this.note.set('');
    this.imageBase64.set('');
    this.closeModal();
    this.transactionSaved.emit();
  }
}