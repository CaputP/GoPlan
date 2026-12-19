import 'reflect-metadata';
import type { INestApplication, NestApplicationOptions } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { readDatabaseEnv } from './database/database.config';
import { createHttpAdapter } from './auth/profile-transport';

export async function createApp(
  options: NestApplicationOptions = {},
): Promise<INestApplication> {
  // Validate the database environment before Nest creates providers or opens sockets.
  readDatabaseEnv(process.env);
  const app = await NestFactory.create(AppModule, createHttpAdapter(), {
    abortOnError: false,
    ...options,
    rawBody: true,
  });

  try {
    await app.init();
    return app;
  } catch (error) {
    await app.close();
    throw error;
  }
}
