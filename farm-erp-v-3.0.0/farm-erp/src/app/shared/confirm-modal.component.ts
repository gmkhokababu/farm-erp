import { Component, input, output } from '@angular/core';
import { ModalComponent } from './modal.component';

@Component({
  selector: 'app-confirm-modal',
  imports: [ModalComponent],
  template: `
    <app-modal [title]="title()" icon="exclamation-triangle" size="sm" (closed)="cancelled.emit()">
      <p class="mb-0">{{ message() }}</p>
      <div modal-footer>
        <button type="button" class="btn btn-outline-secondary" (click)="cancelled.emit()">Cancel</button>
        <button type="button" class="btn btn-danger" [disabled]="busy()" (click)="confirmed.emit()">
          @if (busy()) { <span class="spinner-border spinner-border-sm me-1"></span> }
          {{ confirmLabel() }}
        </button>
      </div>
    </app-modal>
  `
})
export class ConfirmModalComponent {
  title = input('Confirm');
  message = input.required<string>();
  confirmLabel = input('Delete');
  busy = input(false);
  confirmed = output<void>();
  cancelled = output<void>();
}
