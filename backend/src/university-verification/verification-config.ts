export const UNIVERSITY_VERIFICATION_CONFIG = Symbol(
  'UNIVERSITY_VERIFICATION_CONFIG',
);

export interface UniversityVerificationConfig {
  enabled: boolean;
  hmacKey: Buffer | null;
}

export function syntheticVerificationAllowed(env: NodeJS.ProcessEnv): boolean {
  return (
    (env.NODE_ENV ?? 'development') === 'development' || env.NODE_ENV === 'test'
  );
}

export function createUniversityVerificationConfig(
  env: NodeJS.ProcessEnv,
): UniversityVerificationConfig {
  const key = env.UNIVERSITY_OTP_HMAC_KEY;
  const enabled = syntheticVerificationAllowed(env);
  return {
    enabled,
    hmacKey:
      enabled &&
      typeof key === 'string' &&
      /^[0-9a-f]{64}$/i.test(key) &&
      !/^0{64}$/.test(key)
        ? Buffer.from(key, 'hex')
        : null,
  };
}
