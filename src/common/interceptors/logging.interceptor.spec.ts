import { Test, TestingModule } from '@nestjs/testing';
import { ExecutionContext, CallHandler, Logger } from '@nestjs/common';
import { LoggingInterceptor } from './logging.interceptor';
import { of, throwError } from 'rxjs';

describe('LoggingInterceptor', () => {
  let interceptor: LoggingInterceptor;
  let mockExecutionContext: ExecutionContext;
  let mockCallHandler: CallHandler;
  let mockRequest: any;
  let mockResponse: any;
  let loggerSpy: jest.SpyInstance;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [LoggingInterceptor],
    }).compile();

    interceptor = module.get<LoggingInterceptor>(LoggingInterceptor);

    // Mock request object
    mockRequest = {
      method: 'GET',
      url: '/users',
      headers: {
        'x-request-id': 'test-request-id',
        'user-agent': 'test-agent',
        'content-type': 'application/json',
        'content-length': '100',
      },
      ip: '127.0.0.1',
      connection: { remoteAddress: '127.0.0.1' },
      query: {},
      params: {},
      body: {},
    };

    // Mock response object
    mockResponse = {
      statusCode: 200,
    };

    // Mock ExecutionContext
    mockExecutionContext = {
      switchToHttp: jest.fn().mockReturnValue({
        getRequest: jest.fn().mockReturnValue(mockRequest),
        getResponse: jest.fn().mockReturnValue(mockResponse),
      }),
    } as any;

    // Mock CallHandler
    mockCallHandler = {
      handle: jest.fn(),
    } as CallHandler;

    // Spy on logger methods
    loggerSpy = jest.spyOn(Logger.prototype, 'log').mockImplementation();
    jest.spyOn(Logger.prototype, 'warn').mockImplementation();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(interceptor).toBeDefined();
  });

  describe('intercept method', () => {
    it('should log incoming request and successful response', (done) => {
      const responseData = { id: 1, name: 'John Doe' };
      (mockCallHandler.handle as jest.Mock).mockReturnValue(of(responseData));

      const result = interceptor.intercept(mockExecutionContext, mockCallHandler);

      result.subscribe({
        next: (data) => {
          expect(data).toEqual(responseData);

          // Check that incoming request was logged
          expect(loggerSpy).toHaveBeenCalledWith(
            'Incoming request',
            expect.objectContaining({
              requestId: 'test-request-id',
              method: 'GET',
              url: '/users',
              userAgent: 'test-agent',
              clientIp: '127.0.0.1',
              contentType: 'application/json',
              contentLength: '100',
            }),
          );

          // Check that successful response was logged
          expect(loggerSpy).toHaveBeenCalledWith(
            'Request completed successfully',
            expect.objectContaining({
              requestId: 'test-request-id',
              method: 'GET',
              url: '/users',
              statusCode: 200,
              responseTime: expect.any(Number),
              responseSize: expect.any(Number),
            }),
          );

          done();
        },
      });
    });

    it('should log error response', (done) => {
      const error = new Error('Test error');
      (mockCallHandler.handle as jest.Mock).mockReturnValue(throwError(() => error));
      const warnSpy = jest.spyOn(Logger.prototype, 'warn');

      const result = interceptor.intercept(mockExecutionContext, mockCallHandler);

      result.subscribe({
        error: (err) => {
          expect(err).toBe(error);

          // Check that error response was logged
          expect(warnSpy).toHaveBeenCalledWith(
            'Request completed with error',
            expect.objectContaining({
              requestId: 'test-request-id',
              method: 'GET',
              url: '/users',
              responseTime: expect.any(Number),
              errorType: 'Error',
            }),
          );

          done();
        },
      });
    });

    it('should generate request ID when not provided', (done) => {
      const mockRequestWithoutId = {
        ...mockRequest,
        headers: { 'user-agent': 'test-agent' },
      };

      const mockContextWithoutId = {
        switchToHttp: jest.fn().mockReturnValue({
          getRequest: jest.fn().mockReturnValue(mockRequestWithoutId),
          getResponse: jest.fn().mockReturnValue(mockResponse),
        }),
      } as any;

      (mockCallHandler.handle as jest.Mock).mockReturnValue(of({}));

      const result = interceptor.intercept(mockContextWithoutId, mockCallHandler);

      result.subscribe({
        next: () => {
          expect(loggerSpy).toHaveBeenCalledWith(
            'Incoming request',
            expect.objectContaining({
              requestId: expect.stringMatching(/^req-\d+$/),
            }),
          );
          done();
        },
      });
    });

    it('should log query parameters when present', (done) => {
      const mockRequestWithQuery = {
        ...mockRequest,
        query: { page: '1', limit: '10' },
      };

      const mockContextWithQuery = {
        switchToHttp: jest.fn().mockReturnValue({
          getRequest: jest.fn().mockReturnValue(mockRequestWithQuery),
          getResponse: jest.fn().mockReturnValue(mockResponse),
        }),
      } as any;

      (mockCallHandler.handle as jest.Mock).mockReturnValue(of({}));

      const result = interceptor.intercept(mockContextWithQuery, mockCallHandler);

      result.subscribe({
        next: () => {
          expect(loggerSpy).toHaveBeenCalledWith(
            'Incoming request',
            expect.objectContaining({
              query: { page: '1', limit: '10' },
            }),
          );
          done();
        },
      });
    });

    it('should log route parameters when present', (done) => {
      const mockRequestWithParams = {
        ...mockRequest,
        params: { id: '1' },
      };

      const mockContextWithParams = {
        switchToHttp: jest.fn().mockReturnValue({
          getRequest: jest.fn().mockReturnValue(mockRequestWithParams),
          getResponse: jest.fn().mockReturnValue(mockResponse),
        }),
      } as any;

      (mockCallHandler.handle as jest.Mock).mockReturnValue(of({}));

      const result = interceptor.intercept(mockContextWithParams, mockCallHandler);

      result.subscribe({
        next: () => {
          expect(loggerSpy).toHaveBeenCalledWith(
            'Incoming request',
            expect.objectContaining({
              params: { id: '1' },
            }),
          );
          done();
        },
      });
    });

    it('should use connection.remoteAddress when ip is not available', (done) => {
      const mockRequestWithoutIp = {
        ...mockRequest,
        ip: undefined,
        connection: { remoteAddress: '192.168.1.1' },
      };

      const mockContextWithoutIp = {
        switchToHttp: jest.fn().mockReturnValue({
          getRequest: jest.fn().mockReturnValue(mockRequestWithoutIp),
          getResponse: jest.fn().mockReturnValue(mockResponse),
        }),
      } as any;

      (mockCallHandler.handle as jest.Mock).mockReturnValue(of({}));

      const result = interceptor.intercept(mockContextWithoutIp, mockCallHandler);

      result.subscribe({
        next: () => {
          expect(loggerSpy).toHaveBeenCalledWith(
            'Incoming request',
            expect.objectContaining({
              clientIp: '192.168.1.1',
            }),
          );
          done();
        },
      });
    });
  });

  describe('shouldLogBody method', () => {
    it('should not log body for GET requests', (done) => {
      const mockGetRequest = {
        ...mockRequest,
        method: 'GET',
        body: { data: 'test' },
      };

      const mockGetContext = {
        switchToHttp: jest.fn().mockReturnValue({
          getRequest: jest.fn().mockReturnValue(mockGetRequest),
          getResponse: jest.fn().mockReturnValue(mockResponse),
        }),
      } as any;

      (mockCallHandler.handle as jest.Mock).mockReturnValue(of({}));

      const result = interceptor.intercept(mockGetContext, mockCallHandler);

      result.subscribe({
        next: () => {
          expect(loggerSpy).toHaveBeenCalledWith(
            'Incoming request',
            expect.objectContaining({
              body: undefined,
            }),
          );
          done();
        },
      });
    });

    it('should log body for POST requests with small content', (done) => {
      const mockPostRequest = {
        ...mockRequest,
        method: 'POST',
        headers: {
          ...mockRequest.headers,
          'content-length': '50',
        },
        body: { name: 'John', email: 'john@example.com' },
      };

      const mockPostContext = {
        switchToHttp: jest.fn().mockReturnValue({
          getRequest: jest.fn().mockReturnValue(mockPostRequest),
          getResponse: jest.fn().mockReturnValue(mockResponse),
        }),
      } as any;

      (mockCallHandler.handle as jest.Mock).mockReturnValue(of({}));

      const result = interceptor.intercept(mockPostContext, mockCallHandler);

      result.subscribe({
        next: () => {
          expect(loggerSpy).toHaveBeenCalledWith(
            'Incoming request',
            expect.objectContaining({
              body: { name: 'John', email: 'john@example.com' },
            }),
          );
          done();
        },
      });
    });

    it('should not log body for large content', (done) => {
      const mockLargeRequest = {
        ...mockRequest,
        method: 'POST',
        headers: {
          ...mockRequest.headers,
          'content-length': '2000',
        },
        body: { data: 'large content' },
      };

      const mockLargeContext = {
        switchToHttp: jest.fn().mockReturnValue({
          getRequest: jest.fn().mockReturnValue(mockLargeRequest),
          getResponse: jest.fn().mockReturnValue(mockResponse),
        }),
      } as any;

      (mockCallHandler.handle as jest.Mock).mockReturnValue(of({}));

      const result = interceptor.intercept(mockLargeContext, mockCallHandler);

      result.subscribe({
        next: () => {
          expect(loggerSpy).toHaveBeenCalledWith(
            'Incoming request',
            expect.objectContaining({
              body: undefined,
            }),
          );
          done();
        },
      });
    });

    it('should not log body for multipart/form-data', (done) => {
      const mockFileRequest = {
        ...mockRequest,
        method: 'POST',
        headers: {
          ...mockRequest.headers,
          'content-type': 'multipart/form-data',
        },
        body: { file: 'binary data' },
      };

      const mockFileContext = {
        switchToHttp: jest.fn().mockReturnValue({
          getRequest: jest.fn().mockReturnValue(mockFileRequest),
          getResponse: jest.fn().mockReturnValue(mockResponse),
        }),
      } as any;

      (mockCallHandler.handle as jest.Mock).mockReturnValue(of({}));

      const result = interceptor.intercept(mockFileContext, mockCallHandler);

      result.subscribe({
        next: () => {
          expect(loggerSpy).toHaveBeenCalledWith(
            'Incoming request',
            expect.objectContaining({
              body: undefined,
            }),
          );
          done();
        },
      });
    });
  });

  describe('sanitizeBody method', () => {
    it('should redact sensitive fields', (done) => {
      const mockSensitiveRequest = {
        ...mockRequest,
        method: 'POST',
        body: {
          name: 'John',
          password: 'secret123',
          token: 'abc123',
          email: 'john@example.com',
        },
      };

      const mockSensitiveContext = {
        switchToHttp: jest.fn().mockReturnValue({
          getRequest: jest.fn().mockReturnValue(mockSensitiveRequest),
          getResponse: jest.fn().mockReturnValue(mockResponse),
        }),
      } as any;

      (mockCallHandler.handle as jest.Mock).mockReturnValue(of({}));

      const result = interceptor.intercept(mockSensitiveContext, mockCallHandler);

      result.subscribe({
        next: () => {
          expect(loggerSpy).toHaveBeenCalledWith(
            'Incoming request',
            expect.objectContaining({
              body: {
                name: 'John',
                password: '[REDACTED]',
                token: '[REDACTED]',
                email: 'john@example.com',
              },
            }),
          );
          done();
        },
      });
    });

    it('should truncate long string values', (done) => {
      const longString = 'a'.repeat(150);
      const mockLongStringRequest = {
        ...mockRequest,
        method: 'POST',
        body: {
          description: longString,
        },
      };

      const mockLongStringContext = {
        switchToHttp: jest.fn().mockReturnValue({
          getRequest: jest.fn().mockReturnValue(mockLongStringRequest),
          getResponse: jest.fn().mockReturnValue(mockResponse),
        }),
      } as any;

      (mockCallHandler.handle as jest.Mock).mockReturnValue(of({}));

      const result = interceptor.intercept(mockLongStringContext, mockCallHandler);

      result.subscribe({
        next: () => {
          expect(loggerSpy).toHaveBeenCalledWith(
            'Incoming request',
            expect.objectContaining({
              body: {
                description: 'a'.repeat(100) + '...[TRUNCATED]',
              },
            }),
          );
          done();
        },
      });
    });

    it('should handle non-object body', (done) => {
      const mockStringBodyRequest = {
        ...mockRequest,
        method: 'POST',
        body: 'string body',
      };

      const mockStringBodyContext = {
        switchToHttp: jest.fn().mockReturnValue({
          getRequest: jest.fn().mockReturnValue(mockStringBodyRequest),
          getResponse: jest.fn().mockReturnValue(mockResponse),
        }),
      } as any;

      (mockCallHandler.handle as jest.Mock).mockReturnValue(of({}));

      const result = interceptor.intercept(mockStringBodyContext, mockCallHandler);

      result.subscribe({
        next: () => {
          expect(loggerSpy).toHaveBeenCalledWith(
            'Incoming request',
            expect.objectContaining({
              body: 'string body',
            }),
          );
          done();
        },
      });
    });
  });
});