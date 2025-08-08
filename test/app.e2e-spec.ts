import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from './../src/app.module';
import { PrismaClient } from '@prisma/client';
import { GlobalExceptionFilter } from '../src/exceptions';

describe('User Management System (e2e)', () => {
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
      }),
    );

    // Configure global exception filter
    app.useGlobalFilters(new GlobalExceptionFilter());

    await app.init();

    // Initialize Prisma client for test database operations
    prisma = new PrismaClient({
      datasources: {
        db: {
          url: process.env.DATABASE_URL || 'postgresql://user:password@localhost:5433/nestdb',
        },
      },
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await app.close();
  });

  describe('User Creation Workflow (POST /users)', () => {
    it('should create a new user with valid data', async () => {
      const createUserDto = {
        name: 'John Doe',
        email: 'john@example.com',
      };

      const response = await request(app.getHttpServer())
        .post('/users')
        .send(createUserDto)
        .expect(201);

      expect(response.body).toMatchObject({
        id: expect.any(Number),
        name: 'John Doe',
        email: 'john@example.com',
        createdAt: expect.any(String),
      });

      // Verify user was actually created in database
      const userInDb = await prisma.user.findUnique({
        where: { email: 'john@example.com' },
      });
      expect(userInDb).toBeTruthy();
      expect(userInDb?.name).toBe('John Doe');
    });

    it('should return 409 when creating user with duplicate email', async () => {
      // First, create a user
      const createUserDto = {
        name: 'Jane Doe',
        email: 'jane@example.com',
      };

      await request(app.getHttpServer())
        .post('/users')
        .send(createUserDto)
        .expect(201);

      // Try to create another user with the same email
      const duplicateUserDto = {
        name: 'Jane Smith',
        email: 'jane@example.com',
      };

      const response = await request(app.getHttpServer())
        .post('/users')
        .send(duplicateUserDto)
        .expect(409);

      expect(response.body).toMatchObject({
        success: false,
        error: {
          message: expect.stringContaining('jane@example.com'),
          code: 'USER_EMAIL_CONFLICT',
          timestamp: expect.any(String),
          path: '/users',
        },
      });
    });

    it('should return 400 for invalid email format', async () => {
      const invalidUserDto = {
        name: 'Invalid User',
        email: 'invalid-email',
      };

      const response = await request(app.getHttpServer())
        .post('/users')
        .send(invalidUserDto)
        .expect(400);

      expect(response.body).toMatchObject({
        success: false,
        error: {
          message: expect.arrayContaining([
            expect.stringContaining('Email must be a valid email address'),
          ]),
          code: 'BAD_REQUEST',
          timestamp: expect.any(String),
          path: '/users',
          details: expect.objectContaining({
            message: expect.arrayContaining([
              expect.stringContaining('Email must be a valid email address'),
            ]),
          }),
        },
      });
    });

    it('should return 400 for missing required fields', async () => {
      const incompleteUserDto = {
        name: 'Incomplete User',
        // email is missing
      };

      const response = await request(app.getHttpServer())
        .post('/users')
        .send(incompleteUserDto)
        .expect(400);

      expect(response.body).toMatchObject({
        success: false,
        error: {
          message: expect.arrayContaining([
            expect.stringContaining('Email is required'),
          ]),
          code: 'BAD_REQUEST',
          timestamp: expect.any(String),
          path: '/users',
          details: expect.objectContaining({
            message: expect.arrayContaining([
              expect.stringContaining('Email is required'),
            ]),
          }),
        },
      });
    });

    it('should return 400 for name that is too short', async () => {
      const invalidUserDto = {
        name: 'A', // Too short
        email: 'short@example.com',
      };

      const response = await request(app.getHttpServer())
        .post('/users')
        .send(invalidUserDto)
        .expect(400);

      expect(response.body).toMatchObject({
        success: false,
        error: {
          message: expect.arrayContaining([
            expect.stringContaining('Name must be between 2 and 100 characters'),
          ]),
          code: 'BAD_REQUEST',
          timestamp: expect.any(String),
          path: '/users',
          details: expect.objectContaining({
            message: expect.arrayContaining([
              expect.stringContaining('Name must be between 2 and 100 characters'),
            ]),
          }),
        },
      });
    });

    it('should return 400 for extra fields not in DTO', async () => {
      const userWithExtraFields = {
        name: 'Valid User',
        email: 'valid@example.com',
        extraField: 'should not be allowed',
      };

      const response = await request(app.getHttpServer())
        .post('/users')
        .send(userWithExtraFields)
        .expect(400);

      expect(response.body).toMatchObject({
        success: false,
        error: {
          message: expect.arrayContaining([
            expect.stringContaining('property extraField should not exist'),
          ]),
          code: 'BAD_REQUEST',
          timestamp: expect.any(String),
          path: '/users',
        },
      });
    });
  });

  describe('User Retrieval Workflows (GET /users)', () => {
    beforeEach(async () => {
      // Create test users for retrieval tests
      await prisma.user.createMany({
        data: [
          { name: 'Alice Johnson', email: 'alice@example.com' },
          { name: 'Bob Smith', email: 'bob@example.com' },
          { name: 'Charlie Brown', email: 'charlie@example.com' },
        ],
      });
    });

    it('should retrieve all users', async () => {
      const response = await request(app.getHttpServer())
        .get('/users')
        .expect(200);

      expect(response.body).toHaveLength(3);
      expect(response.body).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            id: expect.any(Number),
            name: 'Alice Johnson',
            email: 'alice@example.com',
            createdAt: expect.any(String),
          }),
          expect.objectContaining({
            id: expect.any(Number),
            name: 'Bob Smith',
            email: 'bob@example.com',
            createdAt: expect.any(String),
          }),
          expect.objectContaining({
            id: expect.any(Number),
            name: 'Charlie Brown',
            email: 'charlie@example.com',
            createdAt: expect.any(String),
          }),
        ]),
      );
    });

    it('should return empty array when no users exist', async () => {
      // Clear all users first
      await prisma.user.deleteMany({});

      const response = await request(app.getHttpServer())
        .get('/users')
        .expect(200);

      expect(response.body).toEqual([]);
    });

    it('should retrieve a specific user by ID', async () => {
      const user = await prisma.user.findFirst({
        where: { email: 'alice@example.com' },
      });

      expect(user).toBeTruthy();
      expect(user).not.toBeNull();

      const response = await request(app.getHttpServer())
        .get(`/users/${user!.id}`)
        .expect(200);

      expect(response.body).toMatchObject({
        id: user!.id,
        name: 'Alice Johnson',
        email: 'alice@example.com',
        createdAt: expect.any(String),
      });
    });

    it('should return 404 for non-existent user ID', async () => {
      const nonExistentId = 99999;

      const response = await request(app.getHttpServer())
        .get(`/users/${nonExistentId}`)
        .expect(404);

      expect(response.body).toMatchObject({
        success: false,
        error: {
          message: `User with ID ${nonExistentId} not found`,
          code: 'USER_NOT_FOUND',
          timestamp: expect.any(String),
          path: `/users/${nonExistentId}`,
        },
      });
    });

    it('should return 400 for invalid user ID format', async () => {
      const invalidId = 'invalid-id';

      const response = await request(app.getHttpServer())
        .get(`/users/${invalidId}`)
        .expect(400);

      expect(response.body).toMatchObject({
        success: false,
        error: {
          message: 'Validation failed (numeric string is expected)',
          code: 'BAD_REQUEST',
          timestamp: expect.any(String),
          path: `/users/${invalidId}`,
        },
      });
    });
  });

  describe('User Update Workflow (PUT /users/:id)', () => {
    let testUser: any;

    beforeEach(async () => {
      // Create a test user for update tests
      testUser = await prisma.user.create({
        data: {
          name: 'Test User',
          email: 'test@example.com',
        },
      });
    });

    it('should update user with valid data', async () => {
      const updateUserDto = {
        name: 'Updated User',
        email: 'updated@example.com',
      };

      const response = await request(app.getHttpServer())
        .put(`/users/${testUser.id}`)
        .send(updateUserDto)
        .expect(200);

      expect(response.body).toMatchObject({
        id: testUser.id,
        name: 'Updated User',
        email: 'updated@example.com',
        createdAt: expect.any(String),
      });

      // Verify user was actually updated in database
      const updatedUser = await prisma.user.findUnique({
        where: { id: testUser.id },
      });
      expect(updatedUser).toBeTruthy();
      expect(updatedUser!.name).toBe('Updated User');
      expect(updatedUser!.email).toBe('updated@example.com');
    });

    it('should update user with partial data (name only)', async () => {
      const updateUserDto = {
        name: 'Partially Updated User',
      };

      const response = await request(app.getHttpServer())
        .put(`/users/${testUser.id}`)
        .send(updateUserDto)
        .expect(200);

      expect(response.body).toMatchObject({
        id: testUser.id,
        name: 'Partially Updated User',
        email: 'test@example.com', // Should remain unchanged
        createdAt: expect.any(String),
      });
    });

    it('should update user with partial data (email only)', async () => {
      const updateUserDto = {
        email: 'newemail@example.com',
      };

      const response = await request(app.getHttpServer())
        .put(`/users/${testUser.id}`)
        .send(updateUserDto)
        .expect(200);

      expect(response.body).toMatchObject({
        id: testUser.id,
        name: 'Test User', // Should remain unchanged
        email: 'newemail@example.com',
        createdAt: expect.any(String),
      });
    });

    it('should return 404 for non-existent user ID', async () => {
      const nonExistentId = 99999;
      const updateUserDto = {
        name: 'Updated User',
      };

      const response = await request(app.getHttpServer())
        .put(`/users/${nonExistentId}`)
        .send(updateUserDto)
        .expect(404);

      expect(response.body).toMatchObject({
        success: false,
        error: {
          message: `User with ID ${nonExistentId} not found`,
          code: 'USER_NOT_FOUND',
          timestamp: expect.any(String),
          path: `/users/${nonExistentId}`,
        },
      });
    });

    it('should return 409 for email conflict during update', async () => {
      // Create another user with a different email
      const anotherUser = await prisma.user.create({
        data: {
          name: 'Another User',
          email: 'another@example.com',
        },
      });

      // Try to update testUser with anotherUser's email
      const updateUserDto = {
        email: 'another@example.com',
      };

      const response = await request(app.getHttpServer())
        .put(`/users/${testUser.id}`)
        .send(updateUserDto)
        .expect(409);

      expect(response.body).toMatchObject({
        success: false,
        error: {
          message: expect.stringContaining('another@example.com'),
          code: 'USER_EMAIL_CONFLICT',
          timestamp: expect.any(String),
          path: `/users/${testUser.id}`,
        },
      });
    });

    it('should return 400 for invalid email format during update', async () => {
      const updateUserDto = {
        email: 'invalid-email-format',
      };

      const response = await request(app.getHttpServer())
        .put(`/users/${testUser.id}`)
        .send(updateUserDto)
        .expect(400);

      expect(response.body).toMatchObject({
        success: false,
        error: {
          message: expect.arrayContaining([
            expect.stringContaining('Email must be a valid email address'),
          ]),
          code: 'BAD_REQUEST',
          timestamp: expect.any(String),
          path: `/users/${testUser.id}`,
          details: expect.objectContaining({
            message: expect.arrayContaining([
              expect.stringContaining('Email must be a valid email address'),
            ]),
          }),
        },
      });
    });

    it('should return 400 for invalid name length during update', async () => {
      const updateUserDto = {
        name: 'A', // Too short
      };

      const response = await request(app.getHttpServer())
        .put(`/users/${testUser.id}`)
        .send(updateUserDto)
        .expect(400);

      expect(response.body).toMatchObject({
        success: false,
        error: {
          message: expect.arrayContaining([
            expect.stringContaining('Name must be between 2 and 100 characters'),
          ]),
          code: 'BAD_REQUEST',
          timestamp: expect.any(String),
          path: `/users/${testUser.id}`,
          details: expect.objectContaining({
            message: expect.arrayContaining([
              expect.stringContaining('Name must be between 2 and 100 characters'),
            ]),
          }),
        },
      });
    });
  });

  describe('User Deletion Workflow (DELETE /users/:id)', () => {
    let testUser: any;

    beforeEach(async () => {
      // Create a test user for deletion tests
      testUser = await prisma.user.create({
        data: {
          name: 'User To Delete',
          email: 'delete@example.com',
        },
      });
    });

    it('should delete user with valid ID', async () => {
      const response = await request(app.getHttpServer())
        .delete(`/users/${testUser.id}`)
        .expect(200);

      expect(response.body).toMatchObject({
        id: testUser.id,
        name: 'User To Delete',
        email: 'delete@example.com',
        createdAt: expect.any(String),
      });

      // Verify user was actually deleted from database
      const deletedUser = await prisma.user.findUnique({
        where: { id: testUser.id },
      });
      expect(deletedUser).toBeNull();
    });

    it('should return 404 for non-existent user ID', async () => {
      const nonExistentId = 99999;

      const response = await request(app.getHttpServer())
        .delete(`/users/${nonExistentId}`)
        .expect(404);

      expect(response.body).toMatchObject({
        success: false,
        error: {
          message: `User with ID ${nonExistentId} not found`,
          code: 'USER_NOT_FOUND',
          timestamp: expect.any(String),
          path: `/users/${nonExistentId}`,
        },
      });
    });

    it('should return 400 for invalid user ID format', async () => {
      const invalidId = 'invalid-id';

      const response = await request(app.getHttpServer())
        .delete(`/users/${invalidId}`)
        .expect(400);

      expect(response.body).toMatchObject({
        success: false,
        error: {
          message: 'Validation failed (numeric string is expected)',
          code: 'BAD_REQUEST',
          timestamp: expect.any(String),
          path: `/users/${invalidId}`,
        },
      });
    });

    it('should return 404 when trying to delete already deleted user', async () => {
      // First delete the user
      await request(app.getHttpServer())
        .delete(`/users/${testUser.id}`)
        .expect(200);

      // Try to delete the same user again
      const response = await request(app.getHttpServer())
        .delete(`/users/${testUser.id}`)
        .expect(404);

      expect(response.body).toMatchObject({
        success: false,
        error: {
          message: `User with ID ${testUser.id} not found`,
          code: 'USER_NOT_FOUND',
          timestamp: expect.any(String),
          path: `/users/${testUser.id}`,
        },
      });
    });
  });

  describe('Complete Request/Response Cycles', () => {
    it('should handle complete user lifecycle (create, read, update, delete)', async () => {
      // 1. Create a user
      const createUserDto = {
        name: 'Lifecycle User',
        email: 'lifecycle@example.com',
      };

      const createResponse = await request(app.getHttpServer())
        .post('/users')
        .send(createUserDto)
        .expect(201);

      const userId = createResponse.body.id;
      expect(createResponse.body).toMatchObject({
        id: userId,
        name: 'Lifecycle User',
        email: 'lifecycle@example.com',
        createdAt: expect.any(String),
      });

      // 2. Read the created user
      const readResponse = await request(app.getHttpServer())
        .get(`/users/${userId}`)
        .expect(200);

      expect(readResponse.body).toMatchObject({
        id: userId,
        name: 'Lifecycle User',
        email: 'lifecycle@example.com',
        createdAt: expect.any(String),
      });

      // 3. Update the user
      const updateUserDto = {
        name: 'Updated Lifecycle User',
        email: 'updated-lifecycle@example.com',
      };

      const updateResponse = await request(app.getHttpServer())
        .put(`/users/${userId}`)
        .send(updateUserDto)
        .expect(200);

      expect(updateResponse.body).toMatchObject({
        id: userId,
        name: 'Updated Lifecycle User',
        email: 'updated-lifecycle@example.com',
        createdAt: expect.any(String),
      });

      // 4. Verify the update by reading again
      const readAfterUpdateResponse = await request(app.getHttpServer())
        .get(`/users/${userId}`)
        .expect(200);

      expect(readAfterUpdateResponse.body).toMatchObject({
        id: userId,
        name: 'Updated Lifecycle User',
        email: 'updated-lifecycle@example.com',
        createdAt: expect.any(String),
      });

      // 5. Delete the user
      const deleteResponse = await request(app.getHttpServer())
        .delete(`/users/${userId}`)
        .expect(200);

      expect(deleteResponse.body).toMatchObject({
        id: userId,
        name: 'Updated Lifecycle User',
        email: 'updated-lifecycle@example.com',
        createdAt: expect.any(String),
      });

      // 6. Verify the user is deleted
      await request(app.getHttpServer())
        .get(`/users/${userId}`)
        .expect(404);
    });

    it('should handle multiple users operations', async () => {
      // Create multiple users
      const users = [
        { name: 'User One', email: 'user1@example.com' },
        { name: 'User Two', email: 'user2@example.com' },
        { name: 'User Three', email: 'user3@example.com' },
      ];

      const createdUsers: any[] = [];
      for (const user of users) {
        const response = await request(app.getHttpServer())
          .post('/users')
          .send(user)
          .expect(201);
        createdUsers.push(response.body);
      }

      // Verify all users are returned in GET /users
      const getAllResponse = await request(app.getHttpServer())
        .get('/users')
        .expect(200);

      expect(getAllResponse.body).toHaveLength(3);
      expect(getAllResponse.body).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ name: 'User One', email: 'user1@example.com' }),
          expect.objectContaining({ name: 'User Two', email: 'user2@example.com' }),
          expect.objectContaining({ name: 'User Three', email: 'user3@example.com' }),
        ]),
      );

      // Update one user
      const userToUpdate = createdUsers[0];
      await request(app.getHttpServer())
        .put(`/users/${userToUpdate.id}`)
        .send({ name: 'Updated User One' })
        .expect(200);

      // Delete one user
      const userToDelete = createdUsers[1];
      await request(app.getHttpServer())
        .delete(`/users/${userToDelete.id}`)
        .expect(200);

      // Verify final state
      const finalGetAllResponse = await request(app.getHttpServer())
        .get('/users')
        .expect(200);

      expect(finalGetAllResponse.body).toHaveLength(2);
      expect(finalGetAllResponse.body).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ name: 'Updated User One', email: 'user1@example.com' }),
          expect.objectContaining({ name: 'User Three', email: 'user3@example.com' }),
        ]),
      );
    });

    it('should maintain data consistency across operations', async () => {
      // Create a user
      const createResponse = await request(app.getHttpServer())
        .post('/users')
        .send({ name: 'Consistency User', email: 'consistency@example.com' })
        .expect(201);

      const userId = createResponse.body.id;
      const originalCreatedAt = createResponse.body.createdAt;

      // Update the user multiple times
      await request(app.getHttpServer())
        .put(`/users/${userId}`)
        .send({ name: 'Updated Name 1' })
        .expect(200);

      await request(app.getHttpServer())
        .put(`/users/${userId}`)
        .send({ email: 'updated1@example.com' })
        .expect(200);

      await request(app.getHttpServer())
        .put(`/users/${userId}`)
        .send({ name: 'Final Name', email: 'final@example.com' })
        .expect(200);

      // Verify final state
      const finalResponse = await request(app.getHttpServer())
        .get(`/users/${userId}`)
        .expect(200);

      expect(finalResponse.body).toMatchObject({
        id: userId,
        name: 'Final Name',
        email: 'final@example.com',
        createdAt: originalCreatedAt, // Should remain unchanged
      });

      // Verify the user exists in the database with correct data
      const userInDb = await prisma.user.findUnique({
        where: { id: userId },
      });

      expect(userInDb).toMatchObject({
        id: userId,
        name: 'Final Name',
        email: 'final@example.com',
      });
    });
  });
});
