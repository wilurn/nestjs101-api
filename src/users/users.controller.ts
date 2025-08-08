import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Delete,
  Put,
  HttpStatus,
  HttpCode,
  UsePipes,
  ValidationPipe,
  ParseIntPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBody,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiConflictResponse,
  ApiInternalServerErrorResponse,
} from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserResponseDto } from './dto/user-response.dto';
import {
  ValidationErrorDto,
  NotFoundErrorDto,
  ConflictErrorDto,
  InternalServerErrorDto,
} from '../common/dto/error-response.dto';

@ApiTags('users')
@Controller('users')
@UsePipes(
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }),
)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Create a new user',
    description:
      'Creates a new user with the provided name and email. Email must be unique.',
  })
  @ApiBody({
    type: CreateUserDto,
    description: 'User data for creation',
    examples: {
      example1: {
        summary: 'Valid user data',
        value: {
          name: 'John Doe',
          email: 'john@example.com',
        },
      },
    },
  })
  @ApiCreatedResponse({
    description: 'User created successfully',
    type: UserResponseDto,
    example: {
      id: 1,
      name: 'John Doe',
      email: 'john@example.com',
      createdAt: '2025-01-08T10:30:00.000Z',
    },
  })
  @ApiBadRequestResponse({
    description:
      'Invalid input data or validation errors. This occurs when required fields are missing, have invalid formats, or fail validation rules.',
    type: ValidationErrorDto,
    examples: {
      missingFields: {
        summary: 'Missing required fields',
        value: {
          statusCode: 400,
          message: ['Name is required', 'Email is required'],
          error: 'Bad Request',
        },
      },
      invalidEmail: {
        summary: 'Invalid email format',
        value: {
          statusCode: 400,
          message: ['Email must be a valid email address'],
          error: 'Bad Request',
        },
      },
      invalidName: {
        summary: 'Invalid name length',
        value: {
          statusCode: 400,
          message: ['Name must be between 2 and 100 characters'],
          error: 'Bad Request',
        },
      },
    },
  })
  @ApiConflictResponse({
    description:
      'Email already exists in the system. Each user must have a unique email address.',
    type: ConflictErrorDto,
    examples: {
      emailConflict: {
        summary: 'Email already exists',
        value: {
          statusCode: 409,
          message: 'User with email john@example.com already exists',
          error: 'Conflict',
        },
      },
    },
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error occurred while processing the request',
    type: InternalServerErrorDto,
  })
  async create(@Body() createUserDto: CreateUserDto): Promise<UserResponseDto> {
    const user = await this.usersService.create(createUserDto);
    return plainToInstance(UserResponseDto, user, {
      excludeExtraneousValues: true,
    });
  }

  @Get()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get all users',
    description: 'Retrieves a list of all users in the system',
  })
  @ApiOkResponse({
    description:
      'List of users retrieved successfully. Returns an empty array if no users exist.',
    type: [UserResponseDto],
    examples: {
      withUsers: {
        summary: 'Response with users',
        value: [
          {
            id: 1,
            name: 'John Doe',
            email: 'john@example.com',
            createdAt: '2025-01-08T10:30:00.000Z',
          },
          {
            id: 2,
            name: 'Jane Smith',
            email: 'jane@example.com',
            createdAt: '2025-01-08T11:00:00.000Z',
          },
        ],
      },
      emptyList: {
        summary: 'Response with no users',
        value: [],
      },
    },
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error occurred while retrieving users',
    type: InternalServerErrorDto,
  })
  async findAll(): Promise<UserResponseDto[]> {
    const users = await this.usersService.findAll();
    return users.map((user) =>
      plainToInstance(UserResponseDto, user, { excludeExtraneousValues: true }),
    );
  }

  @Get(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get user by ID',
    description: 'Retrieves a specific user by their unique identifier',
  })
  @ApiParam({
    name: 'id',
    type: 'number',
    description: 'The unique identifier of the user',
    example: 1,
  })
  @ApiOkResponse({
    description: 'User retrieved successfully',
    type: UserResponseDto,
    example: {
      id: 1,
      name: 'John Doe',
      email: 'john@example.com',
      createdAt: '2025-01-08T10:30:00.000Z',
    },
  })
  @ApiNotFoundResponse({
    description:
      'User not found. The specified user ID does not exist in the system.',
    type: NotFoundErrorDto,
    examples: {
      userNotFound: {
        summary: 'User does not exist',
        value: {
          statusCode: 404,
          message: 'User with ID 999 not found',
          error: 'Not Found',
        },
      },
    },
  })
  @ApiBadRequestResponse({
    description:
      'Invalid ID format. The ID parameter must be a valid positive integer.',
    type: ValidationErrorDto,
    examples: {
      invalidIdFormat: {
        summary: 'Non-numeric ID provided',
        value: {
          statusCode: 400,
          message: 'Validation failed (numeric string is expected)',
          error: 'Bad Request',
        },
      },
    },
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error occurred while retrieving the user',
    type: InternalServerErrorDto,
  })
  async findOne(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<UserResponseDto> {
    const user = await this.usersService.findOne(id);
    return plainToInstance(UserResponseDto, user, {
      excludeExtraneousValues: true,
    });
  }

  @Put(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Update user by ID',
    description:
      'Updates an existing user with the provided data. All fields are optional.',
  })
  @ApiParam({
    name: 'id',
    type: 'number',
    description: 'The unique identifier of the user to update',
    example: 1,
  })
  @ApiBody({
    type: UpdateUserDto,
    description: 'User data for update (all fields optional)',
    examples: {
      updateName: {
        summary: 'Update only name',
        value: {
          name: 'John Smith',
        },
      },
      updateEmail: {
        summary: 'Update only email',
        value: {
          email: 'johnsmith@example.com',
        },
      },
      updateBoth: {
        summary: 'Update both name and email',
        value: {
          name: 'John Smith',
          email: 'johnsmith@example.com',
        },
      },
    },
  })
  @ApiOkResponse({
    description: 'User updated successfully',
    type: UserResponseDto,
    example: {
      id: 1,
      name: 'John Smith',
      email: 'johnsmith@example.com',
      createdAt: '2025-01-08T10:30:00.000Z',
    },
  })
  @ApiBadRequestResponse({
    description:
      'Invalid input data or validation errors. This occurs when the provided data fails validation rules.',
    type: ValidationErrorDto,
    examples: {
      invalidName: {
        summary: 'Invalid name length',
        value: {
          statusCode: 400,
          message: ['Name must be between 2 and 100 characters'],
          error: 'Bad Request',
        },
      },
      invalidEmail: {
        summary: 'Invalid email format',
        value: {
          statusCode: 400,
          message: ['Email must be a valid email address'],
          error: 'Bad Request',
        },
      },
      invalidId: {
        summary: 'Invalid ID format',
        value: {
          statusCode: 400,
          message: 'Validation failed (numeric string is expected)',
          error: 'Bad Request',
        },
      },
    },
  })
  @ApiNotFoundResponse({
    description:
      'User not found. The specified user ID does not exist in the system.',
    type: NotFoundErrorDto,
    examples: {
      userNotFound: {
        summary: 'User does not exist',
        value: {
          statusCode: 404,
          message: 'User with ID 999 not found',
          error: 'Not Found',
        },
      },
    },
  })
  @ApiConflictResponse({
    description:
      'Email already exists in the system. The provided email is already associated with another user.',
    type: ConflictErrorDto,
    examples: {
      emailConflict: {
        summary: 'Email already exists',
        value: {
          statusCode: 409,
          message: 'User with email john@example.com already exists',
          error: 'Conflict',
        },
      },
    },
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error occurred while updating the user',
    type: InternalServerErrorDto,
  })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateUserDto: UpdateUserDto,
  ): Promise<UserResponseDto> {
    const user = await this.usersService.update(id, updateUserDto);
    return plainToInstance(UserResponseDto, user, {
      excludeExtraneousValues: true,
    });
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Delete user by ID',
    description: 'Removes a user from the system by their unique identifier',
  })
  @ApiParam({
    name: 'id',
    type: 'number',
    description: 'The unique identifier of the user to delete',
    example: 1,
  })
  @ApiOkResponse({
    description: 'User deleted successfully',
    type: UserResponseDto,
    example: {
      id: 1,
      name: 'John Doe',
      email: 'john@example.com',
      createdAt: '2025-01-08T10:30:00.000Z',
    },
  })
  @ApiNotFoundResponse({
    description:
      'User not found. The specified user ID does not exist in the system.',
    type: NotFoundErrorDto,
    examples: {
      userNotFound: {
        summary: 'User does not exist',
        value: {
          statusCode: 404,
          message: 'User with ID 999 not found',
          error: 'Not Found',
        },
      },
    },
  })
  @ApiBadRequestResponse({
    description:
      'Invalid ID format. The ID parameter must be a valid positive integer.',
    type: ValidationErrorDto,
    examples: {
      invalidIdFormat: {
        summary: 'Non-numeric ID provided',
        value: {
          statusCode: 400,
          message: 'Validation failed (numeric string is expected)',
          error: 'Bad Request',
        },
      },
    },
  })
  @ApiInternalServerErrorResponse({
    description: 'Internal server error occurred while deleting the user',
    type: InternalServerErrorDto,
  })
  async remove(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<UserResponseDto> {
    const user = await this.usersService.remove(id);
    return plainToInstance(UserResponseDto, user, {
      excludeExtraneousValues: true,
    });
  }
}
