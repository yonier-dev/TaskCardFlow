import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (relativePath) =>
  readFileSync(new URL(relativePath, import.meta.url), 'utf8');
const postman = '../../docs/integration/postman/';
const collection = JSON.parse(
  read(postman + 'TaskCardFlow.postman_collection.json'),
);
const environment = JSON.parse(
  read(postman + 'TaskCardFlow.local.postman_environment.json'),
);
const contract = read('../../docs/api/rest-v2.1.md');
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;

assert.equal(
  collection.info.schema,
  'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
);
assert.equal(environment._postman_variable_scope, 'environment');
const variables = new Map(
  environment.values.map(({ key, value }) => [key, value]),
);
assert.equal(variables.size, environment.values.length);
assert.ok(
  environment.values.every(
    ({ key, value, enabled }) =>
      typeof key === 'string' && typeof value === 'string' && enabled,
  ),
);
assert.equal(variables.get('baseUrl'), 'http://127.0.0.1:3000');
assert.equal(variables.get('allowUnavailable'), 'false');
for (const key of [
  'accessToken',
  'revokedToken',
  'memberToken',
  'isolationProof',
]) {
  assert.equal(variables.get(key), '');
}

const canonical = new Map();
const items = collection.item.flatMap((folder) => folder.item);
const byName = new Map(items.map((item) => [item.name, item]));
assert.equal(byName.size, items.length);
assert.equal(collection.item.length, 13);
const allEvents = [...collection.event];
const checks = new Map();
for (const item of items) {
  const { request } = item;
  const ep = /^EP-(\d\d) ·/.exec(item.name)?.[1];
  if (ep) {
    assert.ok(!canonical.has(ep), 'EP repetido: ' + ep);
    canonical.set(ep, item);
  } else {
    assert.match(item.name, /^ESC-\d\d ·/);
  }

  assert.equal(item.protocolProfileBehavior.followRedirects, false);
  assert.ok(request.url.startsWith('{{baseUrl}}/api/v1/'), item.name);
  if (request.body) {
    assert.equal(request.body.mode, 'raw');
    JSON.parse(request.body.raw);
    assert.ok(
      request.header.some(
        ({ key, value }) =>
          key === 'Content-Type' && value === 'application/json',
      ),
      item.name,
    );
  }
  for (const [, key] of JSON.stringify(request).matchAll(/\{\{(\w+)\}\}/g)) {
    assert.ok(variables.has(key), item.name + ': variable ausente ' + key);
  }
  allEvents.push(...item.event);
  const scripts = item.event.flatMap(({ script }) => script.exec);
  const metadata = scripts.find((line) =>
    line.startsWith('pm.variables.set("kan48Check", '),
  );
  assert.ok(metadata, item.name);
  const spec = JSON.parse(
    JSON.parse(metadata.slice('pm.variables.set("kan48Check", '.length, -2)),
  );
  checks.set(item.name, spec);
  for (const key of Object.keys(spec.capture || {}))
    assert.ok(variables.has(key), key);
  if (/\[(?:EXTERNA|PENDIENTE)\]$|^ESC-1[67] ·/.test(item.name)) {
    assert.ok(
      scripts.some(
        (line) =>
          line.includes('allowUnavailable') && line.includes('skipRequest'),
      ),
      item.name,
    );
  }
}

for (const { listen, script } of allEvents) {
  assert.ok(['prerequest', 'test'].includes(listen));
  assert.equal(script.type, 'text/javascript');
  assert.ok(Array.isArray(script.exec));
  assert.doesNotThrow(() => new AsyncFunction('pm', script.exec.join('\n')));
}

const counts = { disponible: 0, externa: 0, pendiente: 0 };
const aliases = { userId: 'memberUserId' };
const available = new Set();
for (const [, ep, method, route, access, status, dto] of contract.matchAll(
  /^\| EP-(\d\d) \| `([A-Z]+) (\/.*?)` \| (\S+) \| (\d+)(?: (\w+(?:\[\])?))? \|$/gm,
)) {
  const item = canonical.get(ep);
  assert.ok(item, 'Falta EP-' + ep);
  const id = Number(ep);
  const state =
    id <= 24
      ? 'disponible'
      : [25, 26, 27, 28, 37, 38].includes(id)
        ? 'externa'
        : 'pendiente';
  counts[state]++;
  if (state === 'disponible') available.add(item.name);
  const expectedUrl =
    '{{baseUrl}}/api/v1' +
    route.replace(
      /:(\w+)/g,
      (_, name) => '{{' + (aliases[name] ?? name) + '}}',
    );
  assert.equal(item.request.url, expectedUrl);
  assert.equal(item.request.method, method);
  assert.equal(item.request.auth.type, access === 'P' ? 'noauth' : 'bearer');
  const spec = checks.get(item.name);
  assert.equal(spec.status, Number(status));
  assert.equal(spec.dto, dto ?? null);
  assert.equal(spec.state, state);
}
assert.equal(canonical.size, 38);
assert.deepEqual(counts, { disponible: 24, externa: 6, pendiente: 8 });
assert.equal(items.length - canonical.size, 18);
assert.ok(
  canonical
    .get('25')
    .request.header.some(
      ({ key, value }) =>
        key === 'If-Match' && value === '"{{selectorsVersion}}"',
    ),
);
const move = canonical.get('24');
const moveSpec = checks.get(move.name);
assert.deepEqual(JSON.parse(move.request.body.raw), {
  sourceId: '{{listId}}',
  destinationId: '{{listId}}',
  beforeId: '{{cardId}}',
});
const moveExample = /### Ejemplo MoveResult\n\n```json\n([\s\S]*?)\n```/.exec(
  contract,
);
assert.ok(moveExample);
const moveResult = JSON.parse(moveExample[1]);
const [moveRow] = moveResult.lists;
const exampleVariables = {
  listId: moveRow.listId,
  cardId: moveRow.cards[0].id,
};
const testScript = collection.event.find(({ listen }) => listen === 'test');
const runResponseChecks = new AsyncFunction(
  'pm',
  testScript.script.exec.join('\n'),
);

async function checkAutoAnchor(body) {
  const failures = [];
  let nextRequest;
  await runResponseChecks({
    variables: {
      get: () => JSON.stringify(moveSpec),
      replaceIn: (value) =>
        value.replace(/\{\{(\w+)\}\}/g, (_, key) => exampleVariables[key]),
    },
    request: { body: move.request.body },
    response: {
      code: 200,
      headers: { get: () => 'application/json' },
      json: () => body,
    },
    test: (name, run) => {
      try {
        run();
      } catch {
        failures.push(name);
      }
    },
    expect: (actual) => {
      const typeIs = (type) =>
        assert.equal(Array.isArray(actual) ? 'array' : typeof actual, type);
      return {
        to: {
          eql: (expected) => assert.deepEqual(actual, expected),
          match: (pattern) => assert.match(actual, pattern),
          be: {
            a: typeIs,
            an: typeIs,
            oneOf: (values) => assert.ok(values.includes(actual)),
          },
          have: {
            own: { property: (key) => assert.ok(Object.hasOwn(actual, key)) },
          },
        },
      };
    },
    execution: { setNextRequest: (name) => (nextRequest = name) },
  });
  return { failures, nextRequest };
}

assert.deepEqual(await checkAutoAnchor(moveResult), {
  failures: [],
  nextRequest: canonical.get('23').name,
});
for (const body of [
  { lists: [] },
  {
    lists: [
      {
        ...moveRow,
        cards: [],
        wip: { ...moveRow.wip, activeCount: 0, available: 3 },
      },
    ],
  },
]) {
  assert.deepEqual(await checkAutoAnchor(body), {
    failures: ['Contrato MoveResult'],
    nextRequest: null,
  });
}

const flow = new Set();
let next = canonical.get('01').name;
while (next) {
  assert.ok(!flow.has(next) && byName.has(next), next);
  assert.doesNotMatch(next, /\[(?:EXTERNA|PENDIENTE)\]$|^ESC-1[67] ·/);
  flow.add(next);
  next = checks.get(next).next;
}
assert.equal(flow.size, 40);
assert.ok([...available].every((name) => flow.has(name)));
console.log(
  'Postman: 38 EP (24 disponibles, 6 externas, 8 pendientes), 18 escenarios, 40 pasos enlazados; variables, scripts y contrato verificados.',
);
