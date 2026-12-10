import { signal } from '@angular/core';
import { firstValueFrom, fromEvent, Observable, takeUntil } from 'rxjs';

export interface BoardReadState<T> {
  readonly data: T | null;
  readonly loading: boolean;
  readonly error: string;
}

export class BoardRead<T> {
  private readonly state = signal<BoardReadState<T>>({ data: null, loading: false, error: '' });
  readonly value = this.state.asReadonly();
  private readonly acceptedRevision = signal<number | undefined>(undefined);

  constructor(private readonly currentRevision?: () => number) {}

  isOlderThan(revision: number): boolean {
    const accepted = this.acceptedRevision();
    return accepted !== undefined && accepted < revision;
  }

  private active?: { controller: AbortController; done: Promise<void> };

  load(request: Observable<T>, accept: () => boolean, fail: (error: unknown) => string): Promise<void> {
    if (this.active) return this.active.done;
    const controller = new AbortController();
    const revision = this.currentRevision?.();
    this.state.update((old) => ({ ...old, loading: true, error: '' }));
    const done = firstValueFrom(request.pipe(takeUntil(fromEvent(controller.signal, 'abort'))), { defaultValue: null })
      .then((data) => {
        if (data !== null && !controller.signal.aborted && accept()) {
          this.acceptedRevision.set(revision);
          this.replace(data);
        }
      }, (error: unknown) => {
        if (!controller.signal.aborted && accept()) {
          const message = fail(error);
          if (!controller.signal.aborted && accept()) this.state.set({ data: null, loading: false, error: message });
        }
      }).finally(() => {
        if (this.active?.controller === controller) this.active = undefined;
      });
    this.active = { controller, done };
    return done;
  }

  replace(data: T): void {
    this.state.set({ data, loading: false, error: '' });
  }

  reset(keepData = false): void {
    this.active?.controller.abort();
    this.active = undefined;
    if (keepData) {
      this.state.update((current) => ({ ...current, loading: false, error: '' }));
    } else {
      this.acceptedRevision.set(undefined);
      this.state.set({ data: null, loading: false, error: '' });
    }
  }
}
