import { NestFactory } from '@nestjs/core';
import { Logger, ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { docsAuth } from './core/docs-auth';
import { allowedOrigins, env } from './core/env';
import { AppLogger, logRequests, numberRequests, REQUEST_ID_HEADER, startReporting } from './core/monitoring';
import { refuseOtherWebsites } from './core/origin';

async function bootstrap() {
  await startReporting();
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    // Webhooks are signed over the exact bytes.
    rawBody: true,
    logger: new AppLogger(),
  });
  // When the host stops this server, open requests and jobs may still finish.
  app.enableShutdownHooks();

  app.use(numberRequests, logRequests);
  // Before the rest, so that nothing else runs for them.
  app.use(refuseOtherWebsites);
  // A push to GitHub with many commits is bigger than the default of 100 KB.
  app.useBodyParser('json', { limit: '2mb' });
  app.useBodyParser('urlencoded', { limit: '2mb', extended: true });

  // Only a proxy on a private address (Nginx) may say who the client is.
  app.set('trust proxy', 'loopback, linklocal, uniquelocal');

  app.use(helmet());
  app.use(cookieParser());
  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
    // So that the website can show it.
    exposedHeaders: [REQUEST_ID_HEADER],
  });

  app.setGlobalPrefix('api/v1');

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  if (env.API_DOCS_PASSWORD) {
    app.use(['/api/docs', '/api/docs-json', '/api/docs-yaml'], docsAuth(env.API_DOCS_PASSWORD));
  }
  if (env.API_DOCS_PASSWORD || env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('Three Bugs Workspace API')
      .setDescription('Modular Monolith REST API for Three Bugs Workspace Platform')
      .setVersion('1.0')
      .addBearerAuth()
      .build();

    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document);
  }

  const port = env.PORT;
  await app.listen(port);
  Logger.log(`API Server running on http://localhost:${port}/api/v1`, 'Bootstrap');
}

bootstrap();
