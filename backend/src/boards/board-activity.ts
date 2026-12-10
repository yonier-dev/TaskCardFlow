export interface Activity {
  id: string;
  boardId: string;
  cardId: string | null;
  actorId: string;
  actorName: string | null;
  action: string;
  detail: string;
  createdAt: string;
}

export interface ActivityRow {
  id_historial: string;
  id_tablero: string;
  id_tarjeta: string | null;
  id_usuario: string;
  actor_nombre: string | null;
  accion: string;
  detalle: string;
  fecha_hora: Date;
}

export function projectActivity(row: ActivityRow): Activity {
  return {
    id: row.id_historial,
    boardId: row.id_tablero,
    cardId: row.id_tarjeta,
    actorId: row.id_usuario,
    actorName: row.actor_nombre,
    action: row.accion,
    detail: row.detalle,
    createdAt: row.fecha_hora.toISOString(),
  };
}
