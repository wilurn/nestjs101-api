import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString, Length } from 'class-validator';

export class UpdateUserDto {
  @ApiProperty({
    description:
      'The full name of the user. Must be between 2 and 100 characters long. This field is optional for updates.',
    example: 'John Smith',
    minLength: 2,
    maxLength: 100,
    type: 'string',
    required: false,
    pattern: '^[a-zA-Z\\s]+$',
  })
  @IsOptional()
  @IsString({ message: 'Name must be a string' })
  @Length(2, 100, { message: 'Name must be between 2 and 100 characters' })
  name?: string;

  @ApiProperty({
    description:
      'The email address of the user. Must be a valid email format and unique in the system. This field is optional for updates.',
    example: 'johnsmith@example.com',
    type: 'string',
    format: 'email',
    required: false,
    uniqueItems: true,
  })
  @IsOptional()
  @IsEmail({}, { message: 'Email must be a valid email address' })
  email?: string;
}
