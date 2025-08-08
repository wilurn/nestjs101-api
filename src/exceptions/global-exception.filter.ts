import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { UserNotFoundException } from './user-not-found.exception';
import { UserEmailConflictException } from './user-email-conflict.exception';
import { InvalidUserDataException } from './invalid-user-data.exception';

interface ErrorResponse {
  success: false;
  error: {
    message: string;
    code: string;
    timestamp: string;
    path: string;
    details?: any;
  };
}

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const requestId = request.headers['x-request-id'] || `req-${Date.now()}`;
    const userAgent = request.headers['user-agent'];
    const clientIp = request.ip || request.connection.remoteAddress;

    let status: HttpStatus;
    let message: string;
    let code: string;
    let details: any;
    let logLevel: 'warn' | 'error' = 'error';

    if (exception instanceof UserNotFoundException) {
      status = HttpStatus.NOT_FOUND;
      message = exception.message;
      code = 'USER_NOT_FOUND';
      logLevel = 'warn'; // Not found is a business logic issue, not a system error

      this.logger.warn(`User not found exception`, {
        requestId,
        method: request.method,
        url: request.url,
        statusCode: status,
        message,
        userAgent,
        clientIp,
        timestamp: new Date().toISOString(),
      });
    } else if (exception instanceof UserEmailConflictException) {
      status = HttpStatus.CONFLICT;
      message = exception.message;
      code = 'USER_EMAIL_CONFLICT';
      logLevel = 'warn'; // Conflict is a business logic issue, not a system error

      this.logger.warn(`User email conflict exception`, {
        requestId,
        method: request.method,
        url: request.url,
        statusCode: status,
        message,
        userAgent,
        clientIp,
        timestamp: new Date().toISOString(),
      });
    } else if (exception instanceof InvalidUserDataException) {
      status = HttpStatus.BAD_REQUEST;
      message = exception.message;
      code = 'INVALID_USER_DATA';
      details = exception.getResponse();
      logLevel = 'warn'; // Validation errors are client issues, not system errors

      this.logger.warn(`Invalid user data exception`, {
        requestId,
        method: request.method,
        url: request.url,
        statusCode: status,
        message,
        details,
        userAgent,
        clientIp,
        timestamp: new Date().toISOString(),
      });
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exceptionResponse = exception.getResponse();

      if (typeof exceptionResponse === 'object' && exceptionResponse !== null) {
        message = (exceptionResponse as any).message || exception.message;
        details = exceptionResponse;
      } else {
        message = exception.message;
      }

      code = this.getErrorCodeFromStatus(status);

      // Determine log level based on status code
      logLevel = status >= 500 ? 'error' : 'warn';

      if (logLevel === 'error') {
        this.logger.error(`HTTP exception - server error`, {
          requestId,
          method: request.method,
          url: request.url,
          statusCode: status,
          message,
          details,
          userAgent,
          clientIp,
          stack: exception.stack,
          timestamp: new Date().toISOString(),
        });
      } else {
        this.logger.warn(`HTTP exception - client error`, {
          requestId,
          method: request.method,
          url: request.url,
          statusCode: status,
          message,
          details,
          userAgent,
          clientIp,
          timestamp: new Date().toISOString(),
        });
      }
    } else {
      // Handle unexpected errors
      status = HttpStatus.INTERNAL_SERVER_ERROR;
      message = 'Internal server error';
      code = 'INTERNAL_SERVER_ERROR';

      // Log unexpected errors with full details for debugging
      this.logger.error(`Unexpected system error`, {
        requestId,
        method: request.method,
        url: request.url,
        statusCode: status,
        message: exception instanceof Error ? exception.message : String(exception),
        stack: exception instanceof Error ? exception.stack : undefined,
        exceptionType: exception?.constructor?.name || typeof exception,
        userAgent,
        clientIp,
        body: request.body,
        query: request.query,
        params: request.params,
        timestamp: new Date().toISOString(),
      });
    }

    const errorResponse: ErrorResponse = {
      success: false,
      error: {
        message,
        code,
        timestamp: new Date().toISOString(),
        path: request.url,
        requestId: requestId as string,
        ...(details && { details }),
      },
    };

    // Additional monitoring log for all errors
    this.logger.log(`Request completed with error`, {
      requestId,
      method: request.method,
      url: request.url,
      statusCode: status,
      responseTime: Date.now() - (request as any).startTime,
      userAgent,
      clientIp,
    });

    response.status(status).json(errorResponse);
  }

  private getErrorCodeFromStatus(status: HttpStatus): string {
    switch (status) {
      case HttpStatus.BAD_REQUEST:
        return 'BAD_REQUEST';
      case HttpStatus.UNAUTHORIZED:
        return 'UNAUTHORIZED';
      case HttpStatus.FORBIDDEN:
        return 'FORBIDDEN';
      case HttpStatus.NOT_FOUND:
        return 'NOT_FOUND';
      case HttpStatus.CONFLICT:
        return 'CONFLICT';
      case HttpStatus.UNPROCESSABLE_ENTITY:
        return 'UNPROCESSABLE_ENTITY';
      case HttpStatus.INTERNAL_SERVER_ERROR:
        return 'INTERNAL_SERVER_ERROR';
      default:
        return 'UNKNOWN_ERROR';
    }
  }
}
