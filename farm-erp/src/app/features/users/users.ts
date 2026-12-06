import { Component, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ErpUserItem, InvestorItem, ProjectBatchItem } from '../../core/models/erp.model';
import { ErpService } from '../../core/services/erp.service';

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './users.html'
})
export class Users {
  users = input<ErpUserItem[]>([]);
  projects = input<ProjectBatchItem[]>([]);
  userSaved = output<void>();

  showModal = signal(false);
  isSaving = signal(false);
  errorMsg = signal('');

  name = signal('');
  username = signal('');
  password = signal('');
  role = signal('Investor');
  allowedProjects = signal('ALL');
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
    if (!this.name().trim() || !this.username().trim() || !this.password().trim()) {
      this.errorMsg.set('নাম, ইউজারনেম এবং পাসওয়ার্ড দিন।');
      return;
    }

    const share =
      this.profitSharePercent() !== null && this.profitSharePercent() !== undefined
        ? Number(this.profitSharePercent())
        : undefined;

    this.isSaving.set(true);
    const res = await this.erpService.addUser({
      name: this.name().trim(),
      username: this.username().trim(),
      password: this.password(),
      role: this.role(),
      allowedProjects: this.allowedProjects().trim() || 'ALL',
      profitSharePercent: share
    });
    this.isSaving.set(false);

    if (res?.status !== 'success') {
      this.errorMsg.set(res?.message || 'ইউজার তৈরি করা যায়নি।');
      return;
    }

    this.name.set('');
    this.username.set('');
    this.password.set('');
    this.role.set('Investor');
    this.allowedProjects.set('ALL');
    this.profitSharePercent.set(null);
    this.closeModal();
    this.userSaved.emit();
  }
}