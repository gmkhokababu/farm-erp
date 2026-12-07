import { Component, computed, inject, signal } from '@angular/core';
import { NgClass } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Reference, Role, User, UserInput } from '../../core/models/erp.model';
import { AuthService, sha256 } from '../../core/services/auth.service';
import { ErpService } from '../../core/services/erp.service';
import { ModalComponent } from '../../shared/modal.component';
import { ConfirmModalComponent } from '../../shared/confirm-modal.component';
import { RefBlockedModalComponent } from '../../shared/ref-blocked-modal.component';

@Component({
  selector: 'app-users',
  imports: [FormsModule, NgClass, ModalComponent, ConfirmModalComponent, RefBlockedModalComponent],
  templateUrl: './users.component.html'
})
export class UsersComponent {
  protected erp = inject(ErpService);
  protected auth = inject(AuthService);

  roles = computed<Role[]>(() => (this.auth.isAdmin() ? ['Admin', 'ManagingPartner', 'Investor', 'Staff'] : ['ManagingPartner', 'Investor', 'Staff']));

  showForm = signal(false);
  isEdit = false;
  form: UserInput = {};
  password = '';
  allAccess = true;
  selected = new Set<string>();
  formError = signal<string | null>(null);

  toDelete = signal<User | null>(null);
  blocked = signal<{ subject: string; refs: Reference[] } | null>(null);

  openAdd(): void {
    this.isEdit = false;
    this.form = { Role: 'Staff', Status: 'Active', Can_Add_Users: false, Profit_Share_Percent: 0 };
    this.password = '';
    this.allAccess = false;
    this.selected = new Set();
    this.formError.set(null);
    this.showForm.set(true);
  }
  openEdit(u: User): void {
    this.isEdit = true;
    this.form = { ...u };
    this.password = '';
    const ap = (u.Allowed_Projects || '').trim();
    this.allAccess = ap.toUpperCase() === 'ALL';
    this.selected = new Set(this.allAccess ? [] : ap.split(',').map(s => s.trim()).filter(Boolean));
    this.formError.set(null);
    this.showForm.set(true);
  }
  toggle(id: string): void {
    if (this.selected.has(id)) this.selected.delete(id);
    else this.selected.add(id);
  }

  async save(): Promise<void> {
    const f = this.form;
    if (!f.Username?.trim() || !f.Name?.trim() || !f.Role) { this.formError.set('Username, name and role are required.'); return; }
    if (!this.isEdit && this.password.length < 6) { this.formError.set('Password must be at least 6 characters.'); return; }
    if (this.isEdit && this.password && this.password.length < 6) { this.formError.set('New password must be at least 6 characters.'); return; }
    const payload: UserInput = {
      User_ID: f.User_ID,
      Username: f.Username.trim(),
      Name: f.Name.trim(),
      Role: f.Role,
      Status: f.Status,
      Can_Add_Users: !!f.Can_Add_Users,
      Profit_Share_Percent: Number(f.Profit_Share_Percent) || 0,
      Allowed_Projects: f.Role === 'Admin' || this.allAccess ? 'ALL' : [...this.selected].join(',')
    };
    if (!payload.Allowed_Projects) { this.formError.set('Choose ALL or at least one project/asset.'); return; }
    if (this.password) payload.passwordHash = await sha256(this.password);
    const res = await this.erp.saveUser(payload);
    if (res.status === 'success') this.showForm.set(false);
    else this.formError.set(res.message ?? 'Could not save.');
  }

  async doDelete(): Promise<void> {
    const u = this.toDelete();
    if (!u) return;
    const res = await this.erp.deleteUser(u.User_ID);
    this.toDelete.set(null);
    if (res.code === 'IN_USE') this.blocked.set({ subject: `${u.Username} (${u.User_ID})`, refs: res.references ?? [] });
  }

  roleClass(r: string): string {
    return r === 'Admin' ? 'red' : r === 'ManagingPartner' ? 'purple' : r === 'Investor' ? 'cyan' : 'gray';
  }
}
