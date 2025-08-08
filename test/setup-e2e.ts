import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.DATABASE_URL || 'postgresql://user:password@localhost:5433/nestdb_test',
    },
  },
});

beforeAll(async () => {
  // Ensure test database is clean before running tests
  await prisma.user.deleteMany({});
});

afterEach(async () => {
  // Clean up after each test
  await prisma.user.deleteMany({});
});

afterAll(async () => {
  // Clean up and disconnect after all tests
  await prisma.user.deleteMany({});
  await prisma.$disconnect();
});