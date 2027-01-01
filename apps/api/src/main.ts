import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configureApp } from './app.js';
import { settings } from './config.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bodyParser: false, abortOnError: false });
  configureApp(app);
  app.enableShutdownHooks();
  const config = settings();
  await app.listen(config.port, config.host);
}
bootstrap().catch(() => {
  console.error('ViVu API could not start. Check configuration and database availability.');
  process.exitCode = 1;
});
