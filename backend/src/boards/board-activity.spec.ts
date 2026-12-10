import { randomUUID } from 'node:crypto';
import { projectActivity } from './board-activity.js';

it('projects only the Activity fields, keeps explicit nulls and serializes UTC with milliseconds', () => {
  const historical = {
    id_historial: randomUUID(),
    id_tablero: randomUUID(),
    id_tarjeta: null,
    id_usuario: randomUUID(),
    actor_nombre: null,
    accion: 'BOARD_CREATED',
    detalle: 'Creó el tablero.',
    fecha_hora: new Date('2026-09-10T05:30:07.021-05:00'),
    correo: 'fixture@example.org',
  };

  expect(projectActivity(historical)).toEqual({
    id: historical.id_historial,
    boardId: historical.id_tablero,
    cardId: null,
    actorId: historical.id_usuario,
    actorName: null,
    action: historical.accion,
    detail: historical.detalle,
    createdAt: '2026-09-10T10:30:07.021Z',
  });

  const cardId = randomUUID();
  expect(
    projectActivity({
      ...historical,
      id_tarjeta: cardId,
      actor_nombre: 'Nombre anterior',
    }),
  ).toMatchObject({ cardId, actorName: 'Nombre anterior' });
});
