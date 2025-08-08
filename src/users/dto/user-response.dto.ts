import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';

export class UserResponseDto {
  @ApiProperty({
    description:
      'The unique identifier of the user. Auto-generated integer value.',
    example: 1,
    type: 'integer',
    format: 'int32',
    minimum: 1,
    readOnly: true,
  })
  @Expose()
  id: number;

  @ApiProperty({
    description: 'The full name of the user as stored in the system.',
    example: 'John Doe',
    type: 'string',
    minLength: 2,
    maxLength: 100,
  })
  @Expose()
  name: string;

  @ApiProperty({
    description:
      'The email address of the user. Guaranteed to be unique across all users.',
    example: 'john@example.com',
    type: 'string',
    format: 'email',
    uniqueItems: true,
  })
  @Expose()
  email: string;

  @ApiProperty({
    description:
      'The timestamp when the user was created in the system. Automatically set on user creation.',
    example: '2025-01-08T10:30:00.000Z',
    type: 'string',
    format: 'date-time',
    readOnly: true,
  })
  @Expose()
  createdAt: Date;
}
