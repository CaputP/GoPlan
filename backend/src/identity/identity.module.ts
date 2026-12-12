import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { IdentityStore } from './identity-store';
import { IdentityRepository } from './identity.repository';
import { SessionRepository } from './session.repository';

@Module({
  imports: [DatabaseModule],
  providers: [IdentityStore, IdentityRepository, SessionRepository],
  exports: [IdentityRepository, SessionRepository],
})
export class IdentityModule {}
