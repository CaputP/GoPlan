import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';

export function normalizeInstitutionalEmail(value: unknown) {
  if (typeof value !== 'string' || value.length > 254 || value.trim() !== value)
    return undefined;
  const parts = value.split('@');
  if (parts.length !== 2) return undefined;
  const [local, rawDomain] = parts;
  const domain = rawDomain.toLowerCase();
  if (
    local.length < 1 ||
    local.length > 64 ||
    !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/i.test(local) ||
    local.startsWith('.') ||
    local.endsWith('.') ||
    local.includes('..') ||
    domain.length > 253 ||
    !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(
      domain,
    )
  )
    return undefined;
  // The synthetic catalog explicitly uses ASCII case-insensitive mailboxes.
  // Do not strip plus-tags, dots, or infer alias rules for real institutions.
  return {
    email: `${local}@${domain}`,
    key: `${local.toLowerCase()}@${domain}`,
    domain,
  };
}

export function generateUniversityCode(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, '0');
}

export function universityCodeDigest(
  key: Buffer,
  id: string,
  code: string,
): Buffer {
  return createHmac('sha256', key)
    .update(`goplan:university:otp:v1\0${id}\0${code}`)
    .digest();
}

export function matchesUniversityCode(
  key: Buffer,
  id: string,
  code: string,
  digest: Buffer,
): boolean {
  const expected = universityCodeDigest(key, id, code);
  return digest.length === expected.length && timingSafeEqual(digest, expected);
}

export function rateDigest(
  key: Buffer,
  scope: 'account' | 'email' | 'origin',
  value: string,
): Buffer {
  return createHmac('sha256', key)
    .update(`goplan:university:rate:v1\0${scope}\0${value}`)
    .digest();
}
