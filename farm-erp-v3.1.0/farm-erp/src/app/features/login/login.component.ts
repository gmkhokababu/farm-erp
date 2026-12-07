import { Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-login',
  imports: [FormsModule],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css'
})
export class LoginComponent {
  private auth = inject(AuthService);
  private router = inject(Router);

  /** bound from ?expired=1 via withComponentInputBinding() */
  expired = input<string | undefined>();

  username = '';
  password = '';
  showPassword = signal(false);
  busy = signal(false);
  error = signal<string | null>(null);

  async submit(): Promise<void> {
    if (!this.username.trim() || !this.password) {
      this.error.set('Enter your username and password.');
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    const res = await this.auth.login(this.username, this.password);
    this.busy.set(false);
    if (res.status === 'success') {
      await this.router.navigate(['/overview']);
    } else {
      this.error.set(res.message ?? 'Sign-in failed.');
      this.password = '';
    }
  }
}
