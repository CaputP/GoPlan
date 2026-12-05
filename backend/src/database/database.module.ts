import { Module } from '@nestjs/common';
import { DATABASE_CONFIG, readDatabaseEnv } from './database.config';
import { DatabaseService } from './database.service';
import { ReadyController } from './ready.controller';

@Module({
  controllers: [ReadyController],
  providers: [
    {
      provide: DATABASE_CONFIG,
      useFactory: () => readDatabaseEnv(process.env),
    },
    DatabaseService,
  ],
  exports: [DatabaseService],
})
export class DatabaseModule {}
