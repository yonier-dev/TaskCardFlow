import { afterNextRender, Component, computed, effect, ElementRef, inject, Injector, signal, untracked, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { RestAuth } from '../../core/auth/auth-http';
import { Session } from '../../core/auth/session';
import { CARD_TITLE_MAX_LENGTH, formatCardDueDate } from '../../models/card';
import { isValidWip, LIST_NAME_MAX_LENGTH, MAX_WIP_LIMIT } from '../../models/board-list';
import { Dialog } from '../../shared/ui/dialog/dialog';
import type { KanbanCard, KanbanListSummary } from './rest/kanban.dto';
import { LabelCatalog } from './rest/label-catalog';
import { SelectorEditor } from './rest/selector-editor';
import {
  createCardDraft,
  draftChanges,
  type CardDraft,
} from './rest/card-draft';
import { ChecklistEditor } from './rest/checklist-editor';
import { CommentsEditor } from './rest/comments-editor';
import { KanbanState, validText } from './rest/kanban-state';
import { BOARD_ROLE_LABELS } from '../../models/board';
import { Navigation } from '../../shared/ui/navigation/navigation';
import { BoardsState } from '../boards/rest/boards-state';
import { BoardHistory } from './board-history';
import { BoardMetrics } from './board-metrics';
import { Profile } from '../profile/profile';
import { createCardFilters } from './card-search';
import { CardMovement } from './rest/card-movement';
import { Members } from './members/members';

type Operation =
  | { kind: 'archived' }
  | { kind: 'createList' }
  | { kind: 'editList'; list: KanbanListSummary }
  | { kind: 'archiveList'; list: KanbanListSummary }
  | { kind: 'createCard'; listId: string }
  | { kind: 'viewCard'; card: KanbanCard }
  | { kind: 'removeCard'; card: KanbanCard };

const titles = {
  archived: 'Listas archivadas',
  createList: 'Añadir lista',
  editList: 'Editar lista',
  archiveList: 'Archivar lista',
  createCard: 'Añadir tarjeta',
  viewCard: 'Detalle de tarjeta',
  removeCard: 'Eliminar tarjeta',
} satisfies Record<Operation['kind'], string>;

@Component({
  standalone: true,
  imports: [CardMovement, Profile, Navigation, Members, BoardHistory, BoardMetrics, RouterLink, Dialog, ReactiveFormsModule, LabelCatalog, SelectorEditor, ChecklistEditor, CommentsEditor],
  providers: [KanbanState],
  styleUrls: ['./rest/board-movement.css', './kanban.css', './search.css', './list-dialog.css', './cards/card-dialog.css', './cards/card-actions.css', './rest/board-card-detail.css', './rest/board-toolbar.css', './rest/board-lists.css', './rest/board-options.css', './rest/board-wip.css', './rest/board-cards.css', './rest/board-empty.css', './rest/management-dialog.css', './rest/confirmation-dialog.css'],
  templateUrl: './board-context.html',
})
export class BoardContextView {
  readonly state = inject(BoardsState);
  readonly kanban = inject(KanbanState);
  readonly auth = inject(RestAuth);
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly route = inject(ActivatedRoute);
  private readonly params = toSignal(this.route.paramMap, { initialValue: this.route.snapshot.paramMap });
  readonly context = this.kanban.context;
  readonly filters = createCardFilters(
    computed(() => {
      const context = this.context();
      return { boardId: context?.board.id, people: context?.people ?? [], labels: context?.labels ?? [] };
    }),
    computed(() => new Map(this.context()?.lists.map(({ id, cards }) => [id, cards]))),
  );
  private readonly movement = viewChild<CardMovement>(CardMovement);
  private readonly dialog = viewChild<Dialog>('operationDialog');
  private readonly listName = viewChild<ElementRef<HTMLInputElement>>('listName');
  private readonly cardTitle = viewChild<ElementRef<HTMLInputElement>>('cardTitle');
  private readonly selectorEditor = viewChild(SelectorEditor);
  private readonly checklistEditor = viewChild(ChecklistEditor);
  private readonly commentsEditor = viewChild(CommentsEditor);
  private readonly hydrated = signal<string | null>(null);
  readonly originalDraft = signal<CardDraft | null>(null);
  readonly draftReview = signal(false);
  readonly recoveryDraft = signal<CardDraft | null>(null);
  readonly draftNotice = signal('');
  readonly operation = signal<Operation | null>(null);
  readonly activeMenu = signal<string | null>(null);

  toggleMenu(id: string): void {
    this.movement()?.notice.set('');
    this.activeMenu.update(current =>
      current === id ? null : id);
  }

  onMenuFocusOut(event: FocusEvent, container: HTMLElement): void {
    const target = event.relatedTarget;

    if (!(target instanceof Node) || !container.contains(target)) {
      this.closeMenu();
    }
  }

  closeMenu(trigger?: HTMLElement): void {
    this.activeMenu.set(null);
    trigger?.focus();
  }

  readonly cardTab = signal<'details' | 'checklist' | 'activity'>('details');
  readonly dialogTitle = computed(() => titles[this.operation()?.kind ?? 'viewCard']);
  readonly error = signal('');
  readonly notice = signal('');
  readonly listLimit = LIST_NAME_MAX_LENGTH;
  readonly maxWip = MAX_WIP_LIMIT;
  readonly cardLimit = CARD_TITLE_MAX_LENGTH;
  readonly formatDue = formatCardDueDate;
  readonly listForm = new FormGroup({
    name: new FormControl('', { nonNullable: true }),
    wipLimit: new FormControl<number | null>(null),
  });
  readonly cardForm = new FormGroup({
    title: new FormControl('', { nonNullable: true }),
    description: new FormControl('', { nonNullable: true }),
  });
  readonly user = this.session.user;
  readonly roles = BOARD_ROLE_LABELS;
  readonly initials = computed(() =>
    (this.user()?.name ?? '').split(/\s+/).slice(0, 2).map((word) => word[0]).join('').toUpperCase());

  constructor() {
    effect((onCleanup) => {
      const id = this.params().get('boardId')?.toLowerCase();
      const generation = this.session.currentGeneration();
      if (id && generation !== null) {
        const close = untracked(() => this.state.openBoard(id));
        const reset = untracked(() => this.kanban.open(id, generation));
        onCleanup(() => {
          reset();
          this.movement()?.reset();
          this.filters.reset();
          this.dialog()?.close();
          this.clearDialog();
          this.notice.set('');
          close();
        });
      }
    });
    effect((onCleanup) => {
      if (!this.user()) {
        if (this.session.passwordChangePending()) return;
        const redirect = () => void this.router.navigateByUrl('/login', { replaceUrl: true });
        if (this.session.notice() === 'passwordChanged') {
          const render = afterNextRender(redirect, { injector: this.injector });
          onCleanup(() => render.destroy());
        } else {
          redirect();
        }
      } else if (this.state.lost()) {
        void this.router.navigateByUrl('/boards', { replaceUrl: true, info: 'boardUnavailable' });
      }
    });
    effect(() => {
      const detail = this.kanban.detail().data;
      const operation = this.operation();
      if (operation?.kind === 'viewCard' && detail?.card.id === operation.card.id
        && this.hydrated() !== detail.card.id) {
        this.hydrated.set(detail.card.id);
        this.originalDraft.set(createCardDraft(detail));
        this.cardForm.reset({ title: detail.card.title, description: detail.card.description ?? '' });
      }
    });
    effect(() => {
      if (this.operation()?.kind === 'archived' && this.context() && !this.kanban.canReadArchived()) {
        this.dialog()?.close();
        this.clearDialog();
      }
    });
  }

  open(operation: Operation, trigger: HTMLElement): void {
    this.movement()?.notice.set('');
    if (this.kanban.saving()) return;
    this.closeMenu();
    if (operation.kind === 'archived' && !this.kanban.canReadArchived()) return;
    this.clearDialog();
    this.notice.set('');
    this.operation.set(operation);
    this.listForm.reset(operation.kind === 'editList'
      ? { name: operation.list.name, wipLimit: operation.list.wipLimit } : { name: '', wipLimit: null });
    this.cardForm.reset();
    this.dialog()?.open(trigger);
    if (operation.kind === 'archived') void this.kanban.openArchived();
    if (operation.kind === 'viewCard') void this.kanban.openDetail(operation.card.id);
  }

  clearDialog(): void {
    this.closeMenu();
    this.cardTab.set('details');
    this.kanban.closeArchived();
    this.kanban.closeDetail();
    this.hydrated.set(null);
    this.originalDraft.set(null);
    this.draftReview.set(false);
    this.recoveryDraft.set(null);
    this.draftNotice.set('');
    this.operation.set(null);
    this.error.set('');
  }

  async saveList(wip: HTMLInputElement): Promise<void> {
    const operation = this.operation();
    if (!operation || (operation.kind !== 'createList' && operation.kind !== 'editList') || this.kanban.saving()) return;
    const raw = this.listForm.getRawValue();
    const data = { name: raw.name.trim(), wipLimit: raw.wipLimit };
    if (!validText(data.name, this.listLimit)) {
      this.error.set('Introduce un nombre de hasta 120 caracteres.');
      this.listName()?.nativeElement.focus();
      return;
    }
    if (wip.validity.badInput || !isValidWip(data.wipLimit)) {
      this.error.set('Introduce un límite WIP entero entre 1 y 2147483647 o deja el campo vacío.');
      wip.focus();
      return;
    }
    const result = await (operation.kind === 'createList'
      ? this.kanban.createList(data) : this.kanban.editList(operation.list, data));
    this.finish(operation, result, operation.kind === 'createList' ? 'Lista creada.' : 'Lista actualizada.');
  }

  async setArchived(listId: string, archived: boolean): Promise<void> {
    const operation = this.operation();
    if (!operation || this.kanban.saving()) return;
    const result = await this.kanban.archiveList(listId, archived);
    this.finish(operation, result, archived ? 'Lista archivada.' : 'Lista restaurada.', archived);
  }

  private currentCardDraft(): CardDraft | null {
    const original = this.originalDraft();
    if (!original) return null;

    const raw = this.cardForm.getRawValue();
    const checklist = this.checklistEditor()?.draft();
    const comments = this.commentsEditor();
    const pending = [...(comments?.pending() ?? [])];
    const content = comments?.content().trim();

    if (content) pending.push(content);

    return {
      ...original,
      checklist: checklist === undefined
        ? original.checklist : checklist,
      comments: pending,
      selectors: this.selectorEditor()?.draft()?.value
        ?? original.selectors,
      details: {
        title: raw.title.trim(),
        description: raw.description.trim() || null,
      },
    };
  }

  hasUnfinishedChecklist(): boolean {
    const editor = this.checklistEditor();

    if (!editor) return false;

    return Boolean(
      editor.name().trim()
      || editor.description().trim()
      || editor.editingName()
      || editor.editingItem()
    );
  }

  requestCardClose(): void {
    if (this.kanban.saving()) return;

    const unfinished = Boolean(
      this.commentsEditor()?.content().trim()
      || this.checklistEditor()?.name().trim()
      || this.checklistEditor()?.description().trim()
      || this.checklistEditor()?.itemDraft().trim()
    );

    if (this.hasCardChanges() || unfinished || this.draftReview()) {
      const message = this.draftReview()
        ? 'Algunas operaciones podrían haberse guardado. ¿Cerrar y descartar el borrador local?'
        : 'Tienes cambios sin guardar. ¿Deseas descartarlos?';

      if (!window.confirm(message)) return;
    }

    this.dialog()?.close();
  }

  needsSelectorReview(): boolean {
    return this.selectorEditor()?.review() ?? false;
  }

  hasCardChanges(): boolean {
    const original = this.originalDraft();
    const draft = this.currentCardDraft();

    return !!original && !!draft
      && draftChanges(original, draft).dirty;
  }

  async saveCard(): Promise<void> {
    const operation = this.operation();
    if (!operation || (operation.kind !== 'createCard' && operation.kind !== 'viewCard')
      || !this.kanban.canEditCards() || this.kanban.saving()) return;
    const raw = this.cardForm.getRawValue();
    const data = { title: raw.title.trim(), description: raw.description.trim() || null };
    if (!validText(data.title, this.cardLimit) || (data.description !== null && !validText(data.description))) {
      this.error.set('Revisa el título y la descripción de la tarjeta.');
      this.cardTitle()?.nativeElement.focus();
      return;
    }
    const detail = this.kanban.detail().data;
    if (operation.kind === 'viewCard' && (!detail || detail.card.id !== operation.card.id)) return;
    if (operation.kind === 'createCard') {
      const result = await this.kanban.createCard(operation.listId, data);
      this.finish(operation, result, 'Tarjeta creada.');
      return;
    }

    const original = this.originalDraft();
    const draft = this.currentCardDraft();
    const editor = this.selectorEditor();
    const selectorDraft = editor?.draft();

    if (!original || !draft || this.draftReview()
      || editor?.review()) return;

    if (this.hasUnfinishedChecklist()) {
      this.error.set(
        'Termina o cancela la edición del checklist antes de guardar.'
      );
      return;
    }

    const baseline = selectorDraft ? {
      ...original,
      revision: selectorDraft.revision,
      selectors: selectorDraft.original,
    } : original;

    this.error.set('');
    this.draftNotice.set('');

    this.recoveryDraft.set(draft);

    const result = await this.kanban.saveCardDraft(baseline, draft);

    if (this.operation() !== operation) return;

    if (result.confirmed.includes('details')) {
      this.originalDraft.update(value => value && {
        ...value,
        details: draft.details,
      });
    }

    if (result.confirmed.includes('selectors')) {
      editor?.cancel();
      this.originalDraft.update(value => value && {
        ...value,
        selectors: draft.selectors,
      });
    }

    if (result.staleSelectors && result.confirmed.length === 0 && editor) {
      this.cardTab.set('details');
      editor.requireReview(result.error ?? 'Revisa los selectores actuales.');
      return;
    }

    if (result.review || result.status === 'partial') {
      this.draftReview.set(true);
      this.error.set(result.error
        ?? 'Revisa los cambios antes de continuar.');
      return;
    }

    if (result.status === 'saved') {
      const latest = this.kanban.detail().data;

      if (latest?.card.id === operation.card.id) {
        this.originalDraft.set(createCardDraft(latest));
        this.cardForm.reset({
          title: latest.card.title,
          description: latest.card.description ?? '',
        });
        editor?.cancel();
        this.checklistEditor()?.resetDraft();
        this.commentsEditor()?.resetDraft();
      }

      this.recoveryDraft.set(null);
      this.draftNotice.set('Cambios guardados.');
    } else {
      this.error.set(result.error
        ?? 'No se pudieron guardar todos los cambios.');
    }
  }

  async removeCard(id: string): Promise<void> {
    const operation = this.operation();
    if (!operation || this.kanban.saving()) return;
    this.finish(operation, await this.kanban.removeCard(id), 'Tarjeta eliminada.');
  }

  cardLabels(ids: readonly string[]) {
    return this.context()?.labels.filter(
      label => ids.includes(label.id)
    ) ?? [];
  }

  cardPeople(ids: readonly string[]) {
    return this.context()?.people.filter(
      person => ids.includes(person.id)
    ) ?? [];
  }

  personInitials(name: string): string {
    return name.trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(word => word[0])
      .join('')
      .toUpperCase() || '?';
  }

  assignees(ids: readonly string[]): string {
    return this.context()?.people.filter(({ id }) => ids.includes(id)).map(({ name }) => name).join(', ') ?? '';
  }

  draftAssignees(ids: readonly string[]): string {
    const people = new Map(this.context()?.people.map(({ id, name }) => [id, name]));
    return ids.map(id => people.get(id) ?? id).join(', ') || 'Sin responsables';
  }

  draftLabels(ids: readonly string[]): string {
    const labels = new Map(this.context()?.labels.map(({ id, name }) => [id, name]));
    return ids.map(id => labels.get(id) ?? id).join(', ') || 'Sin etiquetas';
  }

  private finish(operation: Operation, result: { saved: boolean; error?: string }, notice: string, close = true): void {
    if (this.operation() !== operation) return;
    if (result.saved) {
      this.notice.set(notice);
      this.error.set('');
      if (close) this.dialog()?.close();
    } else if (result.error) {
      this.error.set(result.error);
    }
  }
}
