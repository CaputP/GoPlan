import { Inject, Injectable } from '@nestjs/common';
import type { PoolClient } from 'pg';
import { UniversityVerificationService } from '../university-verification/university-verification.service';
import { IdentityRepository } from '../identity/identity.repository';
import {
  idleTimeoutSeconds,
  SessionRepository,
} from '../identity/session.repository';
import { GoogleChallengeRepository } from './google-challenge.repository';
import { isGoogleProof } from './google-proof';
import {
  GOOGLE_TOKEN_VERIFIER,
  GoogleAuthDisabled,
  InvalidGoogleToken,
} from './google-token-verifier';
import type { GoogleTokenVerifier } from './google-token-verifier';
import {
  ProfilePhotoConflict,
  ProfilePhotoNotFound,
  isProfileComplete,
} from '../identity/profile-validation';
import type {
  ProfileChanges,
  UniversityPage,
} from '../identity/profile-validation';
import {
  fetchGoogleProfilePhoto,
  normalizeProfilePhoto,
} from './profile-photo';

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
    @Inject(GoogleChallengeRepository)
    private readonly challenges: GoogleChallengeRepository,
    @Inject(UniversityVerificationService)
    private readonly verification: UniversityVerificationService,
  ) {}

  async challenge(verifierDigest: string, source: string) {
    if (!this.google.enabled) throw new GoogleAuthDisabled();
    await this.challenges.checkRateLimit('issue', source);
    return this.challenges.issue(verifierDigest);
  }

  async exchange(idToken: string, verifier: string, source: string) {
    if (!this.google.enabled) throw new GoogleAuthDisabled();
    await this.challenges.checkRateLimit('exchange', source);
    if (!isGoogleProof(verifier)) throw new InvalidGoogleToken();
    const claims = await this.google.verify(idToken);
    const result = await this.identities.withGoogleAccount(
      claims,
      async (client, userId, status) => {
        if (status !== 'enabled') return null;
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
      (client) => this.challenges.consume(client, claims.nonce, verifier),
    );
    if (result === undefined) throw new InvalidGoogleToken();
    return result;
  }

  me(token: string) {
    return this.sessions.withValidSession(token, (client, userId, at) =>
      this.ownProfile(client, userId, at),
    );
  }

  patchProfile(token: string, changes: ProfileChanges) {
    return this.sessions.withValidSession(token, async (client, userId, at) => {
      const previousUniversity =
        changes.universityId !== undefined
          ? (await this.identities.readOwnProfile(client, userId)).universityId
          : undefined;
      await this.identities.patchOwnProfile(client, userId, changes);
      if (
        changes.universityId !== undefined &&
        previousUniversity !== changes.universityId
      ) {
        await this.verification.invalidateForProfileChange(client, userId, at);
      }
      return this.ownProfile(client, userId, at);
    });
  }

  universities(token: string, page: UniversityPage) {
    return this.sessions.withValidSession(token, (client) =>
      this.identities.listUniversities(client, page),
    );
  }

  private photoSnapshot(token: string) {
    return this.sessions.withValidSession(
      token,
      async (client, userId) => {
        const profile = await this.identities.readOwnProfile(client, userId);
        const candidate = await this.identities.googlePhotoCandidate(
          client,
          userId,
        );
        return { userId, photoRef: profile.photoRef, candidate };
      },
      undefined,
      { touch: false },
    );
  }

  async uploadPhoto(token: string, image: Buffer, contentType: string) {
    const original = await this.photoSnapshot(token);
    if (!original) return undefined;
    const normalized = await normalizeProfilePhoto(image, contentType);
    return this.updatePhoto(token, original, normalized, 'custom');
  }

  async useGooglePhoto(token: string) {
    const original = await this.photoSnapshot(token);
    if (!original) return undefined;
    if (!original.candidate) throw new ProfilePhotoNotFound();
    const normalized = await fetchGoogleProfilePhoto(original.candidate);
    return this.updatePhoto(token, original, normalized, 'google');
  }

  private updatePhoto(
    token: string,
    original: { userId: string; photoRef: string | null; candidate?: string },
    bytes: Buffer,
    source: 'google' | 'custom',
  ) {
    // Image decoding and provider I/O are outside the transaction. Check the
    // same session, account and selected reference again before mutating it.
    return this.sessions.withValidSession(token, async (client, userId, at) => {
      const profile = await this.identities.readOwnProfile(client, userId);
      if (
        userId !== original.userId ||
        profile.photoRef !== original.photoRef ||
        (source === 'google' &&
          (await this.identities.googlePhotoCandidate(client, userId)) !==
            original.candidate)
      )
        throw new ProfilePhotoConflict();
      await this.identities.replaceOwnPhoto(client, userId, bytes, source);
      return this.ownProfile(client, userId, at);
    });
  }

  readPhoto(token: string) {
    return this.sessions.withValidSession(token, async (client, userId) => {
      const photo = await this.identities.readOwnPhoto(client, userId);
      if (!photo) throw new ProfilePhotoNotFound();
      return photo;
    });
  }

  async logout(token: string): Promise<void> {
    await this.sessions.revoke(token);
  }

  private async ownProfile(client: PoolClient, userId: string, at: Date) {
    const { googlePhotoAvailable, universityEnabled, ...profile } =
      await this.identities.readOwnProfile(client, userId);
    const profileComplete = isProfileComplete(
      { ...profile, universityEnabled },
      at,
    );
    return {
      id: userId,
      administrativeStatus: 'enabled',
      profileComplete,
      googlePhotoAvailable,
      profile,
      verifications: {
        university: await this.verification.summaryForAccount(
          client,
          userId,
          at,
        ),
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
