import { ApiProperty } from '@nestjs/swagger';

export class ValidationErrorDto {
  @ApiProperty({
    description: 'HTTP status code for the error',
    example: 400,
    type: 'integer',
  })
  statusCode: number;

  @ApiProperty({
    description: 'Array of validation error messages',
    example: ['Name is required', 'Email must be a valid email address'],
    type: 'array',
    items: { type: 'string' },
  })
  message: string[];

  @ApiProperty({
    description: 'Error type identifier',
    example: 'Bad Request',
    type: 'string',
  })
  error: string;
}

export class NotFoundErrorDto {
  @ApiProperty({
    description: 'HTTP status code for the error',
    example: 404,
    type: 'integer',
  })
  statusCode: number;

  @ApiProperty({
    description: 'Error message describing what was not found',
    example: 'User with ID 1 not found',
    type: 'string',
  })
  message: string;

  @ApiProperty({
    description: 'Error type identifier',
    example: 'Not Found',
    type: 'string',
  })
  error: string;
}

export class ConflictErrorDto {
  @ApiProperty({
    description: 'HTTP status code for the error',
    example: 409,
    type: 'integer',
  })
  statusCode: number;

  @ApiProperty({
    description: 'Error message describing the conflict',
    example: 'User with email john@example.com already exists',
    type: 'string',
  })
  message: string;

  @ApiProperty({
    description: 'Error type identifier',
    example: 'Conflict',
    type: 'string',
  })
  error: string;
}

export class InternalServerErrorDto {
  @ApiProperty({
    description: 'HTTP status code for the error',
    example: 500,
    type: 'integer',
  })
  statusCode: number;

  @ApiProperty({
    description: 'Generic error message for server errors',
    example: 'Internal server error',
    type: 'string',
  })
  message: string;

  @ApiProperty({
    description: 'Error type identifier',
    example: 'Internal Server Error',
    type: 'string',
  })
  error: string;
}
