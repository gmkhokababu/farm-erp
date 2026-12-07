import { Component, input, output } from '@angular/core';
import { Reference } from '../core/models/erp.model';
import { ModalComponent } from './modal.component';

/** Shown when the API answers { code: "IN_USE", references: [...] } to a delete request. */
@Component({
  selector: 'app-ref-blocked-modal',
  imports: [ModalComponent],
  template: `
    <app-modal title="Cannot delete this record" icon="shield-exclamation" size="lg" (closed)="closed.emit()">
      <div class="alert alert-warning d-flex gap-2 align-items-start">
        <i class="bi bi-exclamation-triangle-fill fs-5"></i>
        <div>
          <strong>{{ subject() }}</strong> is still referenced by
          <strong>{{ references().length }}</strong> record(s). Delete or reassign the items below first, then try again.
        </div>
      </div>
      <div class="table-responsive" style="max-height: 320px">
        <table class="table table-sm align-middle mb-0">
          <thead>
            <tr><th>Sheet</th><th>Record</th><th>Field</th><th>Details</th></tr>
          </thead>
          <tbody>
            @for (r of references(); track r.sheet + r.id) {
              <tr>
                <td><span class="badge text-bg-dark border">{{ r.sheet }}</span></td>
                <td class="fw-semibold">{{ r.id }}</td>
                <td class="text-secondary small">{{ r.field }}</td>
                <td class="small">{{ r.label }}</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      <div modal-footer>
        <button type="button" class="btn btn-purple" (click)="closed.emit()">Understood</button>
      </div>
    </app-modal>
  `
})
export class RefBlockedModalComponent {
  subject = input.required<string>();
  references = input.required<Reference[]>();
  closed = output<void>();
}
