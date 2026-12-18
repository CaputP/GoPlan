import { OAuth2Client } from 'google-auth-library';
import type { Certificates } from 'google-auth-library';
import type { GoogleIdentityClaims } from '../identity/identity.repository';
import { validGoogleProfileName } from '../identity/profile-validation';
import { isGoogleProof } from './google-proof';
import { validGooglePhotoUrl } from './profile-photo';

export const GOOGLE_TOKEN_VERIFIER = Symbol('GOOGLE_TOKEN_VERIFIER');

interface VerifiedGoogleClaims extends GoogleIdentityClaims {
  nonce: string;
}

export interface GoogleTokenVerifier {
  readonly enabled: boolean;
  verify(idToken: string): Promise<VerifiedGoogleClaims>;
}

export class GoogleAuthDisabled extends Error {}
export class InvalidGoogleToken extends Error {}
export class GoogleVerificationUnavailable extends Error {}

export class DisabledGoogleTokenVerifier implements GoogleTokenVerifier {
  readonly enabled = false;

  async verify(): Promise<never> {
    throw new GoogleAuthDisabled();
  }
}

const clientIdPattern = /^[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/;

function isGoogleSubject(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= 255 &&
    !/[^\x21-\x7E]/.test(value)
  );
}

export function readGoogleOAuthEnv(env: NodeJS.ProcessEnv) {
  const webClientId = env.GOOGLE_OAUTH_WEB_CLIENT_ID || undefined;
  const androidClientId = env.GOOGLE_OAUTH_ANDROID_CLIENT_ID || undefined;
  if (webClientId && !clientIdPattern.test(webClientId)) {
    throw new Error('GOOGLE_OAUTH_WEB_CLIENT_ID no es un Client ID válido.');
  }
  if (
    androidClientId &&
    (!webClientId || !clientIdPattern.test(androidClientId))
  ) {
    throw new Error(
      'GOOGLE_OAUTH_ANDROID_CLIENT_ID requiere un Client ID válido y un cliente web.',
    );
  }
  return { webClientId, androidClientId };
}

export function createGoogleTokenVerifier(
  env: NodeJS.ProcessEnv,
): GoogleTokenVerifier {
  const { webClientId, androidClientId } = readGoogleOAuthEnv(env);
  if (
    env.GOOGLE_OAUTH_ENABLED !== 'true' ||
    env.NODE_ENV !== 'development' ||
    (env.HOST !== '127.0.0.1' && env.HOST !== '::1') ||
    env.CI !== undefined ||
    env.GITHUB_ACTIONS !== undefined ||
    !webClientId ||
    !androidClientId
  ) {
    return new DisabledGoogleTokenVerifier();
  }

  const subjects = env.GOOGLE_OAUTH_ALLOWED_SUBJECTS?.split(',').map(
    (subject) => subject.trim(),
  );
  if (
    !subjects?.length ||
    subjects.some((subject) => !isGoogleSubject(subject))
  ) {
    return new DisabledGoogleTokenVerifier();
  }

  return new GoogleIdTokenVerifier(
    webClientId,
    androidClientId,
    undefined,
    new Set(subjects),
  );
}

export class GoogleIdTokenVerifier implements GoogleTokenVerifier {
  readonly enabled = true;
  private readonly client = new OAuth2Client();

  constructor(
    private readonly webClientId: string,
    private readonly androidClientId?: string,
    private readonly certificates: () => Promise<Certificates> = async () =>
      (await this.client.getFederatedSignonCertsAsync()).certs,
    private readonly allowedSubjects?: ReadonlySet<string>,
  ) {}

  async verify(idToken: string): Promise<VerifiedGoogleClaims> {
    if (
      idToken !== idToken.trim() ||
      !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(idToken)
    ) {
      throw new InvalidGoogleToken();
    }
    try {
      const header = JSON.parse(
        Buffer.from(idToken.split('.')[0], 'base64url').toString('utf8'),
      );
      if (
        header?.alg !== 'RS256' ||
        typeof header.kid !== 'string' ||
        !header.kid
      ) {
        throw new InvalidGoogleToken();
      }
    } catch {
      throw new InvalidGoogleToken();
    }
    let certificates: Certificates;
    try {
      certificates = await this.certificates();
    } catch {
      throw new GoogleVerificationUnavailable();
    }
    try {
      const ticket = await this.client.verifySignedJwtWithCertsAsync(
        idToken,
        certificates,
        this.webClientId,
        ['accounts.google.com', 'https://accounts.google.com'],
      );
      const payload = ticket.getPayload();
      if (
        !payload ||
        payload.aud !== this.webClientId ||
        typeof payload.exp !== 'number' ||
        payload.exp <= Date.now() / 1000 ||
        (payload.azp !== undefined &&
          payload.azp !== this.webClientId &&
          payload.azp !== this.androidClientId) ||
        !isGoogleSubject(payload.sub) ||
        (this.allowedSubjects && !this.allowedSubjects.has(payload.sub)) ||
        !isGoogleProof(payload.nonce) ||
        typeof payload.email !== 'string' ||
        payload.email.length > 254 ||
        /\p{Cc}/u.test(payload.email) ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email) ||
        payload.email_verified !== true
      )
        throw new InvalidGoogleToken();

      const photoUrl = validGooglePhotoUrl(payload.picture);
      const givenNames = validGoogleProfileName(payload.given_name);
      const familyNames = validGoogleProfileName(payload.family_name);
      return {
        nonce: payload.nonce,
        subject: payload.sub,
        loginEmail: payload.email,
        emailVerified: true,
        hostedDomain: typeof payload.hd === 'string' ? payload.hd : undefined,
        ...(photoUrl ? { photoUrl } : {}),
        ...(givenNames ? { givenNames } : {}),
        ...(familyNames ? { familyNames } : {}),
      };
    } catch {
      throw new InvalidGoogleToken();
    }
  }
}
