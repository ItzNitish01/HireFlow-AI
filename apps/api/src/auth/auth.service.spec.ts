import { BadRequestException, ConflictException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { UserRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let prisma: jest.Mocked<PrismaService>;
  let jwtService: jest.Mocked<JwtService>;
  let configService: jest.Mocked<ConfigService>;

  beforeEach(() => {
    prisma = {
      user: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      refreshToken: {
        create: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      $transaction: jest.fn(),
    } as unknown as jest.Mocked<PrismaService>;

    jwtService = {
      signAsync: jest.fn().mockResolvedValue('mock-jwt-access-token'),
    } as unknown as jest.Mocked<JwtService>;

    configService = {
      get: jest.fn((key: string) => {
        if (key === 'JWT_ACCESS_SECRET') return 'test-secret-key-min-16';
        if (key === 'NODE_ENV') return 'test';
        return undefined;
      }),
    } as unknown as jest.Mocked<ConfigService>;

    service = new AuthService(prisma, jwtService, configService);
  });

  it('rejects duplicate email registration', async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValue({ id: 'u1' });
    await expect(
      service.register({
        email: 'dup@example.com',
        password: 'Password123!',
        fullName: 'Dup User',
        role: UserRole.CANDIDATE,
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('rejects admin registration', async () => {
    (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);
    await expect(
      service.register({
        email: 'admin@example.com',
        password: 'Password123!',
        fullName: 'Admin',
        role: UserRole.ADMIN,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects invalid login password', async () => {
    const hash = await bcrypt.hash('CorrectPass123!', 10);
    (prisma.user.findUnique as jest.Mock).mockResolvedValue({
      id: 'u1',
      email: 'a@example.com',
      passwordHash: hash,
      isActive: true,
      role: UserRole.CANDIDATE,
    });

    await expect(
      service.login({ email: 'a@example.com', password: 'WrongPassword!' }),
    ).rejects.toThrow(UnauthorizedException);
  });
});
