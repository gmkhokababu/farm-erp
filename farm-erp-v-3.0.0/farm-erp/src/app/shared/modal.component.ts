import { AfterViewInit, Component, ElementRef, OnDestroy, inject, input, output } from '@angular/core';

/**
 * Generic modal. The host element is re-parented to <body> so that no ancestor
 * `transform`/`filter` (e.g. a hovered card) can ever break `position: fixed`.
 */
@Component({
  selector: 'app-modal',
  template: `
    <div class="erp-modal-backdrop" (mousedown)="onBackdrop($event)">
      <div class="erp-modal" [class.erp-modal-lg]="size() === 'lg'" [class.erp-modal-sm]="size() === 'sm'"
           role="dialog" aria-modal="true" [attr.aria-label]="title()">
        <div class="erp-modal-header">
          <h5 class="mb-0">
            @if (icon()) { <i class="bi" [class]="'bi-' + icon()"></i> }
            {{ title() }}
          </h5>
          <button type="button" class="btn-close" aria-label="Close" (click)="closed.emit()"></button>
        </div>
        <div class="erp-modal-body"><ng-content /></div>
        <div class="erp-modal-footer"><ng-content select="[modal-footer]" /></div>
      </div>
    </div>
  `
})
export class ModalComponent implements AfterViewInit, OnDestroy {
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  title = input.required<string>();
  icon = input<string>('');
  size = input<'sm' | 'md' | 'lg'>('md');
  closed = output<void>();

  ngAfterViewInit(): void {
    document.body.appendChild(this.host.nativeElement);
    document.body.classList.add('modal-open-lock');
  }
  ngOnDestroy(): void {
    this.host.nativeElement.remove();
    if (document.querySelectorAll('.erp-modal-backdrop').length === 0) {
      document.body.classList.remove('modal-open-lock');
    }
  }
  onBackdrop(e: MouseEvent): void {
    if ((e.target as HTMLElement).classList.contains('erp-modal-backdrop')) this.closed.emit();
  }
}
