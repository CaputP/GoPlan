import 'reflect-metadata';
import type { INestApplication, NestApplicationOptions } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NodeAdapter } from '@nestjs/platform-node';
import { AppModule } from './app.module';
import { readDatabaseEnv } from './database/database.config';

export async function createApp(
  options: NestApplicationOptions = {},
): Promise<INestApplication> {
  // Validate the database environment before Nest creates providers or opens sockets.
  readDatabaseEnv(process.env);
  const app = await NestFactory.create(AppModule, new NodeAdapter(), {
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
