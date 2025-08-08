import { BadRequestException } from '@nestjs/common';

export class InvalidUserDataException extends BadRequestException {
  constructor(details: string[]) {
    super({
      message: 'Invalid user data provided',
      details,
    });
  }
}
