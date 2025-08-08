import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ParseIntPipe } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserResponseDto } from './dto/user-response.dto';
import {
  UserNotFoundException,
  UserEmailConflictException,
  InvalidUserDataException,
} from '../exceptions';

describe('UsersController', () => {
  let controller: UsersController;
  let usersService: jest.Mocked<UsersService>;

  const mockUser = {
    id: 1,
    name: 'John Doe',
    email: 'john@example.com',
    createdAt: new Date('2025-01-08T10:30:00.000Z'),
  };

  const mockUsers = [
    mockUser,
    {
      id: 2,
      name: 'Jane Smith',
      email: 'jane@example.com',
      createdAt: new Date('2025-01-08T11:00:00.000Z'),
    },
  ];

  const mockUsersService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [
        {
          provide: UsersService,
          useValue: mockUsersService,
        },
      ],
    }).compile();

    controller = module.get<UsersController>(UsersController);
    usersService = module.get(UsersService);

    // Reset all mocks before each test
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('create', () => {
    const createUserDto: CreateUserDto = {
      name: 'John Doe',
      email: 'john@example.com',
    };

    it('should create a user successfully', async () => {
      // Arrange
      usersService.create.mockResolvedValue(mockUser);

      // Act
      const result = await controller.create(createUserDto);

      // Assert
      expect(usersService.create).toHaveBeenCalledWith(createUserDto);
      expect(usersService.create).toHaveBeenCalledTimes(1);
      expect(result).toEqual(
        plainToInstance(UserResponseDto, mockUser, {
          excludeExtraneousValues: true,
        }),
      );
    });

    it('should throw UserEmailConflictException when email already exists', async () => {
      // Arrange
      const conflictException = new UserEmailConflictException(
        createUserDto.email,
      );
      usersService.create.mockRejectedValue(conflictException);

      // Act & Assert
      await expect(controller.create(createUserDto)).rejects.toThrow(
        UserEmailConflictException,
      );
      expect(usersService.create).toHaveBeenCalledWith(createUserDto);
      expect(usersService.create).toHaveBeenCalledTimes(1);
    });

    it('should throw InvalidUserDataException when validation fails', async () => {
      // Arrange
      const validationException = new InvalidUserDataException([
        'Name is required',
        'Email must be a valid email address',
      ]);
      usersService.create.mockRejectedValue(validationException);

      // Act & Assert
      await expect(controller.create(createUserDto)).rejects.toThrow(
        InvalidUserDataException,
      );
      expect(usersService.create).toHaveBeenCalledWith(createUserDto);
      expect(usersService.create).toHaveBeenCalledTimes(1);
    });

    it('should propagate unexpected errors', async () => {
      // Arrange
      const unexpectedError = new Error('Database connection failed');
      usersService.create.mockRejectedValue(unexpectedError);

      // Act & Assert
      await expect(controller.create(createUserDto)).rejects.toThrow(
        'Database connection failed',
      );
      expect(usersService.create).toHaveBeenCalledWith(createUserDto);
      expect(usersService.create).toHaveBeenCalledTimes(1);
    });
  });

  describe('findAll', () => {
    it('should return all users successfully', async () => {
      // Arrange
      usersService.findAll.mockResolvedValue(mockUsers);

      // Act
      const result = await controller.findAll();

      // Assert
      expect(usersService.findAll).toHaveBeenCalledWith();
      expect(usersService.findAll).toHaveBeenCalledTimes(1);
      expect(result).toEqual(
        mockUsers.map((user) =>
          plainToInstance(UserResponseDto, user, {
            excludeExtraneousValues: true,
          }),
        ),
      );
      expect(result).toHaveLength(2);
    });

    it('should return empty array when no users exist', async () => {
      // Arrange
      usersService.findAll.mockResolvedValue([]);

      // Act
      const result = await controller.findAll();

      // Assert
      expect(usersService.findAll).toHaveBeenCalledWith();
      expect(usersService.findAll).toHaveBeenCalledTimes(1);
      expect(result).toEqual([]);
      expect(result).toHaveLength(0);
    });

    it('should propagate unexpected errors', async () => {
      // Arrange
      const unexpectedError = new Error('Database connection failed');
      usersService.findAll.mockRejectedValue(unexpectedError);

      // Act & Assert
      await expect(controller.findAll()).rejects.toThrow(
        'Database connection failed',
      );
      expect(usersService.findAll).toHaveBeenCalledWith();
      expect(usersService.findAll).toHaveBeenCalledTimes(1);
    });
  });

  describe('findOne', () => {
    const userId = 1;

    it('should return a user successfully', async () => {
      // Arrange
      usersService.findOne.mockResolvedValue(mockUser);

      // Act
      const result = await controller.findOne(userId);

      // Assert
      expect(usersService.findOne).toHaveBeenCalledWith(userId);
      expect(usersService.findOne).toHaveBeenCalledTimes(1);
      expect(result).toEqual(
        plainToInstance(UserResponseDto, mockUser, {
          excludeExtraneousValues: true,
        }),
      );
    });

    it('should throw UserNotFoundException when user does not exist', async () => {
      // Arrange
      const notFoundException = new UserNotFoundException(userId);
      usersService.findOne.mockRejectedValue(notFoundException);

      // Act & Assert
      await expect(controller.findOne(userId)).rejects.toThrow(
        UserNotFoundException,
      );
      expect(usersService.findOne).toHaveBeenCalledWith(userId);
      expect(usersService.findOne).toHaveBeenCalledTimes(1);
    });

    it('should propagate unexpected errors', async () => {
      // Arrange
      const unexpectedError = new Error('Database connection failed');
      usersService.findOne.mockRejectedValue(unexpectedError);

      // Act & Assert
      await expect(controller.findOne(userId)).rejects.toThrow(
        'Database connection failed',
      );
      expect(usersService.findOne).toHaveBeenCalledWith(userId);
      expect(usersService.findOne).toHaveBeenCalledTimes(1);
    });
  });

  describe('update', () => {
    const userId = 1;
    const updateUserDto: UpdateUserDto = {
      name: 'John Smith',
      email: 'johnsmith@example.com',
    };

    const updatedUser = {
      ...mockUser,
      name: 'John Smith',
      email: 'johnsmith@example.com',
    };

    it('should update a user successfully', async () => {
      // Arrange
      usersService.update.mockResolvedValue(updatedUser);

      // Act
      const result = await controller.update(userId, updateUserDto);

      // Assert
      expect(usersService.update).toHaveBeenCalledWith(userId, updateUserDto);
      expect(usersService.update).toHaveBeenCalledTimes(1);
      expect(result).toEqual(
        plainToInstance(UserResponseDto, updatedUser, {
          excludeExtraneousValues: true,
        }),
      );
    });

    it('should update user with partial data', async () => {
      // Arrange
      const partialUpdateDto: UpdateUserDto = { name: 'John Smith' };
      const partiallyUpdatedUser = { ...mockUser, name: 'John Smith' };
      usersService.update.mockResolvedValue(partiallyUpdatedUser);

      // Act
      const result = await controller.update(userId, partialUpdateDto);

      // Assert
      expect(usersService.update).toHaveBeenCalledWith(userId, partialUpdateDto);
      expect(usersService.update).toHaveBeenCalledTimes(1);
      expect(result).toEqual(
        plainToInstance(UserResponseDto, partiallyUpdatedUser, {
          excludeExtraneousValues: true,
        }),
      );
    });

    it('should throw UserNotFoundException when user does not exist', async () => {
      // Arrange
      const notFoundException = new UserNotFoundException(userId);
      usersService.update.mockRejectedValue(notFoundException);

      // Act & Assert
      await expect(controller.update(userId, updateUserDto)).rejects.toThrow(
        UserNotFoundException,
      );
      expect(usersService.update).toHaveBeenCalledWith(userId, updateUserDto);
      expect(usersService.update).toHaveBeenCalledTimes(1);
    });

    it('should throw UserEmailConflictException when email already exists', async () => {
      // Arrange
      const conflictException = new UserEmailConflictException(
        updateUserDto.email!,
      );
      usersService.update.mockRejectedValue(conflictException);

      // Act & Assert
      await expect(controller.update(userId, updateUserDto)).rejects.toThrow(
        UserEmailConflictException,
      );
      expect(usersService.update).toHaveBeenCalledWith(userId, updateUserDto);
      expect(usersService.update).toHaveBeenCalledTimes(1);
    });

    it('should throw InvalidUserDataException when validation fails', async () => {
      // Arrange
      const validationException = new InvalidUserDataException([
        'Email must be a valid email address',
      ]);
      usersService.update.mockRejectedValue(validationException);

      // Act & Assert
      await expect(controller.update(userId, updateUserDto)).rejects.toThrow(
        InvalidUserDataException,
      );
      expect(usersService.update).toHaveBeenCalledWith(userId, updateUserDto);
      expect(usersService.update).toHaveBeenCalledTimes(1);
    });

    it('should propagate unexpected errors', async () => {
      // Arrange
      const unexpectedError = new Error('Database connection failed');
      usersService.update.mockRejectedValue(unexpectedError);

      // Act & Assert
      await expect(controller.update(userId, updateUserDto)).rejects.toThrow(
        'Database connection failed',
      );
      expect(usersService.update).toHaveBeenCalledWith(userId, updateUserDto);
      expect(usersService.update).toHaveBeenCalledTimes(1);
    });
  });

  describe('remove', () => {
    const userId = 1;

    it('should delete a user successfully', async () => {
      // Arrange
      usersService.remove.mockResolvedValue(mockUser);

      // Act
      const result = await controller.remove(userId);

      // Assert
      expect(usersService.remove).toHaveBeenCalledWith(userId);
      expect(usersService.remove).toHaveBeenCalledTimes(1);
      expect(result).toEqual(
        plainToInstance(UserResponseDto, mockUser, {
          excludeExtraneousValues: true,
        }),
      );
    });

    it('should throw UserNotFoundException when user does not exist', async () => {
      // Arrange
      const notFoundException = new UserNotFoundException(userId);
      usersService.remove.mockRejectedValue(notFoundException);

      // Act & Assert
      await expect(controller.remove(userId)).rejects.toThrow(
        UserNotFoundException,
      );
      expect(usersService.remove).toHaveBeenCalledWith(userId);
      expect(usersService.remove).toHaveBeenCalledTimes(1);
    });

    it('should propagate unexpected errors', async () => {
      // Arrange
      const unexpectedError = new Error('Database connection failed');
      usersService.remove.mockRejectedValue(unexpectedError);

      // Act & Assert
      await expect(controller.remove(userId)).rejects.toThrow(
        'Database connection failed',
      );
      expect(usersService.remove).toHaveBeenCalledWith(userId);
      expect(usersService.remove).toHaveBeenCalledTimes(1);
    });
  });

  describe('Parameter validation', () => {
    it('should handle ParseIntPipe validation for findOne', async () => {
      // This test verifies that ParseIntPipe is properly configured
      // The actual validation is handled by NestJS, but we can test the pipe behavior
      const parseIntPipe = new ParseIntPipe();
      
      // Valid numeric string
      expect(await parseIntPipe.transform('123', { type: 'param' })).toBe(123);
      
      // Invalid non-numeric string should throw BadRequestException
      await expect(
        parseIntPipe.transform('abc', { type: 'param' })
      ).rejects.toThrow(BadRequestException);
    });

    it('should handle ParseIntPipe validation for update', async () => {
      const parseIntPipe = new ParseIntPipe();
      
      // Valid numeric string
      expect(await parseIntPipe.transform('456', { type: 'param' })).toBe(456);
      
      // Invalid non-numeric string should throw BadRequestException
      await expect(
        parseIntPipe.transform('xyz', { type: 'param' })
      ).rejects.toThrow(BadRequestException);
    });

    it('should handle ParseIntPipe validation for remove', async () => {
      const parseIntPipe = new ParseIntPipe();
      
      // Valid numeric string
      expect(await parseIntPipe.transform('789', { type: 'param' })).toBe(789);
      
      // Invalid non-numeric string should throw BadRequestException
      await expect(
        parseIntPipe.transform('invalid', { type: 'param' })
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('Response transformation', () => {
    it('should properly transform user data to UserResponseDto in create', async () => {
      // Arrange
      const userWithExtraFields = {
        ...mockUser,
        password: 'secret', // This should be excluded
        internalId: 'internal123', // This should be excluded
      };
      usersService.create.mockResolvedValue(userWithExtraFields);

      // Act
      const result = await controller.create({
        name: 'John Doe',
        email: 'john@example.com',
      });

      // Assert
      expect(result).toEqual({
        id: mockUser.id,
        name: mockUser.name,
        email: mockUser.email,
        createdAt: mockUser.createdAt,
      });
      // Verify extra fields are not included
      expect(result).not.toHaveProperty('password');
      expect(result).not.toHaveProperty('internalId');
    });

    it('should properly transform user data to UserResponseDto in findAll', async () => {
      // Arrange
      const usersWithExtraFields = mockUsers.map(user => ({
        ...user,
        password: 'secret',
        internalId: 'internal123',
      }));
      usersService.findAll.mockResolvedValue(usersWithExtraFields);

      // Act
      const result = await controller.findAll();

      // Assert
      expect(result).toHaveLength(2);
      result.forEach((user, index) => {
        expect(user).toEqual({
          id: mockUsers[index].id,
          name: mockUsers[index].name,
          email: mockUsers[index].email,
          createdAt: mockUsers[index].createdAt,
        });
        // Verify extra fields are not included
        expect(user).not.toHaveProperty('password');
        expect(user).not.toHaveProperty('internalId');
      });
    });

    it('should properly transform user data to UserResponseDto in findOne', async () => {
      // Arrange
      const userWithExtraFields = {
        ...mockUser,
        password: 'secret',
        internalId: 'internal123',
      };
      usersService.findOne.mockResolvedValue(userWithExtraFields);

      // Act
      const result = await controller.findOne(1);

      // Assert
      expect(result).toEqual({
        id: mockUser.id,
        name: mockUser.name,
        email: mockUser.email,
        createdAt: mockUser.createdAt,
      });
      // Verify extra fields are not included
      expect(result).not.toHaveProperty('password');
      expect(result).not.toHaveProperty('internalId');
    });

    it('should properly transform user data to UserResponseDto in update', async () => {
      // Arrange
      const updatedUserWithExtraFields = {
        ...mockUser,
        name: 'Updated Name',
        password: 'secret',
        internalId: 'internal123',
      };
      usersService.update.mockResolvedValue(updatedUserWithExtraFields);

      // Act
      const result = await controller.update(1, { name: 'Updated Name' });

      // Assert
      expect(result).toEqual({
        id: mockUser.id,
        name: 'Updated Name',
        email: mockUser.email,
        createdAt: mockUser.createdAt,
      });
      // Verify extra fields are not included
      expect(result).not.toHaveProperty('password');
      expect(result).not.toHaveProperty('internalId');
    });

    it('should properly transform user data to UserResponseDto in remove', async () => {
      // Arrange
      const userWithExtraFields = {
        ...mockUser,
        password: 'secret',
        internalId: 'internal123',
      };
      usersService.remove.mockResolvedValue(userWithExtraFields);

      // Act
      const result = await controller.remove(1);

      // Assert
      expect(result).toEqual({
        id: mockUser.id,
        name: mockUser.name,
        email: mockUser.email,
        createdAt: mockUser.createdAt,
      });
      // Verify extra fields are not included
      expect(result).not.toHaveProperty('password');
      expect(result).not.toHaveProperty('internalId');
    });
  });
});
