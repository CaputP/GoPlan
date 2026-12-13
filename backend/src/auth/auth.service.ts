import { Inject, Injectable } from '@nestjs/common';
import type { PoolClient } from 'pg';
import { IdentityRepository } from '../identity/identity.repository';
import {
  idleTimeoutSeconds,
  SessionRepository,
} from '../identity/session.repository';
import { GOOGLE_TOKEN_VERIFIER } from './google-token-verifier';
import type { GoogleTokenVerifier } from './google-token-verifier';

function unstartedVerification() {
  return {
    effectiveStatus: 'not_started',
    activeApproval: null,
    pendingRequest: null,
    lastRejection: null,
  };
}

@Injectable()
export class AuthService {
  constructor(
    @Inject(GOOGLE_TOKEN_VERIFIER) private readonly google: GoogleTokenVerifier,
    @Inject(IdentityRepository) private readonly identities: IdentityRepository,
    @Inject(SessionRepository) private readonly sessions: SessionRepository,
  ) {}

  async exchange(idToken: string) {
    const claims = await this.google.verify(idToken);
    return this.identities.withGoogleAccount(
      claims,
      async (client, userId, status) => {
        if (status !== 'enabled') return undefined;
        const at = new Date();
        const session = await this.sessions.issueForLockedAccount(
          client,
          userId,
          at,
        );
        return {
          accessToken: session.accessToken,
          tokenType: 'Bearer',
          sessionScope: 'normal',
          idleTimeoutSeconds,
          absoluteExpiresAt: session.absoluteExpiresAt.toISOString(),
          me: await this.ownProfile(client, userId, at),
        };
      },
    );
  }

  me(token: string) {
    return this.sessions.withValidSession(token, (client, userId, at) =>
      this.ownProfile(client, userId, at),
    );
  }

  async logout(token: string): Promise<void> {
    await this.sessions.revoke(token);
  }

  private async ownProfile(client: PoolClient, userId: string, at: Date) {
    const profile = await this.identities.readOwnProfile(client, userId);
    const profileComplete = [
      profile.givenNames,
      profile.familyNames,
      profile.loginEmail,
      profile.photoRef,
      profile.universityId,
      profile.career,
      profile.birthDate,
    ].every((field) => Boolean(field?.trim()));
    return {
      id: userId,
      administrativeStatus: 'enabled',
      profileComplete,
      profile,
      verifications: {
        university: unstartedVerification(),
        age: unstartedVerification(),
      },
      capabilities: {
        completeProfile: true,
        requestVerification: profileComplete,
        discoverLimited: profileComplete,
        discoverAuthorized: false,
        socialEligible: false,
        reviewVerifications: false,
        requestDeletion: true,
      },
      serverTime: at.toISOString(),
    };
  }
}
