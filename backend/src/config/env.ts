import { isIP } from 'node:net';

export interface AppEnvironment {
  nodeEnv: 'development' | 'test' | 'production';
  host: string;
  port: number;
}

export class EnvironmentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EnvironmentError';
  }
}

export function isValidHost(host: string): boolean {
  if (isIP(host) !== 0) return true;
  if (host.length === 0 || host.length > 253 || /\s/.test(host)) return false;
  // A dotted numeric address must be a valid IP, not fall back to DNS.
  if (/^[\d.]+$/.test(host)) return false;

  return host
    .split('.')
    .every((label) => /^[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?$/i.test(label));
}

export function readEnv(env: NodeJS.ProcessEnv): AppEnvironment {
  const nodeEnv = env.NODE_ENV ?? 'development';
  if (
    nodeEnv !== 'development' &&
    nodeEnv !== 'test' &&
    nodeEnv !== 'production'
  ) {
    throw new EnvironmentError(
      'NODE_ENV debe ser development, test o production.',
    );
  }

  const host = env.HOST ?? '127.0.0.1';
  if (!isValidHost(host)) {
    throw new EnvironmentError(
      'HOST debe ser una dirección IP o un nombre DNS válido.',
    );
  }

  const rawPort = env.PORT ?? '3000';
  if (rawPort.length === 0 || /[^0-9]/.test(rawPort)) {
    throw new EnvironmentError(
      'PORT debe ser un entero decimal entre 1 y 65535.',
    );
  }
  const port = Number(rawPort);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new EnvironmentError(
      'PORT debe ser un entero decimal entre 1 y 65535.',
    );
  }

  return { nodeEnv, host, port };
}
