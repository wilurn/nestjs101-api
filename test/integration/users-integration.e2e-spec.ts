import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe, BadRequestException } from '@nestjs/common';
import { AppModule } from '../../src/app.module';
import { PrismaClient } from '@prisma/client';
import { GlobalExceptionFilter } from '../../src/exceptions';
import { LoggingInterceptor } from '../../src/common/interceptors/logging.interceptor';

describe('Users Integration Tests', () => {
  let app: INestApplication;
  let prisma: PrismaClient;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();

    // Configure the same validation pipe as in main.ts
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: {
          enableImplicitConversion: true,
        },
        disableErrorMessages: false,
        validationError: {
          target: false,
          value: false,
        },
        skipMissingProperties: false,
        skipNullProperties: false,
        skipUndefinedProperties: false,
        exceptionFactory: (errors) => {
          const formattedErrors = errors.map((error) => ({
            property: error.property,
            value: error.value,
            constraints: error.constraints,
            children: error.children && error.children.length > 0 ? error.children : undefined,
          }));
          
          return new BadRequestException({
            message: 'Validation failed',
            errors: formattedErrors,
            statusCode: 400,
          });
        },
      }),
    );

    // Configure global exception filter and logging interceptor
    app.useGlobalFilters(new GlobalExceptionFilter());
    app.useGlobalInterceptors(new LoggingInterceptor());

    await app.init();

    // Get Prisma client for database operations
    prisma = new PrismaClient();
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await app.close();
  });

  beforeEach(async () => {
    // Clean up database before each test
    await prisma.user.deleteMany();
  });

  describe('User Creation Business Logic', () => {
    it('should create user and handle duplicate email scenario', async () => {
      // Create first user
      const userData = { name: 'John Doe', email: 'john@example.com' };
      
      const firstUser = await prisma.user.create({ data: userData });
      expect(firstUser).toBeDefined();
      expect(firstUser.email).toBe(userData.email);
      expect(firstUser.name).toBe(userData.name);

      // Attempt to create duplicate user should fail
      await expect(
        prisma.user.create({ data: userData })
      ).rejects.toThrow();
    });

    it('should allow any string as email at database level', async () => {
      const invalidEmailData = { name: 'John Doe', email: 'invalid-email' };
      
      // Database level doesn't validate email format - that's handled at application level
      const user = await prisma.user.create({ data: invalidEmailData });
      expect(user).toBeDefined();
      expect(user.email).toBe('invalid-email');
      expect(user.name).toBe('John Doe');
    });
  });

  describe('User Update Business Logic', () => {
    it('should handle user update with email conflict', async () => {
      // Create two users
      const user1 = await prisma.user.create({
        data: { name: 'John Doe', email: 'john@example.com' }
      });
      
      const user2 = await prisma.user.create({
        data: { name: 'Jane Smith', email: 'jane@example.com' }
      });

      // Try to update user2 with user1's email - should fail
      await expect(
        prisma.user.update({
          where: { id: user2.id },
          data: { email: user1.email }
        })
      ).rejects.toThrow();
    });

    it('should successfully update user with unique email', async () => {
      const user = await prisma.user.create({
        data: { name: 'John Doe', email: 'john@example.com' }
      });

      const updatedUser = await prisma.user.update({
        where: { id: user.id },
        data: { email: 'john.doe@example.com', name: 'John Smith' }
      });

      expect(updatedUser.email).toBe('john.doe@example.com');
      expect(updatedUser.name).toBe('John Smith');
      expect(updatedUser.id).toBe(user.id);
    });
  });

  describe('User Retrieval Business Logic', () => {
    it('should handle empty database scenario', async () => {
      const users = await prisma.user.findMany();
      expect(users).toEqual([]);
    });

    it('should retrieve users in correct order', async () => {
      // Create multiple users sequentially to ensure order
      const alice = await prisma.user.create({ data: { name: 'Alice', email: 'alice@example.com' } });
      const bob = await prisma.user.create({ data: { name: 'Bob', email: 'bob@example.com' } });
      const charlie = await prisma.user.create({ data: { name: 'Charlie', email: 'charlie@example.com' } });

      const retrievedUsers = await prisma.user.findMany({
        orderBy: { createdAt: 'asc' }
      });

      expect(retrievedUsers).toHaveLength(3);
      expect(retrievedUsers[0].name).toBe('Alice');
      expect(retrievedUsers[1].name).toBe('Bob');
      expect(retrievedUsers[2].name).toBe('Charlie');
    });

    it('should handle user not found scenario', async () => {
      const nonExistentUser = await prisma.user.findUnique({
        where: { id: 999 }
      });

      expect(nonExistentUser).toBeNull();
    });
  });

  describe('User Deletion Business Logic', () => {
    it('should successfully delete existing user', async () => {
      const user = await prisma.user.create({
        data: { name: 'John Doe', email: 'john@example.com' }
      });

      const deletedUser = await prisma.user.delete({
        where: { id: user.id }
      });

      expect(deletedUser.id).toBe(user.id);

      // Verify user is actually deleted
      const foundUser = await prisma.user.findUnique({
        where: { id: user.id }
      });
      expect(foundUser).toBeNull();
    });

    it('should handle deletion of non-existent user', async () => {
      await expect(
        prisma.user.delete({
          where: { id: 999 }
        })
      ).rejects.toThrow();
    });
  });

  describe('Database Constraints and Data Integrity', () => {
    it('should enforce email uniqueness constraint', async () => {
      const userData = { name: 'John Doe', email: 'john@example.com' };
      
      await prisma.user.create({ data: userData });
      
      // Second user with same email should fail
      await expect(
        prisma.user.create({ data: { name: 'Jane Doe', email: userData.email } })
      ).rejects.toThrow();
    });

    it('should auto-generate timestamps', async () => {
      const beforeCreate = new Date();
      
      const user = await prisma.user.create({
        data: { name: 'John Doe', email: 'john@example.com' }
      });

      const afterCreate = new Date();

      expect(user.createdAt).toBeDefined();
      expect(user.createdAt.getTime()).toBeGreaterThanOrEqual(beforeCreate.getTime());
      expect(user.createdAt.getTime()).toBeLessThanOrEqual(afterCreate.getTime());
    });

    it('should auto-increment user IDs', async () => {
      const user1 = await prisma.user.create({
        data: { name: 'User 1', email: 'user1@example.com' }
      });

      const user2 = await prisma.user.create({
        data: { name: 'User 2', email: 'user2@example.com' }
      });

      expect(user2.id).toBeGreaterThan(user1.id);
    });
  });

  describe('Complex Business Scenarios', () => {
    it('should handle concurrent user creation attempts', async () => {
      const userData = { name: 'John Doe', email: 'john@example.com' };
      
      // Simulate concurrent creation attempts
      const promises = [
        prisma.user.create({ data: userData }),
        prisma.user.create({ data: userData }),
        prisma.user.create({ data: userData }),
      ];

      // Only one should succeed, others should fail
      const results = await Promise.allSettled(promises);
      
      const successful = results.filter(result => result.status === 'fulfilled');
      const failed = results.filter(result => result.status === 'rejected');

      expect(successful).toHaveLength(1);
      expect(failed).toHaveLength(2);
    });

    it('should maintain data consistency during updates', async () => {
      const user = await prisma.user.create({
        data: { name: 'John Doe', email: 'john@example.com' }
      });

      // Update user multiple times
      const updates = [
        { name: 'John Smith' },
        { email: 'john.smith@example.com' },
        { name: 'John Johnson', email: 'john.johnson@example.com' },
      ];

      for (const update of updates) {
        await prisma.user.update({
          where: { id: user.id },
          data: update
        });
      }

      const finalUser = await prisma.user.findUnique({
        where: { id: user.id }
      });

      expect(finalUser?.name).toBe('John Johnson');
      expect(finalUser?.email).toBe('john.johnson@example.com');
      expect(finalUser?.id).toBe(user.id);
    });

    it('should handle bulk operations correctly', async () => {
      // Create multiple users
      const usersData = [
        { name: 'Alice', email: 'alice@example.com' },
        { name: 'Bob', email: 'bob@example.com' },
        { name: 'Charlie', email: 'charlie@example.com' },
      ];

      for (const userData of usersData) {
        await prisma.user.create({ data: userData });
      }

      // Verify all users were created
      const users = await prisma.user.findMany();
      expect(users).toHaveLength(3);

      // Delete all users
      await prisma.user.deleteMany();

      // Verify all users were deleted
      const remainingUsers = await prisma.user.findMany();
      expect(remainingUsers).toHaveLength(0);
    });
  });
});