import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString, Length } from 'class-validator';

export class CreateUserDto {
  @ApiProperty({
    description:
      'The full name of the user. Must be between 2 and 100 characters long.',
    example: 'John Doe',
    minLength: 2,
    maxLength: 100,
    type: 'string',
    required: true,
    pattern: '^[a-zA-Z\\s]+$',
  })
  @IsNotEmpty({ message: 'Name is required' })
  @IsString({ message: 'Name must be a string' })
  @Length(2, 100, { message: 'Name must be between 2 and 100 characters' })
  name: string;

  @ApiProperty({
    description:
      'The email address of the user. Must be a valid email format and unique in the system.',
    example: 'john@example.com',
    type: 'string',
    format: 'email',
    required: true,
    uniqueItems: true,
  })
  @IsNotEmpty({ message: 'Email is required' })
  @IsEmail({}, { message: 'Email must be a valid email address' })
  email: string;
}
