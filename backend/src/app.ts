import 'reflect-metadata';
import type { INestApplication, NestApplicationOptions } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NodeAdapter } from '@nestjs/platform-node';
import { AppModule } from './app.module';

export async function createApp(
  options: NestApplicationOptions = {},
): Promise<INestApplication> {
  const app = await NestFactory.create(AppModule, new NodeAdapter(), {
    abortOnError: false,
    ...options,
  });

  try {
    await app.init();
    return app;
  } catch (error) {
    await app.close();
    throw error;
  }
}
