import { Component, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { InvestorItem, LandFieldItem } from '../../core/models/erp.model';
import { ErpService } from '../../core/services/erp.service';
import { getTodayIsoDate } from '../../shared/utils/file.util';

@Component({
  selector: 'app-land',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './land.html'
})
export class Land {
  protected readonly Number = Number;
  land = input<LandFieldItem[]>([]);
  investors = input<InvestorItem[]>([]);
  landSaved = output<void>();

  showAddModal = signal(false);
  showRenewModal = signal(false);
  isSaving = signal(false);
  errorMsg = signal('');

  fieldName = signal('');
  areaDecimal = signal<number | null>(null);
  ownershipType = signal('Leased/Rented');
  capitalOrRentAmount = signal<number | null>(null);
  fundedByInvestor = signal('');
  contractStartDate = signal(getTodayIsoDate());
  rentCycle = signal('Yearly');
  nextPaymentDate = signal('');

  renewFieldId = signal('');
  renewFieldName = signal('');
  renewDate = signal(getTodayIsoDate());
  renewAmount = signal<number | null>(null);
  renewPaidBy = signal('');

  constructor(private erpService: ErpService) {}

  openAddModal(): void {
    this.errorMsg.set('');
    this.contractStartDate.set(getTodayIsoDate());
    this.showAddModal.set(true);
  }

  closeAddModal(): void {
    this.showAddModal.set(false);
  }

  openRenewModal(item: LandFieldItem): void {
    this.errorMsg.set('');
    this.renewFieldId.set(item.Field_ID);
    this.renewFieldName.set(item.Field_Name);
    this.renewDate.set(getTodayIsoDate());
    this.renewAmount.set(Number(item.Capital_Or_Rent_Amount) || null);
    this.renewPaidBy.set(item.Funded_By_Investor || '');
    this.showRenewModal.set(true);
  }

  closeRenewModal(): void {
    this.showRenewModal.set(false);
  }

  async onAddSubmit(): Promise<void> {
    this.errorMsg.set('');
    const area = Number(this.areaDecimal());
    const amt = Number(this.capitalOrRentAmount());

    if (
      !this.fieldName().trim() ||
      !area ||
      area <= 0 ||
      !amt ||
      amt <= 0 ||
      !this.fundedByInvestor().trim() ||
      !this.contractStartDate()
    ) {
      this.errorMsg.set('জমির নাম, শতক, টাকা, ইনভেস্টর এবং শুরুর তারিখ দিন।');
      return;
    }

    this.isSaving.set(true);
    const res = await this.erpService.addLandField({
      fieldName: this.fieldName().trim(),
      areaDecimal: area,
      ownershipType: this.ownershipType(),
      capitalOrRentAmount: amt,
      fundedByInvestor: this.fundedByInvestor().trim(),
      contractStartDate: this.contractStartDate(),
      rentCycle: this.rentCycle(),
      nextPaymentDate: this.nextPaymentDate()
    });
    this.isSaving.set(false);

    if (res?.status !== 'success') {
      this.errorMsg.set(res?.message || 'জমি যুক্ত করা যায়নি।');
      return;
    }

    this.fieldName.set('');
    this.areaDecimal.set(null);
    this.capitalOrRentAmount.set(null);
    this.fundedByInvestor.set('');
    this.nextPaymentDate.set('');
    this.closeAddModal();
    this.landSaved.emit();
  }

  async onRenewSubmit(): Promise<void> {
    this.errorMsg.set('');
    const amt = Number(this.renewAmount());
    if (!this.renewFieldId() || !this.renewDate() || !amt || amt <= 0 || !this.renewPaidBy().trim()) {
      this.errorMsg.set('তারিখ, সঠিক টাকা এবং পরিশোধকারীর নাম দিন।');
      return;
    }

    this.isSaving.set(true);
    const res = await this.erpService.renewLandLease({
      fieldId: this.renewFieldId(),
      paymentDate: this.renewDate(),
      amount: amt,
      paidBy: this.renewPaidBy().trim()
    });
    this.isSaving.set(false);

    if (res?.status !== 'success') {
      this.errorMsg.set(res?.message || 'রিনিউ করা যায়নি।');
      return;
    }

    this.closeRenewModal();
    this.landSaved.emit();
  }
}