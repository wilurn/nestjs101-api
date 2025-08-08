import { Injectable, Logger } from '@nestjs/common';
import { PrismaClient, User } from '@prisma/client';
import {
  UserNotFoundException,
  UserEmailConflictException,
  InvalidUserDataException,
} from '../exceptions';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

const prisma = new PrismaClient();

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);
  async create(createUserDto: CreateUserDto): Promise<User> {
    const operationId = `create-${Date.now()}`;
    this.logger.log(`Starting user creation operation`, {
      operationId,
      email: createUserDto.email,
      name: createUserDto.name?.substring(0, 20) + (createUserDto.name?.length > 20 ? '...' : ''),
    });

    try {
      // Validate input data
      this.logger.debug(`Validating user data`, { operationId });
      this.validateUserData(createUserDto);

      // Check if email already exists
      this.logger.debug(`Checking for existing email`, { operationId, email: createUserDto.email });
      const existingUser = await this.findByEmail(createUserDto.email);
      if (existingUser) {
        this.logger.warn(`User creation failed - email already exists`, {
          operationId,
          email: createUserDto.email,
          existingUserId: existingUser.id,
        });
        throw new UserEmailConflictException(createUserDto.email);
      }

      // Sanitize input data
      this.logger.debug(`Sanitizing user data`, { operationId });
      const sanitizedData = this.sanitizeUserData(createUserDto);

      this.logger.debug(`Creating user in database`, { operationId });
      const newUser = await prisma.user.create({
        data: {
          name: sanitizedData.name!,
          email: sanitizedData.email!,
        },
      });

      this.logger.log(`User created successfully`, {
        operationId,
        userId: newUser.id,
        email: newUser.email,
        createdAt: newUser.createdAt,
      });

      return newUser;
    } catch (error) {
      if (
        error instanceof UserEmailConflictException ||
        error instanceof InvalidUserDataException
      ) {
        // These are expected business logic errors, already logged above
        throw error;
      }
      
      // Handle Prisma unique constraint violation
      if (error.code === 'P2002' && error.meta?.target?.includes('email')) {
        this.logger.warn(`Database constraint violation - email already exists`, {
          operationId,
          email: createUserDto.email,
          errorCode: error.code,
          target: error.meta?.target,
        });
        throw new UserEmailConflictException(createUserDto.email);
      }

      // Log unexpected errors
      this.logger.error(`Unexpected error during user creation`, {
        operationId,
        email: createUserDto.email,
        error: error.message,
        stack: error.stack,
        errorCode: error.code,
      });
      
      throw error;
    }
  }

  async findAll(): Promise<User[]> {
    const operationId = `findAll-${Date.now()}`;
    this.logger.log(`Starting find all users operation`, { operationId });

    try {
      this.logger.debug(`Querying database for all users`, { operationId });
      const users = await prisma.user.findMany();
      
      this.logger.log(`Successfully retrieved all users`, {
        operationId,
        userCount: users.length,
      });

      return users;
    } catch (error) {
      this.logger.error(`Unexpected error during find all users operation`, {
        operationId,
        error: error.message,
        stack: error.stack,
        errorCode: error.code,
      });
      
      throw error;
    }
  }

  async findOne(id: number): Promise<User> {
    const operationId = `findOne-${Date.now()}`;
    this.logger.log(`Starting find user by ID operation`, { operationId, userId: id });

    try {
      this.logger.debug(`Querying database for user by ID`, { operationId, userId: id });
      const user = await prisma.user.findUnique({ where: { id } });
      
      if (!user) {
        this.logger.warn(`User not found`, { operationId, userId: id });
        throw new UserNotFoundException(id);
      }

      this.logger.log(`User found successfully`, {
        operationId,
        userId: user.id,
        email: user.email,
      });

      return user;
    } catch (error) {
      if (error instanceof UserNotFoundException) {
        // Already logged above
        throw error;
      }

      this.logger.error(`Unexpected error during find user by ID operation`, {
        operationId,
        userId: id,
        error: error.message,
        stack: error.stack,
        errorCode: error.code,
      });
      
      throw error;
    }
  }

  async findByEmail(email: string): Promise<User | null> {
    const operationId = `findByEmail-${Date.now()}`;
    this.logger.debug(`Starting find user by email operation`, { operationId, email });

    try {
      this.logger.debug(`Querying database for user by email`, { operationId, email });
      const user = await prisma.user.findUnique({ where: { email } });
      
      this.logger.debug(`Find by email operation completed`, {
        operationId,
        email,
        found: !!user,
        userId: user?.id,
      });

      return user;
    } catch (error) {
      this.logger.error(`Unexpected error during find user by email operation`, {
        operationId,
        email,
        error: error.message,
        stack: error.stack,
        errorCode: error.code,
      });
      
      throw error;
    }
  }

  async update(id: number, updateUserDto: UpdateUserDto): Promise<User> {
    const operationId = `update-${Date.now()}`;
    this.logger.log(`Starting user update operation`, {
      operationId,
      userId: id,
      updateFields: Object.keys(updateUserDto),
      email: updateUserDto.email,
    });

    try {
      // Check if user exists
      this.logger.debug(`Checking if user exists`, { operationId, userId: id });
      await this.findOne(id);

      // Validate input data if provided
      if (Object.keys(updateUserDto).length > 0) {
        this.logger.debug(`Validating update data`, { operationId, userId: id });
        this.validateUserData(updateUserDto, true);
      }

      // Check for email conflict if email is being updated
      if (updateUserDto.email) {
        this.logger.debug(`Checking for email conflicts`, {
          operationId,
          userId: id,
          newEmail: updateUserDto.email,
        });
        const existingUser = await this.findByEmail(updateUserDto.email);
        if (existingUser && existingUser.id !== id) {
          this.logger.warn(`User update failed - email conflict`, {
            operationId,
            userId: id,
            conflictingEmail: updateUserDto.email,
            existingUserId: existingUser.id,
          });
          throw new UserEmailConflictException(updateUserDto.email);
        }
      }

      // Sanitize input data
      this.logger.debug(`Sanitizing update data`, { operationId, userId: id });
      const sanitizedData = this.sanitizeUserData(updateUserDto);

      // Filter out undefined values for Prisma
      const updateData: { name?: string; email?: string } = {};
      if (sanitizedData.name !== undefined) {
        updateData.name = sanitizedData.name;
      }
      if (sanitizedData.email !== undefined) {
        updateData.email = sanitizedData.email;
      }

      this.logger.debug(`Updating user in database`, {
        operationId,
        userId: id,
        updateFields: Object.keys(updateData),
      });

      const updatedUser = await prisma.user.update({
        where: { id },
        data: updateData,
      });

      this.logger.log(`User updated successfully`, {
        operationId,
        userId: updatedUser.id,
        email: updatedUser.email,
        updatedFields: Object.keys(updateData),
      });

      return updatedUser;
    } catch (error) {
      if (
        error instanceof UserNotFoundException ||
        error instanceof UserEmailConflictException ||
        error instanceof InvalidUserDataException
      ) {
        // These are expected business logic errors, already logged above
        throw error;
      }

      // Handle Prisma unique constraint violation
      if (error.code === 'P2002' && error.meta?.target?.includes('email')) {
        this.logger.warn(`Database constraint violation during update - email conflict`, {
          operationId,
          userId: id,
          email: updateUserDto.email,
          errorCode: error.code,
          target: error.meta?.target,
        });
        throw new UserEmailConflictException(updateUserDto.email!);
      }

      // Handle Prisma record not found
      if (error.code === 'P2025') {
        this.logger.warn(`Database record not found during update`, {
          operationId,
          userId: id,
          errorCode: error.code,
        });
        throw new UserNotFoundException(id);
      }

      this.logger.error(`Unexpected error during user update operation`, {
        operationId,
        userId: id,
        updateData: updateUserDto,
        error: error.message,
        stack: error.stack,
        errorCode: error.code,
      });

      throw error;
    }
  }

  async remove(id: number): Promise<User> {
    const operationId = `remove-${Date.now()}`;
    this.logger.log(`Starting user removal operation`, { operationId, userId: id });

    try {
      // Check if user exists first
      this.logger.debug(`Checking if user exists before removal`, { operationId, userId: id });
      const existingUser = await this.findOne(id);

      this.logger.debug(`Deleting user from database`, { operationId, userId: id });
      const deletedUser = await prisma.user.delete({ where: { id } });

      this.logger.log(`User removed successfully`, {
        operationId,
        userId: deletedUser.id,
        email: deletedUser.email,
        deletedAt: new Date().toISOString(),
      });

      return deletedUser;
    } catch (error) {
      if (error instanceof UserNotFoundException) {
        // Already logged in findOne method
        throw error;
      }

      // Handle Prisma record not found
      if (error.code === 'P2025') {
        this.logger.warn(`Database record not found during removal`, {
          operationId,
          userId: id,
          errorCode: error.code,
        });
        throw new UserNotFoundException(id);
      }

      this.logger.error(`Unexpected error during user removal operation`, {
        operationId,
        userId: id,
        error: error.message,
        stack: error.stack,
        errorCode: error.code,
      });

      throw error;
    }
  }

  private validateUserData(
    data: CreateUserDto | UpdateUserDto,
    isUpdate = false,
  ): void {
    const errors: string[] = [];
    const validationContext = {
      isUpdate,
      providedFields: Object.keys(data),
      email: data.email,
      nameLength: data.name?.length,
    };

    if (!isUpdate && !data.name) {
      errors.push('Name is required');
    }
    if (!isUpdate && !data.email) {
      errors.push('Email is required');
    }

    if (data.name !== undefined) {
      if (typeof data.name !== 'string') {
        errors.push('Name must be a string');
      } else if (data.name.length < 2 || data.name.length > 100) {
        errors.push('Name must be between 2 and 100 characters');
      }
    }

    if (data.email !== undefined) {
      if (typeof data.email !== 'string') {
        errors.push('Email must be a string');
      } else {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(data.email)) {
          errors.push('Email must be a valid email address');
        }
      }
    }

    if (errors.length > 0) {
      this.logger.warn(`User data validation failed`, {
        validationContext,
        errors,
        timestamp: new Date().toISOString(),
      });
      throw new InvalidUserDataException(errors);
    }

    this.logger.debug(`User data validation passed`, {
      validationContext,
      timestamp: new Date().toISOString(),
    });
  }

  private sanitizeUserData(data: CreateUserDto | UpdateUserDto): Partial<User> {
    const sanitized: Partial<User> = {};
    const sanitizationLog: any = {};

    if (data.name !== undefined) {
      const originalName = data.name;
      // Trim whitespace and remove extra spaces
      sanitized.name = data.name.trim().replace(/\s+/g, ' ');
      
      if (originalName !== sanitized.name) {
        sanitizationLog.name = {
          originalLength: originalName.length,
          sanitizedLength: sanitized.name.length,
          hadExtraWhitespace: originalName !== originalName.trim(),
          hadMultipleSpaces: /\s{2,}/.test(originalName),
        };
      }
    }

    if (data.email !== undefined) {
      const originalEmail = data.email;
      // Convert to lowercase and trim
      sanitized.email = data.email.toLowerCase().trim();
      
      if (originalEmail !== sanitized.email) {
        sanitizationLog.email = {
          hadUppercase: originalEmail !== originalEmail.toLowerCase(),
          hadWhitespace: originalEmail !== originalEmail.trim(),
        };
      }
    }

    if (Object.keys(sanitizationLog).length > 0) {
      this.logger.debug(`Data sanitization applied`, {
        sanitizationLog,
        timestamp: new Date().toISOString(),
      });
    }

    return sanitized;
  }
}
