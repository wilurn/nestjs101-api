import { Test, TestingModule } from '@nestjs/testing';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import {
  UserNotFoundException,
  UserEmailConflictException,
  InvalidUserDataException,
} from '../exceptions';

// Create mock functions
const mockUserCreate = jest.fn();
const mockUserFindMany = jest.fn();
const mockUserFindUnique = jest.fn();
const mockUserUpdate = jest.fn();
const mockUserDelete = jest.fn();

// Mock the PrismaClient
jest.mock('@prisma/client', () => ({
  PrismaClient: jest.fn().mockImplementation(() => ({
    user: {
      create: mockUserCreate,
      findMany: mockUserFindMany,
      findUnique: mockUserFindUnique,
      update: mockUserUpdate,
      delete: mockUserDelete,
    },
  })),
}));

// Import the service after mocking
import { UsersService } from './users.service';

describe('UsersService', () => {
  let service: UsersService;

  const mockUser = {
    id: 1,
    name: 'John Doe',
    email: 'john@example.com',
    createdAt: new Date('2025-01-08T10:00:00Z'),
  };

  const mockUser2 = {
    id: 2,
    name: 'Jane Smith',
    email: 'jane@example.com',
    createdAt: new Date('2025-01-08T11:00:00Z'),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [UsersService],
    }).compile();

    service = module.get<UsersService>(UsersService);

    // Clear all mocks before each test
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    const createUserDto: CreateUserDto = {
      name: 'John Doe',
      email: 'john@example.com',
    };

    it('should create a user successfully', async () => {
      mockUserFindUnique.mockResolvedValue(null);
      mockUserCreate.mockResolvedValue(mockUser);

      const result = await service.create(createUserDto);

      expect(mockUserFindUnique).toHaveBeenCalledWith({
        where: { email: 'john@example.com' },
      });
      expect(mockUserCreate).toHaveBeenCalledWith({
        data: {
          name: 'John Doe',
          email: 'john@example.com',
        },
      });
      expect(result).toEqual(mockUser);
    });

    it('should sanitize user data before creation', async () => {
      const createUserDtoWithSpaces: CreateUserDto = {
        name: '  John   Doe  ',
        email: 'JOHN@EXAMPLE.COM',
      };

      mockUserFindUnique.mockResolvedValue(null);
      mockUserCreate.mockResolvedValue(mockUser);

      await service.create(createUserDtoWithSpaces);

      expect(mockUserCreate).toHaveBeenCalledWith({
        data: {
          name: 'John Doe',
          email: 'john@example.com',
        },
      });
    });

    it('should throw UserEmailConflictException when email already exists', async () => {
      mockUserFindUnique.mockResolvedValue(mockUser);

      await expect(service.create(createUserDto)).rejects.toThrow(
        UserEmailConflictException,
      );
      expect(mockUserCreate).not.toHaveBeenCalled();
    });

    it('should throw InvalidUserDataException when name is missing', async () => {
      const invalidDto = { email: 'john@example.com' } as CreateUserDto;

      await expect(service.create(invalidDto)).rejects.toThrow(
        InvalidUserDataException,
      );
      expect(mockUserFindUnique).not.toHaveBeenCalled();
      expect(mockUserCreate).not.toHaveBeenCalled();
    });

    it('should throw InvalidUserDataException when email is missing', async () => {
      const invalidDto = { name: 'John Doe' } as CreateUserDto;

      await expect(service.create(invalidDto)).rejects.toThrow(
        InvalidUserDataException,
      );
      expect(mockUserFindUnique).not.toHaveBeenCalled();
      expect(mockUserCreate).not.toHaveBeenCalled();
    });

    it('should throw InvalidUserDataException when name is too short', async () => {
      const invalidDto: CreateUserDto = {
        name: 'J',
        email: 'john@example.com',
      };

      await expect(service.create(invalidDto)).rejects.toThrow(
        InvalidUserDataException,
      );
    });

    it('should throw InvalidUserDataException when name is too long', async () => {
      const invalidDto: CreateUserDto = {
        name: 'J'.repeat(101),
        email: 'john@example.com',
      };

      await expect(service.create(invalidDto)).rejects.toThrow(
        InvalidUserDataException,
      );
    });

    it('should throw InvalidUserDataException when email format is invalid', async () => {
      const invalidDto: CreateUserDto = {
        name: 'John Doe',
        email: 'invalid-email',
      };

      await expect(service.create(invalidDto)).rejects.toThrow(
        InvalidUserDataException,
      );
    });

    it('should handle Prisma unique constraint violation', async () => {
      mockUserFindUnique.mockResolvedValue(null);
      const prismaError = {
        code: 'P2002',
        meta: { target: ['email'] },
      };
      mockUserCreate.mockRejectedValue(prismaError);

      await expect(service.create(createUserDto)).rejects.toThrow(
        UserEmailConflictException,
      );
    });

    it('should rethrow unexpected errors', async () => {
      mockUserFindUnique.mockResolvedValue(null);
      const unexpectedError = new Error('Database connection failed');
      mockUserCreate.mockRejectedValue(unexpectedError);

      await expect(service.create(createUserDto)).rejects.toThrow(
        'Database connection failed',
      );
    });
  });

  describe('findAll', () => {
    it('should return all users when database has users', async () => {
      const mockUsers = [mockUser, mockUser2];
      mockUserFindMany.mockResolvedValue(mockUsers);

      const result = await service.findAll();

      expect(mockUserFindMany).toHaveBeenCalledWith();
      expect(result).toEqual(mockUsers);
    });

    it('should return empty array when database is empty', async () => {
      mockUserFindMany.mockResolvedValue([]);

      const result = await service.findAll();

      expect(mockUserFindMany).toHaveBeenCalledWith();
      expect(result).toEqual([]);
    });

    it('should rethrow database errors', async () => {
      const dbError = new Error('Database connection failed');
      mockUserFindMany.mockRejectedValue(dbError);

      await expect(service.findAll()).rejects.toThrow(
        'Database connection failed',
      );
    });
  });

  describe('findOne', () => {
    it('should return user when found', async () => {
      mockUserFindUnique.mockResolvedValue(mockUser);

      const result = await service.findOne(1);

      expect(mockUserFindUnique).toHaveBeenCalledWith({
        where: { id: 1 },
      });
      expect(result).toEqual(mockUser);
    });

    it('should throw UserNotFoundException when user not found', async () => {
      mockUserFindUnique.mockResolvedValue(null);

      await expect(service.findOne(999)).rejects.toThrow(
        UserNotFoundException,
      );
      expect(mockUserFindUnique).toHaveBeenCalledWith({
        where: { id: 999 },
      });
    });

    it('should rethrow database errors', async () => {
      const dbError = new Error('Database connection failed');
      mockUserFindUnique.mockRejectedValue(dbError);

      await expect(service.findOne(1)).rejects.toThrow(
        'Database connection failed',
      );
    });
  });

  describe('findByEmail', () => {
    it('should return user when found by email', async () => {
      mockUserFindUnique.mockResolvedValue(mockUser);

      const result = await service.findByEmail('john@example.com');

      expect(mockUserFindUnique).toHaveBeenCalledWith({
        where: { email: 'john@example.com' },
      });
      expect(result).toEqual(mockUser);
    });

    it('should return null when user not found by email', async () => {
      mockUserFindUnique.mockResolvedValue(null);

      const result = await service.findByEmail('nonexistent@example.com');

      expect(mockUserFindUnique).toHaveBeenCalledWith({
        where: { email: 'nonexistent@example.com' },
      });
      expect(result).toBeNull();
    });

    it('should rethrow database errors', async () => {
      const dbError = new Error('Database connection failed');
      mockUserFindUnique.mockRejectedValue(dbError);

      await expect(service.findByEmail('john@example.com')).rejects.toThrow(
        'Database connection failed',
      );
    });
  });

  describe('update', () => {
    const updateUserDto: UpdateUserDto = {
      name: 'John Smith',
      email: 'johnsmith@example.com',
    };

    it('should update user successfully', async () => {
      const updatedUser = { ...mockUser, ...updateUserDto };
      mockUserFindUnique
        .mockResolvedValueOnce(mockUser) // findOne call
        .mockResolvedValueOnce(null); // findByEmail call
      mockUserUpdate.mockResolvedValue(updatedUser);

      const result = await service.update(1, updateUserDto);

      expect(mockUserFindUnique).toHaveBeenCalledWith({
        where: { id: 1 },
      });
      expect(mockUserFindUnique).toHaveBeenCalledWith({
        where: { email: 'johnsmith@example.com' },
      });
      expect(mockUserUpdate).toHaveBeenCalledWith({
        where: { id: 1 },
        data: {
          name: 'John Smith',
          email: 'johnsmith@example.com',
        },
      });
      expect(result).toEqual(updatedUser);
    });

    it('should update only name when email is not provided', async () => {
      const partialUpdateDto: UpdateUserDto = { name: 'John Smith' };
      const updatedUser = { ...mockUser, name: 'John Smith' };
      mockUserFindUnique.mockResolvedValue(mockUser);
      mockUserUpdate.mockResolvedValue(updatedUser);

      const result = await service.update(1, partialUpdateDto);

      expect(mockUserUpdate).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { name: 'John Smith' },
      });
      expect(result).toEqual(updatedUser);
    });

    it('should update only email when name is not provided', async () => {
      const partialUpdateDto: UpdateUserDto = {
        email: 'johnsmith@example.com',
      };
      const updatedUser = { ...mockUser, email: 'johnsmith@example.com' };
      mockUserFindUnique
        .mockResolvedValueOnce(mockUser) // findOne call
        .mockResolvedValueOnce(null); // findByEmail call
      mockUserUpdate.mockResolvedValue(updatedUser);

      const result = await service.update(1, partialUpdateDto);

      expect(mockUserUpdate).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { email: 'johnsmith@example.com' },
      });
      expect(result).toEqual(updatedUser);
    });

    it('should sanitize data before update', async () => {
      const updateDtoWithSpaces: UpdateUserDto = {
        name: '  John   Smith  ',
        email: 'JOHNSMITH@EXAMPLE.COM',
      };
      const updatedUser = { ...mockUser, name: 'John Smith', email: 'johnsmith@example.com' };
      mockUserFindUnique
        .mockResolvedValueOnce(mockUser) // findOne call
        .mockResolvedValueOnce(null); // findByEmail call
      mockUserUpdate.mockResolvedValue(updatedUser);

      await service.update(1, updateDtoWithSpaces);

      expect(mockUserUpdate).toHaveBeenCalledWith({
        where: { id: 1 },
        data: {
          name: 'John Smith',
          email: 'johnsmith@example.com',
        },
      });
    });

    it('should throw UserNotFoundException when user does not exist', async () => {
      mockUserFindUnique.mockResolvedValue(null);

      await expect(service.update(999, updateUserDto)).rejects.toThrow(
        UserNotFoundException,
      );
      expect(mockUserUpdate).not.toHaveBeenCalled();
    });

    it('should throw UserEmailConflictException when email conflicts with another user', async () => {
      mockUserFindUnique
        .mockResolvedValueOnce(mockUser) // findOne call
        .mockResolvedValueOnce(mockUser2); // findByEmail call - different user with same email

      await expect(service.update(1, updateUserDto)).rejects.toThrow(
        UserEmailConflictException,
      );
      expect(mockUserUpdate).not.toHaveBeenCalled();
    });

    it('should allow updating to same email (no conflict with self)', async () => {
      const sameEmailUpdate: UpdateUserDto = {
        name: 'John Smith',
        email: 'john@example.com', // same email as current user
      };
      const updatedUser = { ...mockUser, name: 'John Smith' };
      mockUserFindUnique
        .mockResolvedValueOnce(mockUser) // findOne call
        .mockResolvedValueOnce(mockUser); // findByEmail call - same user
      mockUserUpdate.mockResolvedValue(updatedUser);

      const result = await service.update(1, sameEmailUpdate);

      expect(result).toEqual(updatedUser);
      expect(mockUserUpdate).toHaveBeenCalled();
    });

    it('should throw InvalidUserDataException when name is too short', async () => {
      const invalidDto: UpdateUserDto = { name: 'J' };
      mockUserFindUnique.mockResolvedValue(mockUser);

      await expect(service.update(1, invalidDto)).rejects.toThrow(
        InvalidUserDataException,
      );
      expect(mockUserUpdate).not.toHaveBeenCalled();
    });

    it('should throw InvalidUserDataException when email format is invalid', async () => {
      const invalidDto: UpdateUserDto = { email: 'invalid-email' };
      mockUserFindUnique.mockResolvedValue(mockUser);

      await expect(service.update(1, invalidDto)).rejects.toThrow(
        InvalidUserDataException,
      );
      expect(mockUserUpdate).not.toHaveBeenCalled();
    });

    it('should handle empty update data', async () => {
      const emptyDto: UpdateUserDto = {};
      mockUserFindUnique.mockResolvedValue(mockUser);
      mockUserUpdate.mockResolvedValue(mockUser);

      const result = await service.update(1, emptyDto);

      expect(mockUserUpdate).toHaveBeenCalledWith({
        where: { id: 1 },
        data: {},
      });
      expect(result).toEqual(mockUser);
    });

    it('should handle Prisma unique constraint violation', async () => {
      mockUserFindUnique
        .mockResolvedValueOnce(mockUser) // findOne call
        .mockResolvedValueOnce(null); // findByEmail call
      const prismaError = {
        code: 'P2002',
        meta: { target: ['email'] },
      };
      mockUserUpdate.mockRejectedValue(prismaError);

      await expect(service.update(1, updateUserDto)).rejects.toThrow(
        UserEmailConflictException,
      );
    });

    it('should handle Prisma record not found error', async () => {
      mockUserFindUnique.mockResolvedValue(mockUser);
      const prismaError = { code: 'P2025' };
      mockUserUpdate.mockRejectedValue(prismaError);

      await expect(service.update(1, updateUserDto)).rejects.toThrow(
        UserNotFoundException,
      );
    });

    it('should rethrow unexpected errors', async () => {
      mockUserFindUnique.mockResolvedValue(mockUser);
      const unexpectedError = new Error('Database connection failed');
      mockUserUpdate.mockRejectedValue(unexpectedError);

      await expect(service.update(1, updateUserDto)).rejects.toThrow(
        'Database connection failed',
      );
    });
  });

  describe('remove', () => {
    it('should remove user successfully', async () => {
      mockUserFindUnique.mockResolvedValue(mockUser);
      mockUserDelete.mockResolvedValue(mockUser);

      const result = await service.remove(1);

      expect(mockUserFindUnique).toHaveBeenCalledWith({
        where: { id: 1 },
      });
      expect(mockUserDelete).toHaveBeenCalledWith({
        where: { id: 1 },
      });
      expect(result).toEqual(mockUser);
    });

    it('should throw UserNotFoundException when user does not exist', async () => {
      mockUserFindUnique.mockResolvedValue(null);

      await expect(service.remove(999)).rejects.toThrow(
        UserNotFoundException,
      );
      expect(mockUserDelete).not.toHaveBeenCalled();
    });

    it('should handle Prisma record not found error', async () => {
      mockUserFindUnique.mockResolvedValue(mockUser);
      const prismaError = { code: 'P2025' };
      mockUserDelete.mockRejectedValue(prismaError);

      await expect(service.remove(1)).rejects.toThrow(UserNotFoundException);
    });

    it('should rethrow unexpected errors', async () => {
      mockUserFindUnique.mockResolvedValue(mockUser);
      const unexpectedError = new Error('Database connection failed');
      mockUserDelete.mockRejectedValue(unexpectedError);

      await expect(service.remove(1)).rejects.toThrow(
        'Database connection failed',
      );
    });
  });
});
