import { OAuth2Client } from 'google-auth-library';
import type { Certificates } from 'google-auth-library';
import type { GoogleIdentityClaims } from '../identity/identity.repository';

export const GOOGLE_TOKEN_VERIFIER = Symbol('GOOGLE_TOKEN_VERIFIER');

export interface GoogleTokenVerifier {
  verify(idToken: string): Promise<GoogleIdentityClaims>;
}

export class InvalidGoogleToken extends Error {}
export class GoogleVerificationUnavailable extends Error {}

export class DisabledGoogleTokenVerifier implements GoogleTokenVerifier {
  async verify(): Promise<never> {
    throw new GoogleVerificationUnavailable();
  }
}

const clientIdPattern = /^[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/;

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

/**
 * Cryptographic verifier exercised by the test composition. Its Google certificate
 * source will only be wired once the replay protocol is approved and validated.
 */
export class GoogleIdTokenVerifier implements GoogleTokenVerifier {
  private readonly client = new OAuth2Client();

  constructor(
    private readonly webClientId: string,
    private readonly androidClientId?: string,
    private readonly certificates: () => Promise<Certificates> = async () =>
      (await this.client.getFederatedSignonCertsAsync()).certs,
  ) {}

  async verify(idToken: string): Promise<GoogleIdentityClaims> {
    if (!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(idToken)) {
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
        typeof payload.sub !== 'string' ||
        !/^[\x21-\x7E]{1,255}$/.test(payload.sub) ||
        typeof payload.email !== 'string' ||
        payload.email.length > 254 ||
        /\p{Cc}/u.test(payload.email) ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email) ||
        payload.email_verified !== true
      )
        throw new InvalidGoogleToken();

      return {
        subject: payload.sub,
        loginEmail: payload.email,
        emailVerified: true,
        hostedDomain: typeof payload.hd === 'string' ? payload.hd : undefined,
      };
    } catch {
      throw new InvalidGoogleToken();
    }
  }
}
