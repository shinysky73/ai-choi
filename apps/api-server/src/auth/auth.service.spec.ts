import { Test, TestingModule } from '@nestjs/testing';
import {
  UnauthorizedException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AuthService } from './auth.service.js';
import { CognitoService } from './cognito.service.js';
import { PrismaService } from '../prisma.service.js';

jest.mock('../prisma.service.js', () => ({ PrismaService: jest.fn() }));
jest.mock('./cognito.service.js', () => ({ CognitoService: jest.fn() }));

const mockPrismaClient = {
  customer: { findFirst: jest.fn(), findUnique: jest.fn(), update: jest.fn() },
  adminUser: { findFirst: jest.fn(), findUnique: jest.fn(), update: jest.fn() },
  googleOAuthSession: {
    create: jest.fn(),
    findUnique: jest.fn(),
    delete: jest.fn(),
  },
  refreshToken: {
    create: jest.fn(),
    findFirst: jest.fn(),
    update: jest.fn(),
    updateMany: jest.fn(),
  },
};

const mockCognitoService = {
  getAuthorizationUrl: jest.fn(),
  exchangeCodeForTokens: jest.fn(),
  getUserInfo: jest.fn(),
};

const mockJwtService = {
  signAsync: jest.fn(),
  verifyAsync: jest.fn(),
};

describe('AuthService', () => {
  let service: AuthService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: { client: mockPrismaClient } },
        { provide: CognitoService, useValue: mockCognitoService },
        { provide: JwtService, useValue: mockJwtService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    jest.clearAllMocks();
  });

  describe('initiateGoogleLogin (customer)', () => {
    it('should create OAuth session and return authorization URL', async () => {
      mockPrismaClient.googleOAuthSession.create.mockResolvedValue({
        state: 'random-state',
      });
      mockCognitoService.getAuthorizationUrl.mockReturnValue(
        'https://cognito.example.com/oauth2/authorize?state=random-state',
      );

      const result = await service.initiateGoogleLogin(
        'CUSTOMER',
        'http://localhost/auth/google/callback',
      );

      expect(result.url).toContain('oauth2/authorize');
      expect(
        mockPrismaClient.googleOAuthSession.create,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ userType: 'CUSTOMER' }),
        }),
      );
    });
  });

  describe('handleGoogleCallback (customer)', () => {
    const callbackParams = {
      code: 'auth-code',
      state: 'valid-state',
      redirectUri: 'http://localhost/auth/google/callback',
    };

    it('should authenticate registered customer and return tokens', async () => {
      // Valid session
      mockPrismaClient.googleOAuthSession.findUnique.mockResolvedValue({
        state: 'valid-state',
        userType: 'CUSTOMER',
        expiresAt: new Date(Date.now() + 600000),
      });
      mockPrismaClient.googleOAuthSession.delete.mockResolvedValue({});

      // Cognito returns tokens and user info
      mockCognitoService.exchangeCodeForTokens.mockResolvedValue({
        access_token: 'cognito-access-token',
      });
      mockCognitoService.getUserInfo.mockResolvedValue({
        sub: 'google-sub-123',
        email: 'customer@abc.com',
        name: 'Customer',
      });

      // Customer found in DB
      mockPrismaClient.customer.findFirst.mockResolvedValue({
        id: 'cust-1',
        email: 'customer@abc.com',
        customerName: 'ABC',
        status: 'ACTIVE',
        googleId: null,
      });
      mockPrismaClient.customer.update.mockResolvedValue({
        id: 'cust-1',
        googleId: 'google-sub-123',
      });

      // JWT tokens
      mockJwtService.signAsync
        .mockResolvedValueOnce('access-token-jwt')
        .mockResolvedValueOnce('refresh-token-jwt');
      mockPrismaClient.refreshToken.create.mockResolvedValue({});

      const result = await service.handleGoogleCallback(
        'CUSTOMER',
        callbackParams,
      );

      expect(result.accessToken).toBe('access-token-jwt');
      expect(result.refreshToken).toBe('refresh-token-jwt');
      expect(result.user.email).toBe('customer@abc.com');
    });

    it('should throw BadRequestException on invalid state', async () => {
      mockPrismaClient.googleOAuthSession.findUnique.mockResolvedValue(null);

      await expect(
        service.handleGoogleCallback('CUSTOMER', callbackParams),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException on expired state', async () => {
      mockPrismaClient.googleOAuthSession.findUnique.mockResolvedValue({
        state: 'valid-state',
        userType: 'CUSTOMER',
        expiresAt: new Date(Date.now() - 1000), // expired
      });

      await expect(
        service.handleGoogleCallback('CUSTOMER', callbackParams),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw UnauthorizedException for unregistered email', async () => {
      mockPrismaClient.googleOAuthSession.findUnique.mockResolvedValue({
        state: 'valid-state',
        userType: 'CUSTOMER',
        expiresAt: new Date(Date.now() + 600000),
      });
      mockPrismaClient.googleOAuthSession.delete.mockResolvedValue({});
      mockCognitoService.exchangeCodeForTokens.mockResolvedValue({
        access_token: 'token',
      });
      mockCognitoService.getUserInfo.mockResolvedValue({
        sub: 'sub',
        email: 'unknown@test.com',
        name: 'Unknown',
      });
      mockPrismaClient.customer.findFirst.mockResolvedValue(null);

      await expect(
        service.handleGoogleCallback('CUSTOMER', callbackParams),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException for INACTIVE customer', async () => {
      mockPrismaClient.googleOAuthSession.findUnique.mockResolvedValue({
        state: 'valid-state',
        userType: 'CUSTOMER',
        expiresAt: new Date(Date.now() + 600000),
      });
      mockPrismaClient.googleOAuthSession.delete.mockResolvedValue({});
      mockCognitoService.exchangeCodeForTokens.mockResolvedValue({
        access_token: 'token',
      });
      mockCognitoService.getUserInfo.mockResolvedValue({
        sub: 'sub',
        email: 'inactive@test.com',
        name: 'Inactive',
      });
      mockPrismaClient.customer.findFirst.mockResolvedValue({
        id: 'cust-2',
        email: 'inactive@test.com',
        status: 'INACTIVE',
      });

      await expect(
        service.handleGoogleCallback('CUSTOMER', callbackParams),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should auto-link googleId on first Google login', async () => {
      mockPrismaClient.googleOAuthSession.findUnique.mockResolvedValue({
        state: 'valid-state',
        userType: 'CUSTOMER',
        expiresAt: new Date(Date.now() + 600000),
      });
      mockPrismaClient.googleOAuthSession.delete.mockResolvedValue({});
      mockCognitoService.exchangeCodeForTokens.mockResolvedValue({
        access_token: 'token',
      });
      mockCognitoService.getUserInfo.mockResolvedValue({
        sub: 'new-google-id',
        email: 'customer@abc.com',
        name: 'Customer',
      });
      mockPrismaClient.customer.findFirst.mockResolvedValue({
        id: 'cust-1',
        email: 'customer@abc.com',
        status: 'ACTIVE',
        googleId: null,
      });
      mockPrismaClient.customer.update.mockResolvedValue({});
      mockJwtService.signAsync.mockResolvedValue('token');
      mockPrismaClient.refreshToken.create.mockResolvedValue({});

      await service.handleGoogleCallback('CUSTOMER', callbackParams);

      expect(mockPrismaClient.customer.update).toHaveBeenCalledWith({
        where: { id: 'cust-1' },
        data: expect.objectContaining({
          googleId: 'new-google-id',
          googleEmail: 'customer@abc.com',
          googleConnectedAt: expect.any(Date),
        }),
      });
    });

    it('should reject duplicate Google account linking', async () => {
      mockPrismaClient.googleOAuthSession.findUnique.mockResolvedValue({
        state: 'valid-state',
        userType: 'CUSTOMER',
        expiresAt: new Date(Date.now() + 600000),
      });
      mockPrismaClient.googleOAuthSession.delete.mockResolvedValue({});
      mockCognitoService.exchangeCodeForTokens.mockResolvedValue({
        access_token: 'token',
      });
      mockCognitoService.getUserInfo.mockResolvedValue({
        sub: 'already-linked-google-id',
        email: 'customer@abc.com',
        name: 'Customer',
      });
      mockPrismaClient.customer.findFirst.mockResolvedValue({
        id: 'cust-1',
        email: 'customer@abc.com',
        status: 'ACTIVE',
        googleId: null,
      });
      // Simulate unique constraint violation on googleId
      mockPrismaClient.customer.update.mockRejectedValue({
        code: 'P2002',
        meta: { target: ['google_id'] },
      });

      await expect(
        service.handleGoogleCallback('CUSTOMER', callbackParams),
      ).rejects.toThrow(ConflictException);
    });
  });

  // ─── Phase 5: Admin Google Callback ──────────────────

  describe('handleGoogleCallback (admin)', () => {
    const callbackParams = {
      code: 'auth-code',
      state: 'valid-state',
      redirectUri: 'http://localhost/admin/auth/google/callback',
    };

    const setupValidSession = (userType: string) => {
      mockPrismaClient.googleOAuthSession.findUnique.mockResolvedValue({
        state: 'valid-state',
        userType,
        expiresAt: new Date(Date.now() + 600000),
      });
      mockPrismaClient.googleOAuthSession.delete.mockResolvedValue({});
      mockCognitoService.exchangeCodeForTokens.mockResolvedValue({
        access_token: 'cognito-token',
      });
    };

    it('should authenticate registered admin with role in JWT', async () => {
      setupValidSession('ADMIN');
      mockCognitoService.getUserInfo.mockResolvedValue({
        sub: 'admin-google-id',
        email: 'admin@msp.com',
        name: 'Admin Kim',
      });
      mockPrismaClient.adminUser.findFirst.mockResolvedValue({
        id: 'admin-1',
        email: 'admin@msp.com',
        adminName: '김관리자',
        role: 'SUPER_ADMIN',
        status: 'ACTIVE',
        googleId: 'admin-google-id',
      });
      mockJwtService.signAsync
        .mockResolvedValueOnce('admin-access-token')
        .mockResolvedValueOnce('admin-refresh-token');
      mockPrismaClient.refreshToken.create.mockResolvedValue({});

      const result = await service.handleGoogleCallback(
        'ADMIN',
        callbackParams,
      );

      expect(result.accessToken).toBe('admin-access-token');
      expect(result.user.adminId).toBe('admin-1');
      expect(result.user.role).toBe('SUPER_ADMIN');

      // Verify JWT payload includes role
      expect(mockJwtService.signAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          sub: 'admin-1',
          role: 'SUPER_ADMIN',
          userType: 'ADMIN',
        }),
        expect.any(Object),
      );
    });

    it('should throw UnauthorizedException for unregistered admin', async () => {
      setupValidSession('ADMIN');
      mockCognitoService.getUserInfo.mockResolvedValue({
        sub: 'sub',
        email: 'unknown-admin@test.com',
        name: 'Unknown',
      });
      mockPrismaClient.adminUser.findFirst.mockResolvedValue(null);

      await expect(
        service.handleGoogleCallback('ADMIN', callbackParams),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should reject customer callback with admin userType mismatch', async () => {
      // Session was created for CUSTOMER but trying ADMIN callback
      mockPrismaClient.googleOAuthSession.findUnique.mockResolvedValue({
        state: 'valid-state',
        userType: 'CUSTOMER', // mismatch
        expiresAt: new Date(Date.now() + 600000),
      });

      await expect(
        service.handleGoogleCallback('ADMIN', callbackParams),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ─── Phase 6: Token Management & Logout ────────────

  describe('refreshTokens', () => {
    it('should issue new token pair with Rotation', async () => {
      mockJwtService.verifyAsync.mockResolvedValue({
        sub: 'user-1',
        userType: 'CUSTOMER',
      });
      mockPrismaClient.refreshToken.findFirst.mockResolvedValue({
        id: 'token-1',
        userId: 'user-1',
        userType: 'CUSTOMER',
        token: 'old-refresh-token',
        expiresAt: new Date(Date.now() + 86400000),
        revokedAt: null,
      });
      mockPrismaClient.refreshToken.update.mockResolvedValue({});
      mockJwtService.signAsync
        .mockResolvedValueOnce('new-access-token')
        .mockResolvedValueOnce('new-refresh-token');
      mockPrismaClient.refreshToken.create.mockResolvedValue({});

      const result = await service.refreshTokens('old-refresh-token');

      expect(result.accessToken).toBe('new-access-token');
      expect(result.refreshToken).toBe('new-refresh-token');
      // Old token should be revoked
      expect(mockPrismaClient.refreshToken.update).toHaveBeenCalledWith({
        where: { id: 'token-1' },
        data: expect.objectContaining({
          revokedAt: expect.any(Date),
          lastUsedAt: expect.any(Date),
        }),
      });
    });

    it('should throw UnauthorizedException for expired refresh token', async () => {
      mockJwtService.verifyAsync.mockRejectedValue(new Error('expired'));

      await expect(
        service.refreshTokens('expired-token'),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should revoke all tokens on reused (already rotated) token', async () => {
      mockJwtService.verifyAsync.mockResolvedValue({
        sub: 'user-1',
        userType: 'CUSTOMER',
      });
      // Token not found (already rotated/revoked)
      mockPrismaClient.refreshToken.findFirst.mockResolvedValue(null);

      await expect(
        service.refreshTokens('reused-token'),
      ).rejects.toThrow(UnauthorizedException);

      // All tokens for this user should be revoked
      expect(mockPrismaClient.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { userId: 'user-1', revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
    });
  });

  describe('logout', () => {
    it('should revoke all refresh tokens for the user', async () => {
      mockPrismaClient.refreshToken.updateMany.mockResolvedValue({ count: 2 });

      const result = await service.logout('user-1', 'CUSTOMER');

      expect(result.message).toBe('로그아웃 되었습니다.');
      expect(mockPrismaClient.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { userId: 'user-1', userType: 'CUSTOMER', revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
    });
  });
});
