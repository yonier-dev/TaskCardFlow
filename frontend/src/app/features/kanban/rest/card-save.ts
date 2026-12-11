export interface SaveResult {
  readonly saved: boolean;
  readonly error?: string;
  readonly review?: boolean;
  readonly staleSelectors?: boolean;
}

export interface SaveOperation {
  readonly id: string;
  readonly label: string;
  readonly execute: () => Promise<SaveResult>;
}

export interface BatchSaveResult {
  readonly status: 'saved' | 'partial' | 'failed' | 'cancelled';
  readonly confirmed: readonly string[];
  readonly pending: readonly string[];
  readonly error?: string;
  readonly review?: boolean;
  readonly staleSelectors?: boolean;
}

export async function executeCardSave(
  operations: readonly SaveOperation[],
  active: () => boolean,
): Promise<BatchSaveResult> {
  const confirmed: string[] = [];
  const ids = operations.map(operation => operation.id);

  if (new Set(ids).size !== ids.length) {
    throw new Error('Identificadores de operaciones duplicados.');
  }

  for (const operation of operations) {
    if (!active()) {
      return {
        status: 'cancelled',
        confirmed,
        pending: ids.filter(id => !confirmed.includes(id)),
      };
    }

    let result: SaveResult;

    try {
      result = await operation.execute();
    } catch {
      result = {
        saved: false,
        review: true,
        error: 'No se pudo confirmar la operación.',
      };
    }

    if (result.saved) {
      confirmed.push(operation.id);
    }

    if (!active()) {
      return {
        status: 'cancelled',
        confirmed,
        pending: ids.filter(id => !confirmed.includes(id)),
        review: true,
      };
    }

    if (!result.saved) {
      return {
        status: confirmed.length ? 'partial' : 'failed',
        confirmed,
        pending: ids.filter(id => !confirmed.includes(id)),
        error: result.error ?? 'No se pudo guardar: ' + operation.label,
        review: result.review,
        ...(result.staleSelectors ? { staleSelectors: true } : {}),
      };
    }
  }

  return {
    status: 'saved',
    confirmed,
    pending: [],
  };
}
