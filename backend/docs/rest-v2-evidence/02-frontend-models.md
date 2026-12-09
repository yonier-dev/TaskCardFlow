# Modelos y tipos TypeScript observados

39 declaraciones de tipo e interfaz del código de aplicación. Se reproducen literales y propiedades tal como están escritos, incluso cuando son internos al componente o al mock. Los bloques de modelos incluyen constantes y funciones que definen límites y resultados inferidos. La forma efectiva de formularios y eventos del DOM se registra en el [inventario](01-functional-inventory.md) y se conserva la distinción entre propiedades opcionales, null y undefined.

### auth.ts

[auth.ts:7](../../../frontend/src/app/features/auth/auth.ts#L7)

```ts
type Field = 'email' | 'name' | 'password';
```

### boards.ts

[boards.ts:11](../../../frontend/src/app/features/boards/boards.ts#L11)

```ts
type BoardAction = 'create' | 'rename' | 'archive' | 'restore';
```

### card-search.ts

[card-search.ts:1](../../../frontend/src/app/features/kanban/card-search.ts#L1)

```ts
import { Card } from '../../models/card';

export type FilterCategory = 'assignees' | 'labels' | 'priorities' | 'due';
export interface CardCriteria {
  readonly query: string;
  readonly assignees: readonly string[];
  readonly labels: readonly string[];
  readonly priorities: readonly string[];
  readonly due: readonly string[];
}

export function emptyCriteria(): CardCriteria {
  return { query: '', assignees: [], labels: [], priorities: [], due: [] };
}

function normalized(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLocaleLowerCase('es');
}

export function hasCriteria(criteria: CardCriteria): boolean {
  return !!normalized(criteria.query) || !!(
    criteria.assignees.length || criteria.labels.length || criteria.priorities.length || criteria.due.length
  );
}

export function filterCards(cards: readonly Card[], criteria: CardCriteria, today: string): readonly Card[] {
  const query = normalized(criteria.query);
  return cards.filter((card) => {
    const day = card.dueAt?.slice(0, 10);
    const due = !day ? 'none' : day < today ? 'overdue' : day === today ? 'today' : 'upcoming';
    return (!query || normalized(card.title).includes(query) || normalized(card.description ?? '').includes(query))
      && (!criteria.assignees.length || criteria.assignees.some((id) => card.assigneeIds.includes(id)))
      && (!criteria.labels.length || criteria.labels.some((id) => card.labelIds.includes(id)))
      && (!criteria.priorities.length || (card.priority !== null && criteria.priorities.includes(card.priority)))
      && (!criteria.due.length || criteria.due.includes(due));
  });
}
```

### card-dialog.ts

[card-dialog.ts:11](../../../frontend/src/app/features/kanban/cards/card-dialog.ts#L11)

```ts
type CardAction =
  | { readonly kind: 'create'; readonly listId: string }
  | { readonly kind: 'edit' | 'remove' | 'view'; readonly listId: string; readonly card: Card };
```

### kanban.ts

[kanban.ts:22](../../../frontend/src/app/features/kanban/kanban.ts#L22)

```ts
interface DropTarget {
  readonly listId: string;
  readonly beforeId: string | null;
}
```

[kanban.ts:27](../../../frontend/src/app/features/kanban/kanban.ts#L27)

```ts
type ListAction = 'create' | 'edit' | 'archive' | 'archived';
```

### members.ts

[members.ts:7](../../../frontend/src/app/features/kanban/members/members.ts#L7)

```ts
type MemberAction = 'list' | 'role' | 'remove';
```

### auth.mock.ts

[auth.mock.ts:4](../../../frontend/src/app/mocks/auth.mock.ts#L4)

```ts
export interface LoginInput {
  email: string;
  password: string;
}
```

[auth.mock.ts:9](../../../frontend/src/app/mocks/auth.mock.ts#L9)

```ts
export interface RegisterInput extends LoginInput {
  name: string;
}
```

[auth.mock.ts:13](../../../frontend/src/app/mocks/auth.mock.ts#L13)

```ts
export interface ProfileInput {
  readonly name: string;
  readonly email: string;
  readonly photo: string | null;
}
```

[auth.mock.ts:19](../../../frontend/src/app/mocks/auth.mock.ts#L19)

```ts
export interface DemoUser extends ProfileInput {
  readonly id: string;
}
```

[auth.mock.ts:23](../../../frontend/src/app/mocks/auth.mock.ts#L23)

```ts
export type RegisteredUser = Pick<DemoUser, 'id' | 'name' | 'email'>;
```

[auth.mock.ts:25](../../../frontend/src/app/mocks/auth.mock.ts#L25)

```ts
interface DemoAccount {
  readonly user: DemoUser;
  readonly fingerprint: string;
}
```

[auth.mock.ts:30](../../../frontend/src/app/mocks/auth.mock.ts#L30)

```ts
type AuthResult = 'success' | 'duplicate' | 'invalid';
```

### boards.mock.ts

[boards.mock.ts:7](../../../frontend/src/app/mocks/boards.mock.ts#L7)

```ts
interface BoardRecord {
  readonly board: Board;
  readonly members: readonly BoardMembership[];
}
```

[boards.mock.ts:12](../../../frontend/src/app/mocks/boards.mock.ts#L12)

```ts
export type MembershipResult = 'success' | 'forbidden' | 'unknownUser' | 'duplicate'
  | 'creator' | 'notFound' | 'invalidRole';
```

### card-activity.mock.ts

[card-activity.mock.ts:8](../../../frontend/src/app/mocks/card-activity.mock.ts#L8)

```ts
export interface CardContext {
  readonly boardId: string;
  readonly listId: string;
  readonly cardId: string;
}
```

### cards.mock.ts

[cards.mock.ts:9](../../../frontend/src/app/mocks/cards.mock.ts#L9)

```ts
export type CardSelectorResult =
  'success' | 'forbidden' | 'duplicate' | 'unknownMember' | 'invalidDate' | 'invalidPriority' | 'unavailable' | 'duplicateLabel' | 'unknownLabel';
```

[cards.mock.ts:12](../../../frontend/src/app/mocks/cards.mock.ts#L12)

```ts
export type CardMoveResult = 'success' | 'forbidden' | 'unavailable' | 'full';
```

[cards.mock.ts:18](../../../frontend/src/app/mocks/cards.mock.ts#L18)

```ts
interface CardRecord {
  readonly card: Card;
  readonly removed: boolean;
}
```

### history.mock.ts

[history.mock.ts:4](../../../frontend/src/app/mocks/history.mock.ts#L4)

```ts
export interface ActivityEntry {
  readonly id: string;
  readonly boardId: string;
  readonly cardId: string | null;
  readonly actorId: string;
  readonly actorName: string;
  readonly action: string;
  readonly detail: string;
  readonly createdAt: string;
}
```

### board-list.ts

[board-list.ts:1](../../../frontend/src/app/models/board-list.ts#L1)

```ts
export const LIST_NAME_MAX_LENGTH = 120;
export const MAX_WIP_LIMIT = 2_147_483_647;

export interface ListDetails {
  readonly name: string;
  readonly wipLimit: number | null;
}

export interface BoardList extends ListDetails {
  readonly id: string;
  readonly boardId: string;
  readonly position: number;
  readonly archived: boolean;
}

export function isValidWip(limit: number | null): boolean {
  return limit === null || (Number.isInteger(limit) && limit >= 1 && limit <= MAX_WIP_LIMIT);
}
```

### board-metrics.ts

[board-metrics.ts:1](../../../frontend/src/app/models/board-metrics.ts#L1)

```ts
import { BoardList } from './board-list';
import { Card } from './card';

export function calculateBoardMetrics(lists: readonly BoardList[], cardsByList: ReadonlyMap<string, readonly Card[]>) {
  const rows = lists.filter((list) => !list.archived).map(({ id, name }) => ({
    id, name, count: cardsByList.get(id)?.filter((card) => !card.archived).length ?? 0,
  }));
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  const maximum = rows.reduce((max, row) => Math.max(max, row.count), 0);

  return { total, rows: rows.map((row) => ({ ...row, relative: maximum ? 100 * row.count / maximum : 0 })) };
}
```

### board.ts

[board.ts:1](../../../frontend/src/app/models/board.ts#L1)

```ts
export const BOARD_NAME_MAX_LENGTH = 120;

export const BOARD_ROLES = ['ADMIN', 'MIEMBRO', 'OBSERVADOR'] as const;
export type BoardRole = typeof BOARD_ROLES[number];

export const BOARD_ROLE_LABELS: Record<BoardRole, string> = {
  ADMIN: 'Administrador',
  MIEMBRO: 'Miembro',
  OBSERVADOR: 'Observador',
};

export interface Board {
  readonly id: string;
  readonly creatorId: string;
  readonly name: string;
  readonly createdAt: string;
  readonly archived: boolean;
}

export interface BoardMembership {
  readonly id: string;
  readonly boardId: string;
  readonly userId: string;
  readonly role: BoardRole;
}

export interface BoardMember extends BoardMembership {
  readonly name: string;
  readonly email: string;
  readonly isCreator: boolean;
}

export type BoardPerson = Pick<BoardMember, 'id' | 'userId' | 'name'>;

export interface BoardSummary extends Board {
  readonly role: BoardRole;
}
```

### card-collaboration.ts

[card-collaboration.ts:1](../../../frontend/src/app/models/card-collaboration.ts#L1)

```ts
export const LABEL_NAME_LIMIT = 80;
export const CHECKLIST_NAME_LIMIT = 120;

export interface LabelDetails {
  readonly name: string;
  readonly color: string;
}

export interface BoardLabel extends LabelDetails {
  readonly id: string;
  readonly boardId: string;
}

export interface ChecklistItem {
  readonly id: string;
  readonly checklistId: string;
  readonly description: string;
  readonly completed: boolean;
}

export interface Checklist {
  readonly id: string;
  readonly cardId: string;
  readonly name: string;
  readonly items: readonly ChecklistItem[];
}

export interface CardComment {
  readonly id: string;
  readonly cardId: string;
  readonly authorId: string;
  readonly content: string;
  readonly createdAt: string;
}
```

### card.ts

[card.ts:1](../../../frontend/src/app/models/card.ts#L1)

```ts
export const CARD_TITLE_MAX_LENGTH = 200;

export const CARD_PRIORITIES = ['Baja', 'Media', 'Alta'] as const;
export type CardPriority = typeof CARD_PRIORITIES[number];

export interface CardDetails {
  readonly title: string;
  readonly description: string | null;
}

export interface CardSelectors {
  readonly labelIds?: readonly string[];
  readonly assigneeIds: readonly string[];
  readonly dueDate: string;
  readonly priority: CardPriority | null;
}

export interface Card extends CardDetails {
  readonly labelIds: readonly string[];
  readonly id: string;
  readonly listId: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly dueAt: string | null;
  readonly position: number;
  readonly archived: boolean;
  readonly priority: CardPriority | null;
  readonly assigneeIds: readonly string[];
}

const dateFormat = new Intl.DateTimeFormat('es', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
});

export function formatCardDueDate(instant: string): string {
  return dateFormat.format(new Date(instant));
}
```

## Correspondencia y semántica

| Estructura | Persistencia y diferencias |
| --- | --- |
| DemoUser, ProfileInput, RegisteredUser | usuarios: id_usuario, nombre, correo, foto_perfil. La demo usa string Data URL para foto, sin fecha de registro. DemoAccount.fingerprint es interno y no equivale a un hash de producción. |
| Board, BoardSummary, BoardMembership, BoardMember, BoardPerson | tableros y miembros_tablero con JOIN a usuarios. creatorId es usuario; id del miembro es membresía. isCreator se deriva. BoardPerson excluye correo, role y marca de creador. No exponen fecha_ingreso. |
| BoardList, ListDetails | listas: id_lista, id_tablero, nombre, posicion, limite_wip, archivada. categoria existe en SQL y no en el tipo. |
| Card, CardDetails, CardSelectors | tarjetas y dos tablas de vínculos. description y dueAt admiten null. dueDate del formulario es string vacío si no hay fecha, DATE en base y medianoche UTC en modelo. Prioridades de UI en título, SQL mayúsculas. assigneeIds no son id_asignacion. CardRecord.removed no forma parte de Card. |
| BoardLabel, LabelDetails | etiquetas: nombre, color, id, tablero. Etiquetas de tarjeta se representan como IDs, no filas de vínculo. |
| Checklist y ChecklistItem | checklists e items_checklist. La posición de ítems se infiere del orden del array en Angular y se almacena explícitamente en SQL. |
| CardComment y CardContext | comentarios usa autor de usuario, no membresía. El contexto requiere derivar tablero/lista efectivos; no sustituye autorización. Tupla incluye IDs de tablero, lista y tarjeta. |
| ActivityEntry | historial conserva referencias y datos de acción, pero SQL no almacena actorName congelado. idTarjeta puede ser null. |
| CardCriteria y DropTarget | Estado UI y solicitud de usuario; no son entidades. El ancla nullable indica final en movimiento. |
| Resultados de mocks y métricas | Discriminantes y booleanos son resultados de simulación. Métricas se infieren de calculateBoardMetrics, sin tabla dedicada. |
