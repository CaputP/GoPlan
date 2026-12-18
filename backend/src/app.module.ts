import { Module } from '@nestjs/common';
import { HealthModule } from './health/health.module';
import { DatabaseModule } from './database/database.module';
import { IdentityModule } from './identity/identity.module';
import { AuthModule } from './auth/auth.module';

@Module({
  imports: [HealthModule, DatabaseModule, IdentityModule, AuthModule],
})
export class AppModule {}
