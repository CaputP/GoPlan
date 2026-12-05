const test = require('node:test');
const assert = require('node:assert/strict');
const { readDatabaseEnv } = require('../../dist/database/database.config.js');

const valid = Object.freeze({
  DB_HOST: 'localhost',
  DB_PORT: '5432',
  DB_NAME: 'goplan_test',
  DB_USER: 'goplan_app',
  DB_PASSWORD: 'fictional-test-password',
});

test('database configuration is optional only when all DB variables are absent', () => {
  assert.equal(readDatabaseEnv(Object.freeze({})), undefined);
  assert.equal(readDatabaseEnv({ NODE_ENV: 'development' }), undefined);
  assert.equal(readDatabaseEnv({ NODE_ENV: 'test' }), undefined);
});

test('production requires database configuration even when no DB variables are set', () => {
  assert.throws(() => readDatabaseEnv({ NODE_ENV: 'production' }), /DB_HOST/);
});

test('production accepts complete database configuration', () => {
  assert.deepEqual(
    readDatabaseEnv({ ...valid, NODE_ENV: 'production' }),
    readDatabaseEnv(valid),
  );
});

test('complete database configuration maps to the pool contract without mutating input', () => {
  assert.deepEqual(readDatabaseEnv(valid), {
    host: 'localhost',
    port: 5432,
    name: 'goplan_test',
    user: 'goplan_app',
    password: 'fictional-test-password',
  });
});

test('password whitespace is preserved when the password is not blank', () => {
  const password = ' fictional-password-with-spaces ';
  assert.equal(
    readDatabaseEnv({ ...valid, DB_PASSWORD: password }).password,
    password,
  );
});

for (const key of ['DB_NAME', 'DB_USER', 'DB_PASSWORD']) {
  test(`${key} rejects whitespace-only and NUL-containing strings`, () => {
    assert.throws(() => readDatabaseEnv({ ...valid, [key]: '   ' }));
    assert.throws(() =>
      readDatabaseEnv({ ...valid, [key]: 'fictional\u0000value' }),
    );
  });
}

for (const key of Object.keys(valid)) {
  test(`partial database configuration rejects missing ${key}`, () => {
    const input = { ...valid };
    delete input[key];
    assert.throws(() => readDatabaseEnv(input), new RegExp(key));
    assert.throws(
      () => readDatabaseEnv({ ...input, NODE_ENV: 'production' }),
      new RegExp(key),
    );
  });
  test(`database configuration rejects empty ${key}`, () => {
    assert.throws(() => readDatabaseEnv({ ...valid, [key]: '' }));
  });
  test(`${key} alone cannot silently disable database configuration`, () => {
    assert.throws(() => readDatabaseEnv({ [key]: valid[key] }));
  });
}

for (const [input, expected] of [
  ['1', 1],
  ['5432', 5432],
  ['65535', 65535],
]) {
  test(`database port accepts decimal boundary ${input}`, () => {
    assert.equal(readDatabaseEnv({ ...valid, DB_PORT: input }).port, expected);
  });
}

for (const input of [
  '0',
  '65536',
  '-1',
  '+5432',
  '5432.0',
  '5e3',
  '0x1538',
  ' 5432',
  '5432 ',
  '5432abc',
  'NaN',
  'Infinity',
  '999999999999999999999',
]) {
  test(`database port rejects ${JSON.stringify(input)}`, () => {
    assert.throws(() => readDatabaseEnv({ ...valid, DB_PORT: input }));
  });
}

test('database errors name the invalid setting without exposing configuration values', () => {
  const input = {
    DB_HOST: 'private-db.qa.example',
    DB_PORT: 'invalid-port-marker',
    DB_NAME: 'private_database_marker',
    DB_USER: 'private_user_marker',
    DB_PASSWORD: 'fictional-password-do-not-log-marker',
  };
  assert.throws(
    () => readDatabaseEnv(input),
    (error) => {
      assert.match(error.message, /DB_PORT/);
      for (const value of Object.values(input)) {
        assert.equal(
          error.message.includes(value),
          false,
          'Configuration values must not appear in errors',
        );
      }
      return true;
    },
  );
});
