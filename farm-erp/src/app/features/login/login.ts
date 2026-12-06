// username + password diye login handle kore ebong loading state rakhe
import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './login.html',
  styleUrl: './login.css'
})
export class Login {
  username = signal('');
  password = signal('');
  errorMsg = signal('');
  isSubmitting = signal(false);

  constructor(
    private authService: AuthService,
    private router: Router
  ) {}

  async onLogin(): Promise<void> {
    this.errorMsg.set('');

    const cleanUsername = this.username().trim();
    const cleanPassword = this.password();

    if (!cleanUsername || !cleanPassword) {
      this.errorMsg.set('Username ebong password din.');
      return;
    }

    this.isSubmitting.set(true);
    const result = await this.authService.login(cleanUsername, cleanPassword);
    this.isSubmitting.set(false);

    if (!result.ok) {
      this.errorMsg.set(result.message || 'Username ba password sothik noy.');
      return;
    }

    this.router.navigate(['/dashboard']);
  }
}