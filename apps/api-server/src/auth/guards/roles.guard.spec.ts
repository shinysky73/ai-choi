import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard.js';

describe('RolesGuard', () => {
  let guard: RolesGuard;
  const mockReflector = { getAllAndOverride: jest.fn() };

  const createMockContext = (user?: Record<string, unknown>) => {
    const request = { user };
    return {
      switchToHttp: () => ({ getRequest: () => request }),
      getHandler: () => ({}),
      getClass: () => ({}),
    } as unknown as ExecutionContext;
  };

  beforeEach(() => {
    guard = new RolesGuard(mockReflector as unknown as Reflector);
    jest.clearAllMocks();
  });

  it('should allow when no roles required', () => {
    mockReflector.getAllAndOverride.mockReturnValue(undefined);
    const context = createMockContext({ role: 'ADMIN' });
    expect(guard.canActivate(context)).toBe(true);
  });

  it('should allow when user has required role', () => {
    mockReflector.getAllAndOverride.mockReturnValue(['ADMIN', 'SUPER_ADMIN']);
    const context = createMockContext({
      sub: 'admin-1',
      role: 'SUPER_ADMIN',
      userType: 'ADMIN',
    });
    expect(guard.canActivate(context)).toBe(true);
  });

  it('should deny when user lacks required role', () => {
    mockReflector.getAllAndOverride.mockReturnValue(['SUPER_ADMIN']);
    const context = createMockContext({
      sub: 'admin-2',
      role: 'SUPPORT',
      userType: 'ADMIN',
    });
    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
  });
});
