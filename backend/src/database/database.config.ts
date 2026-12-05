import { EnvironmentError, isValidHost } from '../config/env';

export interface DatabaseEnvironment {
  host: string;
  port: number;
  name: string;
  user: string;
  password: string;
}

export const DATABASE_CONFIG = Symbol('DATABASE_CONFIG');

function required(env: NodeJS.ProcessEnv, key: string): string {
  const value = env[key];
  if (
    value === undefined ||
    value.trim().length === 0 ||
    value.includes('\0')
  ) {
    throw new EnvironmentError(`${key} debe estar definida y no estar vacía.`);
  }
  return value;
}

export function readDatabaseEnv(
  env: NodeJS.ProcessEnv,
): DatabaseEnvironment | undefined {
  const configured = Object.keys(env).some(
    (key) => key.startsWith('DB_') && env[key] !== undefined,
  );
  if (!configured && env.NODE_ENV !== 'production') return undefined;

  const host = required(env, 'DB_HOST');
  if (!isValidHost(host)) {
    throw new EnvironmentError(
      'DB_HOST debe ser una dirección IP o un nombre DNS válido.',
    );
  }

  const rawPort = required(env, 'DB_PORT');
  const port = Number(rawPort);
  if (
    /[^0-9]/.test(rawPort) ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535
  ) {
    throw new EnvironmentError(
      'DB_PORT debe ser un entero decimal entre 1 y 65535.',
    );
  }

  return {
    host,
    port,
    name: required(env, 'DB_NAME'),
    user: required(env, 'DB_USER'),
    password: required(env, 'DB_PASSWORD'),
  };
}
