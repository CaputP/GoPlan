import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { DatabaseModule } from '../database/database.module';
import { IdentityModule } from '../identity/identity.module';
import { UniversityVerificationModule } from '../university-verification/university-verification.module';
import { AuthController, AuthTransportFilter } from './auth.controller';
import { AuthService } from './auth.service';
import { GoogleChallengeRepository } from './google-challenge.repository';
import {
  createGoogleTokenVerifier,
  GOOGLE_TOKEN_VERIFIER,
} from './google-token-verifier';

@Module({
  imports: [DatabaseModule, IdentityModule, UniversityVerificationModule],
  controllers: [AuthController],
  providers: [
    AuthService,
    GoogleChallengeRepository,
    { provide: APP_FILTER, useClass: AuthTransportFilter },
    {
      provide: GOOGLE_TOKEN_VERIFIER,
      useFactory: () => createGoogleTokenVerifier(process.env),
    },
  ],
})
export class AuthModule {}
