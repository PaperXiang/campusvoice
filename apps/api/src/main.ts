import 'reflect-metadata';
import multipart from '@fastify/multipart';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

function redactRequestUrl(value?: string): string {
  if (!value) return '';
  return value
    .replace(/\/feedbacks\/claim\/[^/?]+/g, '/feedbacks/claim/[redacted]')
    .replace(/([?&]claimCode=)[^&]+/g, '$1[redacted]');
}
async function bootstrap() {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({
      logger: {
        serializers: {
          req(request: { method?: string; url?: string }) {
            return { method: request.method, url: redactRequestUrl(request.url) };
          },
        },
      },
      bodyLimit: 22 * 1024 * 1024,
      trustProxy: true,
    }),
  );

  const config = app.get(ConfigService);
  // Bridge Fastify plugin declaration merging through Nest's adapter type.
  await app.register(multipart as never, {
    limits: { files: 1, fileSize: 20 * 1024 * 1024 },
  });

  const allowedOrigins = (config.get<string>('CORS_ORIGIN') ?? 'http://localhost:5173')
    .split(',')
    .map((value) => value.trim());

  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
  });
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle('校园反馈墙 API')
    .setDescription('匿名反馈、审核、公开展示与处理进度 API')
    .setVersion('0.1.0')
    .addApiKey({ type: 'apiKey', name: 'x-admin-key', in: 'header' }, 'admin-key')
    .build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, swaggerConfig));

  const port = config.get<number>('PORT') ?? 3000;
  await app.listen(port, '0.0.0.0');
}

void bootstrap();