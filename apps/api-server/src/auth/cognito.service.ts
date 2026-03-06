import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface CognitoTokenResponse {
  access_token: string;
  id_token: string;
  refresh_token?: string;
  token_type: string;
  expires_in: number;
}

export interface CognitoUserInfo {
  sub: string;
  email: string;
  name: string;
  identities?: Array<{ providerName: string; userId: string }>;
}

@Injectable()
export class CognitoService {
  constructor(private readonly configService: ConfigService) {}

  private get cognitoDomain() {
    return this.configService.getOrThrow<string>('COGNITO_DOMAIN');
  }

  private get clientId() {
    return this.configService.getOrThrow<string>('COGNITO_CLIENT_ID');
  }

  private get clientSecret() {
    return this.configService.getOrThrow<string>('COGNITO_CLIENT_SECRET');
  }

  getAuthorizationUrl(redirectUri: string, state: string): string {
    const params = new URLSearchParams({
      client_id: this.clientId,
      redirect_uri: redirectUri,
      scope: 'openid email profile',
      response_type: 'code',
      identity_provider: 'Google',
      state,
    });
    return `${this.cognitoDomain}/oauth2/authorize?${params}`;
  }

  async exchangeCodeForTokens(
    code: string,
    redirectUri: string,
  ): Promise<CognitoTokenResponse> {
    const response = await fetch(`${this.cognitoDomain}/oauth2/token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Authorization: `Basic ${Buffer.from(`${this.clientId}:${this.clientSecret}`).toString('base64')}`,
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: redirectUri,
      }),
    });

    if (!response.ok) {
      throw new Error('구글 인증 실패');
    }

    return response.json() as Promise<CognitoTokenResponse>;
  }

  async getUserInfo(accessToken: string): Promise<CognitoUserInfo> {
    const response = await fetch(`${this.cognitoDomain}/oauth2/userInfo`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!response.ok) {
      throw new Error('사용자 정보 조회 실패');
    }

    return response.json() as Promise<CognitoUserInfo>;
  }
}
