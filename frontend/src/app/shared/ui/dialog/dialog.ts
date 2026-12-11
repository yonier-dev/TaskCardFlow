import { Component, ElementRef, input, output, viewChild } from '@angular/core';

@Component({
  selector: 'app-dialog',
  standalone: true,
  templateUrl: './dialog.html',
  styleUrl: './dialog.css',
})
export class Dialog {
  readonly label = input.required<string>();
  readonly accentBorder = input(true);
  readonly closed = output<void>();
  readonly preventCancel = input(false);
  readonly cancelRequested = output<void>();

  onCancel(event: Event): void {
    if (!this.preventCancel()) return;

    event.preventDefault();
    this.cancelRequested.emit();
  }
  private readonly panel = viewChild.required<ElementRef<HTMLDialogElement>>('panel');
  private opener: HTMLElement | null = null;

  open(trigger?: HTMLElement): void {
    const dialog = this.panel().nativeElement;
    if (dialog.open) return;

    const activeElement = dialog.ownerDocument.activeElement;
    this.opener = trigger ?? (activeElement instanceof HTMLElement ? activeElement : null);
    dialog.showModal();
  }

  close(): void {
    this.panel().nativeElement.close();
  }

  restoreFocus(): void {
    if (this.panel().nativeElement.open) return;
    if (this.opener?.isConnected) this.opener.focus();
    this.opener = null;
    this.closed.emit();
  }
}
