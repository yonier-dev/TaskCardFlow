import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { firstValueFrom } from 'rxjs';
import { client, origin } from './kanban-connected-client.ts';

test('ST05 conectado: EP-24 y EP-11 confirman orden, movimientos, WIP y conflictos', {
  skip: process.env['KAN33_ST05_CONNECTED'] !== '1',
}, async (t) => {
  const marker = await fetch(origin + '/__kan33_fixture', { redirect: 'error' });
  assert.equal(marker.ok, true);
  assert.deepEqual(await marker.json(), { fixture: 'kan33-local', database: 'kan33_isolated' });

  const [owner, other, member] = Array.from({ length: 3 }, () => client(t));
  const signIn = async (actor: typeof owner) => {
    const data = { email: 'st05-' + randomUUID() + '@example.test', password: 'Fixture-ST05-no-real', name: 'Persona' };
    const signal = new AbortController().signal;
    assert.equal(await actor.auth.register(data, signal), 'success');
    assert.equal(await actor.auth.login(data, signal), 'success');
    return data.email;
  };
  await signIn(owner);
  const board = await firstValueFrom(owner.boards.create('ST05'));
  await firstValueFrom(owner.boards.addMember(board.id, await signIn(other), 'ADMIN'));
  await firstValueFrom(owner.boards.addMember(board.id, await signIn(member), 'MIEMBRO'));
  const source = await firstValueFrom(owner.lists.create(board.id, { name: 'Origen', wipLimit: 3 }));
  const dest = await firstValueFrom(owner.lists.create(board.id, { name: 'Destino', wipLimit: 1 }));
  const [a, b, c] = await (async () => {
    const cards = [];
    for (const title of ['A', 'B', 'C']) {
      cards.push(await firstValueFrom(owner.cards.create(source.id, { title, description: null })));
    }
    return cards;
  })();
  for (const actor of [owner, other, member]) {
    t.after(actor.boardState.openBoard(board.id));
    t.after(actor.state.open(board.id, actor.session.currentGeneration()!));
    await actor.boardState.loadContext();
  }
  const move = (cardId: string, sourceId: string, destinationId: string, beforeId: string | null) => ({
    cardId, command: { sourceId, destinationId, beforeId },
  });
  const execute = ({ cardId, command }: ReturnType<typeof move>) => owner.state.moveCard(cardId, command);
  const order = (listId: string) => owner.state.context()!.lists.find(({ id }) => id === listId)!.cards.map(({ id }) => id);
  const wip = (listId: string) => owner.state.context()!.lists.find(({ id }) => id === listId)!.wip!;
  const toEmpty = move(a.id, source.id, dest.id, null);
  assert.equal((await member.state.moveCard(toEmpty.cardId, toEmpty.command)).saved, false);
  await assert.rejects(firstValueFrom(member.cards.move(toEmpty.cardId, toEmpty.command)), { status: 403 });

  for (const [anchor, expected] of [[a.id, [c.id, a.id, b.id]], [b.id, [a.id, c.id, b.id]], [null, [a.id, b.id, c.id]]] as const) {
    assert.deepEqual(await execute(move(c.id, source.id, source.id, anchor)), { saved: true });
    assert.deepEqual(order(source.id), expected);
  }
  const writes = owner.writes.length;
  assert.deepEqual(await execute(move(c.id, source.id, source.id, null)), { saved: true });
  assert.equal(owner.writes.length, writes);
  assert.equal(wip(source.id).full, true);

  await firstValueFrom(owner.lists.edit(source.id, { wipLimit: 1 }));
  await owner.boardState.loadContext();
  assert.equal(wip(source.id).activeCount, 3);
  assert.deepEqual(await execute(toEmpty), { saved: true });
  assert.deepEqual(order(dest.id), [a.id]);
  assert.equal(wip(dest.id).available, 0);
  assert.deepEqual(order(source.id), [b.id, c.id]);
  assert.match((await execute(move(b.id, source.id, dest.id, null))).error!, /Límite/);

  const stale = await other.state.moveCard(a.id, toEmpty.command);
  assert.match(stale.error!, /cambió de lista/);
  assert.equal(stale.review, true);
  assert.equal(other.state.context()!.lists[1].cards[0].id, a.id);

  await firstValueFrom(other.lists.edit(dest.id, { wipLimit: null }));
  await owner.boardState.loadContext();
  await firstValueFrom(other.cards.remove(a.id));
  const anchorConflict = await execute(move(b.id, source.id, dest.id, a.id));
  assert.match(anchorConflict.error!, /posición cambió/);
  assert.deepEqual(order(dest.id), []);
  assert.deepEqual(await execute(move(b.id, source.id, dest.id, null)), { saved: true });
  const writesBeforeLoss = owner.writes.length;
  owner.loseNextMoveResponse();
  const uncertain = await execute(move(c.id, source.id, dest.id, null));
  assert.equal(uncertain.saved, false);
  assert.equal(uncertain.review, true);
  assert.match(uncertain.error!, /No se pudo confirmar/);
  assert.equal(owner.writes.length, writesBeforeLoss + 1);
  assert.deepEqual(order(source.id), []);
  assert.equal(wip(source.id).activeCount, 0);
  assert.deepEqual(order(dest.id), [b.id, c.id]);
  assert.equal(wip(dest.id).activeCount, 2);
});
