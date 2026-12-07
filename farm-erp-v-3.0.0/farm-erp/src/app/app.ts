import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ErpService } from './core/services/erp.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: `
    <router-outlet />
    <div class="toast-stack" aria-live="polite">
      @for (t of erp.toasts(); track t.id) {
        <div class="toast-item" [class]="'toast-item ' + t.kind" role="status">
          <i class="bi mt-1" [class]="t.kind === 'success' ? 'bi-check-circle-fill text-success' : t.kind === 'danger' ? 'bi-x-octagon-fill text-danger' : 'bi-info-circle-fill text-info'"></i>
          <div class="flex-grow-1">{{ t.text }}</div>
          <button type="button" class="btn-close btn-close-white ms-1" style="font-size:.6rem" aria-label="Dismiss" (click)="erp.dismissToast(t.id)"></button>
        </div>
      }
    </div>
  `
})
export class App {
  protected erp = inject(ErpService);
}
