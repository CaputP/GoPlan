const test = require('node:test');
const assert = require('node:assert/strict');
const { readEnv } = require('../../dist/config/env.js');

test('readEnv supplies local development defaults without changing its input', () => {
  const input = Object.freeze({});
  assert.deepEqual(readEnv(input), {
    nodeEnv: 'development',
    host: '127.0.0.1',
    port: 3000,
  });
  assert.deepEqual(input, {});
});

for (const nodeEnv of ['development', 'test', 'production']) {
  test(`readEnv accepts NODE_ENV=${nodeEnv}`, () => {
    assert.equal(readEnv({ NODE_ENV: nodeEnv }).nodeEnv, nodeEnv);
  });
}

for (const nodeEnv of ['', 'dev', 'prod', 'staging', 'Production', ' test ']) {
  test(`readEnv rejects unsupported NODE_ENV ${JSON.stringify(nodeEnv)}`, () => {
    assert.throws(() => readEnv({ NODE_ENV: nodeEnv }));
  });
}

for (const [input, expected] of [
  ['1', 1],
  ['3000', 3000],
  ['65535', 65535],
]) {
  test(`readEnv accepts decimal PORT=${input}`, () => {
    assert.equal(readEnv({ PORT: input }).port, expected);
  });
}

for (const port of [
  '',
  '0',
  '65536',
  '-1',
  '+3000',
  '3.5',
  '3000.0',
  '3e3',
  '0xBB8',
  ' 3000',
  '3000 ',
  '3000abc',
  'NaN',
  'Infinity',
  '999999999999999999999',
]) {
  test(`readEnv rejects invalid PORT ${JSON.stringify(port)}`, () => {
    assert.throws(() => readEnv({ PORT: port }));
  });
}

for (const host of [
  '127.0.0.1',
  '0.0.0.0',
  '::1',
  '2001:db8::1',
  'localhost',
  'api.goplan.test',
  'api-01.goplan.test',
]) {
  test(`readEnv accepts IP or DNS HOST=${host}`, () => {
    assert.equal(readEnv({ HOST: host }).host, host);
  });
}

for (const host of [
  '',
  ' ',
  ' localhost',
  'localhost ',
  'https://localhost',
  'localhost:3000',
  '999.1.1.1',
  '[::1]',
  'api/path',
  'bad_host',
  '-api.test',
  'api-.test',
  'api..test',
  'api@host',
  'a'.repeat(64) + '.test',
  Array(5).fill('a'.repeat(63)).join('.'),
]) {
  test(`readEnv rejects invalid HOST ${JSON.stringify(host)}`, () => {
    assert.throws(() => readEnv({ HOST: host }));
  });
}

test('readEnv preserves all explicitly selected settings', () => {
  const input = Object.freeze({
    NODE_ENV: 'test',
    HOST: 'localhost',
    PORT: '4321',
  });
  assert.deepEqual(readEnv(input), {
    nodeEnv: 'test',
    host: 'localhost',
    port: 4321,
  });
});
