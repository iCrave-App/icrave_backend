import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/http-exception/http-exception.filter';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.useGlobalFilters(new HttpExceptionFilter());
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true
    })
  );
  app.enableCors();
  app.setGlobalPrefix("api/v1")
  
  // Swagger Documentation
  const config = new DocumentBuilder()
    .setTitle('iCrave Dating App API')
    .setDescription('Complete API documentation for iCrave dating application')
    .setVersion('1.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        name: 'JWT',
        description: 'Enter JWT token',
        in: 'header',
      },
      'JWT-auth'
    )
    .addTag('Auth', 'Authentication endpoints')
    .addTag('Users', 'User management endpoints')
    .addTag('Settings', 'User settings endpoints')
    .addTag('Notifications', 'Notification endpoints')
    .addTag('Chat', 'Chat and messaging endpoints')
    .addTag('Match', 'Matching and dating endpoints')
    .addTag('Admin', 'Admin panel endpoints')
    .addTag('Payments', 'Payment and subscription endpoints')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);
  
  const configService = app.get(ConfigService);
  const port = configService.get('PORT');
  await app.listen(port || 3000);
}
bootstrap();

