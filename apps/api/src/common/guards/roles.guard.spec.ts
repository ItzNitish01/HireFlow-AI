import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '@prisma/client';
import { RolesGuard } from './roles.guard';

describe('RolesGuard', () => {
  let guard: RolesGuard;
  let reflector: Reflector;

  beforeEach(() => {
    reflector = new Reflector();
    guard = new RolesGuard(reflector);
  });

  const mockContext = (userRole?: UserRole): ExecutionContext =>
    ({
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({ user: userRole ? { role: userRole } : undefined }),
      }),
    }) as unknown as ExecutionContext;

  it('allows access when no roles are required', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
    expect(guard.canActivate(mockContext(UserRole.CANDIDATE))).toBe(true);
  });

  it('allows access when user has required role', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([UserRole.RECRUITER]);
    expect(guard.canActivate(mockContext(UserRole.RECRUITER))).toBe(true);
  });

  it('denies access when candidate accesses recruiter route', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([UserRole.RECRUITER]);
    expect(() => guard.canActivate(mockContext(UserRole.CANDIDATE))).toThrow(ForbiddenException);
  });
});
