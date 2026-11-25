import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configureApp } from './app.js';
import { settings } from './config.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bodyParser: false, abortOnError: false });
  configureApp(app);
  app.enableShutdownHooks();
  await app.listen(settings().port, '127.0.0.1');
}
bootstrap().catch(() => {
  console.error('ViVu API could not start. Check configuration and database availability.');
  process.exitCode = 1;
});
