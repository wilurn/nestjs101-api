import { Test, TestingModule } from '@nestjs/testing';
import { ArgumentsHost, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { GlobalExceptionFilter } from './global-exception.filter';
import { UserNotFoundException } from './user-not-found.exception';
import { UserEmailConflictException } from './user-email-conflict.exception';
import { InvalidUserDataException } from './invalid-user-data.exception';

describe('GlobalExceptionFilter', () => {
  let filter: GlobalExceptionFilter;
  let mockResponse: any;
  let mockRequest: any;
  let mockHost: ArgumentsHost;
  let loggerSpy: jest.SpyInstance;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [GlobalExceptionFilter],
    }).compile();

    filter = module.get<GlobalExceptionFilter>(GlobalExceptionFilter);

    // Mock response object
    mockResponse = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };

    // Mock request object
    mockRequest = {
      method: 'GET',
      url: '/users/1',
      headers: {
        'x-request-id': 'test-request-id',
        'user-agent': 'test-agent',
      },
      ip: '127.0.0.1',
      connection: { remoteAddress: '127.0.0.1' },
      body: {},
      query: {},
      params: {},
      startTime: Date.now(),
    };

    // Mock ArgumentsHost
    mockHost = {
      switchToHttp: jest.fn().mockReturnValue({
        getResponse: jest.fn().mockReturnValue(mockResponse),
        getRequest: jest.fn().mockReturnValue(mockRequest),
      }),
    } as any;

    // Spy on logger methods
    loggerSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    jest.spyOn(Logger.prototype, 'error').mockImplementation();
    jest.spyOn(Logger.prototype, 'log').mockImplementation();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(filter).toBeDefined();
  });

  describe('UserNotFoundException handling', () => {
    it('should handle UserNotFoundException correctly', () => {
      const exception = new UserNotFoundException(1);

      filter.catch(exception, mockHost);

      expect(mockResponse.status).toHaveBeenCalledWith(HttpStatus.NOT_FOUND);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        error: {
          message: 'User with ID 1 not found',
          code: 'USER_NOT_FOUND',
          timestamp: expect.any(String),
          path: '/users/1',
          requestId: 'test-request-id',
        },
      });
      expect(loggerSpy).toHaveBeenCalledWith(
        'User not found exception',
        expect.objectContaining({
          requestId: 'test-request-id',
          method: 'GET',
          url: '/users/1',
          statusCode: HttpStatus.NOT_FOUND,
        }),
      );
    });
  });

  describe('UserEmailConflictException handling', () => {
    it('should handle UserEmailConflictException correctly', () => {
      const exception = new UserEmailConflictException('test@example.com');

      filter.catch(exception, mockHost);

      expect(mockResponse.status).toHaveBeenCalledWith(HttpStatus.CONFLICT);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        error: {
          message: 'User with email test@example.com already exists',
          code: 'USER_EMAIL_CONFLICT',
          timestamp: expect.any(String),
          path: '/users/1',
          requestId: 'test-request-id',
        },
      });
    });
  });

  describe('InvalidUserDataException handling', () => {
    it('should handle InvalidUserDataException correctly', () => {
      const exception = new InvalidUserDataException(['Name is required']);

      filter.catch(exception, mockHost);

      expect(mockResponse.status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        error: {
          message: 'Invalid user data provided',
          code: 'INVALID_USER_DATA',
          timestamp: expect.any(String),
          path: '/users/1',
          requestId: 'test-request-id',
          details: {
            message: 'Invalid user data provided',
            details: ['Name is required'],
          },
        },
      });
    });
  });

  describe('HttpException handling', () => {
    it('should handle generic HttpException with object response', () => {
      const exception = new HttpException(
        { message: 'Bad request', errors: ['Invalid input'] },
        HttpStatus.BAD_REQUEST,
      );

      filter.catch(exception, mockHost);

      expect(mockResponse.status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        error: {
          message: 'Bad request',
          code: 'BAD_REQUEST',
          timestamp: expect.any(String),
          path: '/users/1',
          requestId: 'test-request-id',
          details: { message: 'Bad request', errors: ['Invalid input'] },
        },
      });
    });

    it('should handle HttpException with string response', () => {
      const exception = new HttpException('Unauthorized', HttpStatus.UNAUTHORIZED);

      filter.catch(exception, mockHost);

      expect(mockResponse.status).toHaveBeenCalledWith(HttpStatus.UNAUTHORIZED);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        error: {
          message: 'Unauthorized',
          code: 'UNAUTHORIZED',
          timestamp: expect.any(String),
          path: '/users/1',
          requestId: 'test-request-id',
        },
      });
    });

    it('should handle server error HttpException with error logging', () => {
      const exception = new HttpException('Internal Server Error', HttpStatus.INTERNAL_SERVER_ERROR);
      const errorSpy = jest.spyOn(Logger.prototype, 'error');

      filter.catch(exception, mockHost);

      expect(mockResponse.status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
      expect(errorSpy).toHaveBeenCalledWith(
        'HTTP exception - server error',
        expect.objectContaining({
          statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        }),
      );
    });
  });

  describe('Unexpected error handling', () => {
    it('should handle unexpected Error instances', () => {
      const exception = new Error('Unexpected error');
      const errorSpy = jest.spyOn(Logger.prototype, 'error');

      filter.catch(exception, mockHost);

      expect(mockResponse.status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        error: {
          message: 'Internal server error',
          code: 'INTERNAL_SERVER_ERROR',
          timestamp: expect.any(String),
          path: '/users/1',
          requestId: 'test-request-id',
        },
      });
      expect(errorSpy).toHaveBeenCalledWith(
        'Unexpected system error',
        expect.objectContaining({
          message: 'Unexpected error',
          stack: expect.any(String),
        }),
      );
    });

    it('should handle non-Error exceptions', () => {
      const exception = 'String error';
      const errorSpy = jest.spyOn(Logger.prototype, 'error');

      filter.catch(exception, mockHost);

      expect(mockResponse.status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
      expect(errorSpy).toHaveBeenCalledWith(
        'Unexpected system error',
        expect.objectContaining({
          message: 'String error',
          exceptionType: 'String',
        }),
      );
    });
  });

  describe('Request ID handling', () => {
    it('should generate request ID when not provided', () => {
      const mockRequestWithoutId = {
        ...mockRequest,
        headers: { 'user-agent': 'test-agent' },
      };

      const mockHostWithoutId = {
        switchToHttp: jest.fn().mockReturnValue({
          getResponse: jest.fn().mockReturnValue(mockResponse),
          getRequest: jest.fn().mockReturnValue(mockRequestWithoutId),
        }),
      } as any;

      const exception = new UserNotFoundException(1);

      filter.catch(exception, mockHostWithoutId);

      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({
            requestId: expect.stringMatching(/^req-\d+$/),
          }),
        }),
      );
    });
  });

  describe('getErrorCodeFromStatus method', () => {
    it('should return correct error codes for different status codes', () => {
      const testCases = [
        { status: HttpStatus.BAD_REQUEST, expected: 'BAD_REQUEST' },
        { status: HttpStatus.UNAUTHORIZED, expected: 'UNAUTHORIZED' },
        { status: HttpStatus.FORBIDDEN, expected: 'FORBIDDEN' },
        { status: HttpStatus.NOT_FOUND, expected: 'NOT_FOUND' },
        { status: HttpStatus.CONFLICT, expected: 'CONFLICT' },
        { status: HttpStatus.UNPROCESSABLE_ENTITY, expected: 'UNPROCESSABLE_ENTITY' },
        { status: HttpStatus.INTERNAL_SERVER_ERROR, expected: 'INTERNAL_SERVER_ERROR' },
        { status: 418, expected: 'UNKNOWN_ERROR' }, // I'm a teapot
      ];

      testCases.forEach(({ status, expected }) => {
        const exception = new HttpException('Test', status);
        filter.catch(exception, mockHost);

        expect(mockResponse.json).toHaveBeenCalledWith(
          expect.objectContaining({
            error: expect.objectContaining({
              code: expected,
            }),
          }),
        );
      });
    });
  });

  describe('Client IP handling', () => {
    it('should use connection.remoteAddress when ip is not available', () => {
      const mockRequestWithoutIp = {
        ...mockRequest,
        ip: undefined,
        connection: { remoteAddress: '192.168.1.1' },
      };

      const mockHostWithoutIp = {
        switchToHttp: jest.fn().mockReturnValue({
          getResponse: jest.fn().mockReturnValue(mockResponse),
          getRequest: jest.fn().mockReturnValue(mockRequestWithoutIp),
        }),
      } as any;

      const exception = new UserNotFoundException(1);

      filter.catch(exception, mockHostWithoutIp);

      expect(loggerSpy).toHaveBeenCalledWith(
        'User not found exception',
        expect.objectContaining({
          clientIp: '192.168.1.1',
        }),
      );
    });
  });
});