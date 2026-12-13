import { createHash } from 'node:crypto';

export function isGoogleProof(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^[A-Za-z0-9_-]{43}$/.test(value) &&
    Buffer.from(value, 'base64url').toString('base64url') === value
  );
}

export function digest(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest();
}
