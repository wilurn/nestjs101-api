import { NestFactory } from '@nestjs/core';
import { ValidationPipe, BadRequestException } from '@nestjs/common';
import { AppModule } from './app.module';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { GlobalExceptionFilter } from './exceptions';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Configure global validation pipe with comprehensive options
  app.useGlobalPipes(
    new ValidationPipe({
      // Security options
      whitelist: true, // Strip properties that don't have decorators
      forbidNonWhitelisted: true, // Throw error if non-whitelisted properties are present
      
      // Transformation options
      transform: true, // Automatically transform payloads to DTO instances
      transformOptions: {
        enableImplicitConversion: true, // Enable automatic type conversion
      },
      
      // Error handling options
      disableErrorMessages: false, // Enable detailed error messages
      validationError: {
        target: false, // Don't expose the target object in error messages
        value: false, // Don't expose the value in error messages
      },
      
      // Additional validation options
      skipMissingProperties: false, // Validate all properties, including undefined ones
      skipNullProperties: false, // Validate null properties
      skipUndefinedProperties: false, // Validate undefined properties
      
      // Custom error message formatting
      exceptionFactory: (errors) => {
        const formattedErrors = errors.map((error) => ({
          property: error.property,
          value: error.value,
          constraints: error.constraints,
          children: error.children && error.children.length > 0 ? error.children : undefined,
        }));
        
        return new BadRequestException({
          message: 'Validation failed',
          errors: formattedErrors,
          statusCode: 400,
        });
      },
    }),
  );

  // Configure global exception filter
  app.useGlobalFilters(new GlobalExceptionFilter());

  // Configure global logging interceptor
  app.useGlobalInterceptors(new LoggingInterceptor());

  // Configure comprehensive Swagger documentation
  const config = new DocumentBuilder()
    .setTitle('User Management System API')
    .setDescription(
      'A comprehensive RESTful API for managing users with full CRUD operations. ' +
        'This API provides endpoints for creating, reading, updating, and deleting user records ' +
        'with proper validation, error handling, and response formatting. ' +
        'Built with NestJS, Prisma ORM, and PostgreSQL database.',
    )
    .setVersion('1.0.0')
    .addTag('users', 'User management operations')
    .setContact(
      'API Support',
      'https://example.com/support',
      'support@example.com',
    )
    .setLicense('MIT License', 'https://opensource.org/licenses/MIT')
    .addServer('http://localhost:3000', 'Development server')
    .addServer('https://api.example.com', 'Production server')
    .setExternalDoc('API Documentation', 'https://docs.example.com/api')
    .build();

  // Create comprehensive Swagger document
  const document = SwaggerModule.createDocument(app, config, {
    operationIdFactory: (controllerKey: string, methodKey: string) =>
      `${controllerKey}_${methodKey}`,
  });

  // Setup Swagger UI with enhanced configuration
  SwaggerModule.setup('api', app, document, {
    swaggerOptions: {
      persistAuthorization: true,
      displayRequestDuration: true,
      docExpansion: 'list',
      filter: true,
      showRequestHeaders: true,
      tryItOutEnabled: true,
    },
    customSiteTitle: 'User Management API Documentation',
    customfavIcon: '/favicon.ico',
    customJs: [
      'https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/4.15.5/swagger-ui-bundle.min.js',
      'https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/4.15.5/swagger-ui-standalone-preset.min.js',
    ],
    customCssUrl: [
      'https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/4.15.5/swagger-ui.min.css',
    ],
  });

  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
