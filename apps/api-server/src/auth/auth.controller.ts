import {
  Controller,
  Get,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthService } from './auth.service.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';

@Controller()
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {}

  // ─── Customer Auth ─────────────────────────────────

  @Get('auth/google/login')
  async customerGoogleLogin(@Res() res: any) {
    const redirectUri = this.configService.getOrThrow('CUSTOMER_REDIRECT_URI');
    const { url } = await this.authService.initiateGoogleLogin(
      'CUSTOMER',
      redirectUri,
    );
    return res.redirect(url);
  }

  @Get('auth/google/callback')
  async customerGoogleCallback(
    @Query('code') code: string,
    @Query('state') state: string,
    @Res() res: any,
  ) {
    const redirectUri = this.configService.getOrThrow('CUSTOMER_REDIRECT_URI');
    const result = await this.authService.handleGoogleCallback('CUSTOMER', {
      code,
      state,
      redirectUri,
    });

    // Set refresh token as HttpOnly cookie
    res.cookie('refreshToken', result.refreshToken, {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
      path: '/auth/refresh',
    });

    const frontendUrl = this.configService.getOrThrow('FRONTEND_URL');
    return res.redirect(
      `${frontendUrl}/auth/callback?token=${result.accessToken}`,
    );
  }

  // ─── Admin Auth ────────────────────────────────────

  @Get('admin/auth/google/login')
  async adminGoogleLogin(@Res() res: any) {
    const redirectUri = this.configService.getOrThrow('ADMIN_REDIRECT_URI');
    const { url } = await this.authService.initiateGoogleLogin(
      'ADMIN',
      redirectUri,
    );
    return res.redirect(url);
  }

  @Get('admin/auth/google/callback')
  async adminGoogleCallback(
    @Query('code') code: string,
    @Query('state') state: string,
    @Res() res: any,
  ) {
    const redirectUri = this.configService.getOrThrow('ADMIN_REDIRECT_URI');
    const result = await this.authService.handleGoogleCallback('ADMIN', {
      code,
      state,
      redirectUri,
    });

    res.cookie('refreshToken', result.refreshToken, {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      maxAge: 30 * 24 * 60 * 60 * 1000,
      path: '/auth/refresh',
    });

    const adminFrontendUrl = this.configService.getOrThrow('ADMIN_FRONTEND_URL');
    return res.redirect(
      `${adminFrontendUrl}/auth/callback?token=${result.accessToken}`,
    );
  }

  // ─── Token Management ──────────────────────────────

  @Post('auth/refresh')
  async refresh(@Req() req: any, @Res() res: any) {
    const refreshToken = req.cookies?.refreshToken;
    if (!refreshToken) {
      return res.status(401).json({ message: '재로그인이 필요합니다' });
    }

    const result = await this.authService.refreshTokens(refreshToken);

    res.cookie('refreshToken', result.refreshToken, {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      maxAge: 30 * 24 * 60 * 60 * 1000,
      path: '/auth/refresh',
    });

    return res.json({
      accessToken: result.accessToken,
      expiresIn: result.expiresIn,
    });
  }

  @Post('auth/logout')
  @UseGuards(JwtAuthGuard)
  async logout(@Req() req: any, @Res() res: any) {
    const { sub: userId, userType } = req.user;
    const result = await this.authService.logout(userId, userType);

    res.clearCookie('refreshToken', { path: '/auth/refresh' });
    return res.json(result);
  }
}
