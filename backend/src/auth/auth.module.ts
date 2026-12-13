import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { IdentityModule } from '../identity/identity.module';
import { AuthController, AuthTransportFilter } from './auth.controller';
import { AuthService } from './auth.service';
import {
  DisabledGoogleTokenVerifier,
  GOOGLE_TOKEN_VERIFIER,
  readGoogleOAuthEnv,
} from './google-token-verifier';

@Module({
  imports: [IdentityModule],
  controllers: [AuthController],
  providers: [
    AuthService,
    { provide: APP_FILTER, useClass: AuthTransportFilter },
    {
      provide: GOOGLE_TOKEN_VERIFIER,
      useFactory: () => {
        readGoogleOAuthEnv(process.env);
        return new DisabledGoogleTokenVerifier();
      },
    },
  ],
})
export class AuthModule {}
