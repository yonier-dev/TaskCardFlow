import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { firstValueFrom } from 'rxjs';
import { selectorsFromCard } from '../../src/app/features/kanban/rest/selectors.dto';
import { client, origin } from './kanban-connected-client.ts';

test('ST06 conectado: cuatro rutas, tres roles, dos ADMIN concurrentes y cascada en dos tarjetas', {
  skip: process.env['KAN33_ST06_CONNECTED'] !== '1',
}, async (t) => {
  const marker = await fetch(origin + '/__kan33_fixture', { redirect: 'error' });
  assert.equal(marker.ok, true);
  assert.deepEqual(await marker.json(), { fixture: 'kan33-local', database: 'kan33_isolated' });

  const [owner, admin, member, observer] = Array.from({ length: 4 }, () => client(t));
  const identities = [owner, admin, member, observer].map((actor, index) => ({
    actor, email: 'st06-' + index + '-' + randomUUID() + '@example.test',
    password: 'Fixture-ST06-no-real', name: 'Persona ' + index,
  }));
  for (const { actor, email, password, name } of identities) {
    const signal = new AbortController().signal;
    assert.equal(await actor.auth.register({ email, password, name }, signal), 'success');
    assert.equal(await actor.auth.login({ email, password }, signal), 'success');
  }

  const board = await firstValueFrom(owner.boards.create('ST06'));
  await firstValueFrom(owner.boards.addMember(board.id, identities[1].email, 'ADMIN'));
  const m = await firstValueFrom(owner.boards.addMember(board.id, identities[2].email, 'MIEMBRO'));
  const o = await firstValueFrom(owner.boards.addMember(board.id, identities[3].email, 'OBSERVADOR'));
  const list = await firstValueFrom(owner.lists.create(board.id, { name: 'Pendientes', wipLimit: null }));
  const card = await firstValueFrom(owner.cards.create(list.id, { title: 'Primera', description: null }));
  const other = await firstValueFrom(owner.cards.create(list.id, { title: 'Segunda', description: null }));
  for (const { actor } of identities) {
    t.after(actor.boardState.openBoard(board.id));
    t.after(actor.state.open(board.id, actor.session.currentGeneration()!));
    await actor.boardState.loadContext();
    await actor.state.openDetail(card.id);
  }
  assert.deepEqual([owner, admin, member, observer].map((actor) => actor.state.context()!.board.role),
    ['ADMIN', 'ADMIN', 'MIEMBRO', 'OBSERVADOR']);
  assert.notEqual(m.id, m.userId);
  assert.ok(owner.state.context()?.people.some((person) => person.id === m.id));

  assert.equal((await owner.state.saveLabel({ name: 'Primera etiqueta', color: '#aabbcc' })).saved, true);
  assert.equal((await owner.state.saveLabel({ name: 'Segunda etiqueta', color: '#123456' })).saved, true);
  const first = owner.state.context()!.labels.find((label) => label.name === 'Primera etiqueta')!;
  const second = owner.state.context()!.labels.find((label) => label.name === 'Segunda etiqueta')!;
  assert.equal(first.color, '#AABBCC');
  assert.equal((await owner.state.saveLabel({ name: 'Renombrada', color: '#ABCDEF' }, first)).saved, true);

  for (const actor of [member, observer]) {
    await actor.boardState.loadContext();
    assert.equal(actor.state.context()!.labels.length, 2);
    assert.equal((await actor.state.removeLabel(first.id)).saved, false);
    assert.equal((await actor.state.replaceSelectors(card.id, card.selectorsVersion, selectorsFromCard(card))).saved, false);
    for (const forbidden of [
      actor.cards.replaceSelectors(card.id, card.selectorsVersion, selectorsFromCard(card)),
      actor.labels.create(board.id, { name: 'No autorizada', color: '#AABBCC' }),
      actor.labels.edit(first.id, { name: 'No autorizada' }),
      actor.labels.remove(first.id),
    ]) {
      await assert.rejects(firstValueFrom(forbidden), { status: 403 });
      assert.ok(actor.session.user());
    }
  }

  await admin.boardState.loadContext();
  await admin.state.openDetail(card.id);
  const left = owner.editor();
  const right = admin.editor();
  left.start();
  right.start();
  assert.equal(left.draft()?.revision, right.draft()?.revision);
  left.patch({ assigneeIds: [m.id, o.id], labelIds: [first.id, second.id], dueDate: '2026-12-31', priority: 'Alta' });
  right.patch({ priority: 'Media' });
  const draft = right.draft();
  await left.save();
  assert.equal(left.draft(), null);
  await right.save();
  assert.equal(right.review(), true);
  assert.equal(right.draft(), draft);
  const attempts = admin.writes.length;
  right.prepareReapply();
  assert.equal(admin.writes.length, attempts);
  await right.save();
  const saved = admin.state.detail().data!.card;
  assert.deepEqual([...saved.assigneeIds].sort(), [m.id, o.id].sort());
  assert.deepEqual([...saved.labelIds].sort(), [first.id, second.id].sort());
  assert.equal(saved.dueAt, '2026-12-31T00:00:00.000Z');
  assert.equal(saved.priority, 'Media');

  await owner.boardState.loadContext();
  await owner.state.openDetail(other.id);
  assert.equal((await owner.state.replaceSelectors(other.id, other.selectorsVersion, {
    ...selectorsFromCard(other), labelIds: [first.id],
  })).saved, true);
  assert.equal((await owner.state.removeLabel(first.id)).saved, true);
  assert.deepEqual(owner.state.detail().data?.card.labelIds, []);
  const after = owner.state.context()!.lists[0].cards;
  assert.equal(after.length, 2);
  assert.ok(after.every((entry) => !entry.labelIds.includes(first.id)));
  assert.deepEqual(after.find((entry) => entry.id === card.id)?.labelIds, [second.id]);

  await owner.state.openDetail(card.id);
  const final = owner.state.detail().data!.card;
  assert.equal((await owner.state.replaceSelectors(card.id, final.selectorsVersion, {
    assigneeIds: [], labelIds: [], dueDate: null, priority: null,
  })).saved, true);
  assert.deepEqual(selectorsFromCard(owner.state.detail().data!.card),
    { assigneeIds: [], labelIds: [], dueDate: null, priority: null });
});
