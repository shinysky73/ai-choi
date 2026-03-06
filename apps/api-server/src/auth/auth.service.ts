import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma.service.js';
import { CognitoService } from './cognito.service.js';

interface CallbackParams {
  code: string;
  state: string;
  redirectUri: string;
}

interface AuthResult {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: Record<string, unknown>;
}

type UserType = 'CUSTOMER' | 'ADMIN';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cognito: CognitoService,
    private readonly jwt: JwtService,
  ) {}

  async initiateGoogleLogin(userType: UserType, redirectUri: string) {
    const state = randomUUID();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    await this.prisma.client.googleOAuthSession.create({
      data: { state, userType, expiresAt },
    });

    const url = this.cognito.getAuthorizationUrl(redirectUri, state);
    return { url };
  }

  async handleGoogleCallback(
    userType: UserType,
    params: CallbackParams,
  ): Promise<AuthResult> {
    // 1. Validate state
    await this.validateState(params.state, userType);

    // 2. Exchange code for tokens
    let cognitoTokens;
    try {
      cognitoTokens = await this.cognito.exchangeCodeForTokens(
        params.code,
        params.redirectUri,
      );
    } catch {
      throw new BadRequestException('구글 인증 실패');
    }

    // 3. Get user info
    const userInfo = await this.cognito.getUserInfo(
      cognitoTokens.access_token,
    );

    // 4. Find user
    if (userType === 'CUSTOMER') {
      return this.handleCustomerCallback(userInfo);
    } else {
      return this.handleAdminCallback(userInfo);
    }
  }

  async logout(userId: string, userType: UserType) {
    await this.prisma.client.refreshToken.updateMany({
      where: { userId, userType, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return { message: '로그아웃 되었습니다.' };
  }

  async refreshTokens(refreshTokenStr: string) {
    // Verify the refresh token JWT
    let payload;
    try {
      payload = await this.jwt.verifyAsync(refreshTokenStr);
    } catch {
      throw new UnauthorizedException('재로그인이 필요합니다');
    }

    // Find the stored token
    const storedToken = await this.prisma.client.refreshToken.findFirst({
      where: {
        token: refreshTokenStr,
        revokedAt: null,
      },
    });

    if (!storedToken) {
      // Token reuse detection: revoke all tokens for this user
      await this.prisma.client.refreshToken.updateMany({
        where: { userId: payload.sub, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException('재로그인이 필요합니다');
    }

    if (storedToken.expiresAt < new Date()) {
      throw new UnauthorizedException('재로그인이 필요합니다');
    }

    // Rotation: revoke old token, issue new pair
    await this.prisma.client.refreshToken.update({
      where: { id: storedToken.id },
      data: { revokedAt: new Date(), lastUsedAt: new Date() },
    });

    const accessToken = await this.generateAccessToken(payload);
    const newRefreshToken = await this.generateRefreshToken(
      payload.sub,
      payload.userType,
    );

    return { accessToken, refreshToken: newRefreshToken, expiresIn: 3600 };
  }

  // ─── Private helpers ───────────────────────────────────

  private async validateState(state: string, expectedUserType: UserType) {
    const session =
      await this.prisma.client.googleOAuthSession.findUnique({
        where: { state },
      });

    if (!session) {
      throw new BadRequestException('보안 검증 실패');
    }

    if (session.expiresAt < new Date()) {
      throw new BadRequestException('보안 검증 실패');
    }

    if (session.userType !== expectedUserType) {
      throw new BadRequestException('보안 검증 실패');
    }

    await this.prisma.client.googleOAuthSession.delete({
      where: { state },
    });
  }

  private async handleCustomerCallback(
    userInfo: { sub: string; email: string; name: string },
  ): Promise<AuthResult> {
    const customer = await this.prisma.client.customer.findFirst({
      where: {
        OR: [
          { googleId: userInfo.sub },
          { email: userInfo.email },
        ],
        deletedAt: null,
      },
    });

    if (!customer) {
      throw new UnauthorizedException('등록되지 않은 고객입니다');
    }

    if (customer.status !== 'ACTIVE') {
      throw new UnauthorizedException('비활성 계정입니다');
    }

    // Auto-link Google ID on first login
    if (!customer.googleId) {
      try {
        await this.prisma.client.customer.update({
          where: { id: customer.id },
          data: {
            googleId: userInfo.sub,
            googleEmail: userInfo.email,
            googleConnectedAt: new Date(),
          },
        });
      } catch (error: any) {
        if (error.code === 'P2002') {
          throw new ConflictException(
            '이 Google 계정은 이미 다른 사용자에게 연결되어 있습니다',
          );
        }
        throw error;
      }
    }

    const tokenPayload = {
      sub: customer.id,
      email: customer.email,
      userType: 'CUSTOMER' as const,
      customerName: customer.customerName,
    };

    const accessToken = await this.generateAccessToken(tokenPayload);
    const refreshToken = await this.generateRefreshToken(
      customer.id,
      'CUSTOMER',
    );

    return {
      accessToken,
      refreshToken,
      expiresIn: 3600,
      user: {
        userId: customer.id,
        email: customer.email,
        customerName: customer.customerName,
        role: 'CUSTOMER',
      },
    };
  }

  private async handleAdminCallback(
    userInfo: { sub: string; email: string; name: string },
  ): Promise<AuthResult> {
    const admin = await this.prisma.client.adminUser.findFirst({
      where: {
        OR: [
          { googleId: userInfo.sub },
          { email: userInfo.email },
        ],
      },
    });

    if (!admin) {
      throw new UnauthorizedException('등록되지 않은 관리자입니다');
    }

    if (admin.status !== 'ACTIVE') {
      throw new UnauthorizedException('비활성 계정입니다');
    }

    // Auto-link Google ID
    if (!admin.googleId) {
      try {
        await this.prisma.client.adminUser.update({
          where: { id: admin.id },
          data: {
            googleId: userInfo.sub,
            googleEmail: userInfo.email,
            googleConnectedAt: new Date(),
          },
        });
      } catch (error: any) {
        if (error.code === 'P2002') {
          throw new ConflictException(
            '이 Google 계정은 이미 다른 관리자에게 연결되어 있습니다',
          );
        }
        throw error;
      }
    }

    const tokenPayload = {
      sub: admin.id,
      email: admin.email,
      userType: 'ADMIN' as const,
      role: admin.role,
    };

    const accessToken = await this.generateAccessToken(tokenPayload);
    const refreshToken = await this.generateRefreshToken(admin.id, 'ADMIN');

    return {
      accessToken,
      refreshToken,
      expiresIn: 3600,
      user: {
        adminId: admin.id,
        email: admin.email,
        adminName: admin.adminName,
        role: admin.role,
      },
    };
  }

  private async generateAccessToken(
    payload: Record<string, unknown>,
  ): Promise<string> {
    return this.jwt.signAsync(payload, { expiresIn: '1h' });
  }

  private async generateRefreshToken(
    userId: string,
    userType: UserType,
  ): Promise<string> {
    const token = await this.jwt.signAsync(
      { sub: userId, userType },
      { expiresIn: '30d' },
    );

    await this.prisma.client.refreshToken.create({
      data: {
        userId,
        userType,
        token,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    });

    return token;
  }
}
