import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { Request, Response } from 'express';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger(LoggingInterceptor.name);

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const ctx = context.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();

    const requestId = request.headers['x-request-id'] || `req-${Date.now()}`;
    const startTime = Date.now();
    const userAgent = request.headers['user-agent'];
    const clientIp = request.ip || request.connection.remoteAddress;

    // Store start time for response time calculation
    (request as any).startTime = startTime;

    // Log incoming request
    this.logger.log(`Incoming request`, {
      requestId,
      method: request.method,
      url: request.url,
      userAgent,
      clientIp,
      contentType: request.headers['content-type'],
      contentLength: request.headers['content-length'],
      query: Object.keys(request.query).length > 0 ? request.query : undefined,
      params: Object.keys(request.params).length > 0 ? request.params : undefined,
      // Only log body for non-sensitive operations and limit size
      body: this.shouldLogBody(request) ? this.sanitizeBody(request.body) : undefined,
      timestamp: new Date().toISOString(),
    });

    return next.handle().pipe(
      tap({
        next: (data) => {
          const responseTime = Date.now() - startTime;
          
          // Log successful response
          this.logger.log(`Request completed successfully`, {
            requestId,
            method: request.method,
            url: request.url,
            statusCode: response.statusCode,
            responseTime,
            userAgent,
            clientIp,
            responseSize: JSON.stringify(data).length,
            timestamp: new Date().toISOString(),
          });
        },
        error: (error) => {
          const responseTime = Date.now() - startTime;
          
          // Log error response (detailed error logging is handled by GlobalExceptionFilter)
          this.logger.warn(`Request completed with error`, {
            requestId,
            method: request.method,
            url: request.url,
            responseTime,
            userAgent,
            clientIp,
            errorType: error?.constructor?.name || 'Unknown',
            timestamp: new Date().toISOString(),
          });
        },
      }),
    );
  }

  private shouldLogBody(request: Request): boolean {
    // Don't log body for GET requests or sensitive endpoints
    if (request.method === 'GET') {
      return false;
    }

    // Don't log body if it's too large (> 1KB)
    const contentLength = parseInt(request.headers['content-length'] || '0', 10);
    if (contentLength > 1024) {
      return false;
    }

    // Don't log body for file uploads
    const contentType = request.headers['content-type'] || '';
    if (contentType.includes('multipart/form-data') || contentType.includes('application/octet-stream')) {
      return false;
    }

    return true;
  }

  private sanitizeBody(body: any): any {
    if (!body || typeof body !== 'object') {
      return body;
    }

    // Create a copy to avoid modifying the original
    const sanitized = { ...body };

    // Remove or mask sensitive fields
    const sensitiveFields = ['password', 'token', 'secret', 'key', 'auth'];
    
    for (const field of sensitiveFields) {
      if (sanitized[field]) {
        sanitized[field] = '[REDACTED]';
      }
    }

    // Truncate long string values
    Object.keys(sanitized).forEach(key => {
      if (typeof sanitized[key] === 'string' && sanitized[key].length > 100) {
        sanitized[key] = sanitized[key].substring(0, 100) + '...[TRUNCATED]';
      }
    });

    return sanitized;
  }
}