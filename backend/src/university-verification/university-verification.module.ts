import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { IdentityModule } from '../identity/identity.module';
import { UniversityVerificationService } from './university-verification.service';
import {
  createUniversityVerificationConfig,
  UNIVERSITY_VERIFICATION_CONFIG,
} from './verification-config';
import {
  createUniversityMailer,
  UNIVERSITY_MAILER,
} from './verification-mailer';

@Module({
  imports: [DatabaseModule, IdentityModule],
  providers: [
    UniversityVerificationService,
    {
      provide: UNIVERSITY_VERIFICATION_CONFIG,
      useFactory: () => createUniversityVerificationConfig(process.env),
    },
    {
      provide: UNIVERSITY_MAILER,
      useFactory: () => createUniversityMailer(process.env),
    },
  ],
  exports: [UniversityVerificationService],
})
export class UniversityVerificationModule {}
