import 'reflect-metadata';
import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { allowedCorsOrigins } from './common/cors';
import { SanitizedExceptionFilter } from './common/http-exception.filter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Security headers (HSTS, nosniff, frameguard, etc.) and hide "X-Powered-By".
  app.use(helmet());

  // Only the configured console origins may call the API from a browser.
  app.enableCors({ origin: allowedCorsOrigins(), methods: ['GET', 'POST'] });

  // Strip unknown properties, reject invalid types, and coerce DTO primitives.
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new SanitizedExceptionFilter());
  app.enableShutdownHooks();

  const port = Number(process.env.PORT || 4003);
  await app.listen(port, '0.0.0.0');
  new Logger('Bootstrap').log('ShiftQuota NestJS + Socket.IO API listening on port ' + port);
}

bootstrap();
