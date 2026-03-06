# 구글 로그인 기능 - 스펙 주도 개발(SDD) 문서

## 개요
- **기능명**: 구글 로그인
- **목적**: 고객이 구글 계정으로 로그인 할 수 있음
- **액터**: 고객, 관리자
- **주요 요구사항**:
  - Google 계정으로 로그인 가능
  - 고객은 고객으로 등록된 사용자만 Google 로그인 가능
  - 관리자는 시스템에 사전 등록된 관리자 계정만 Google 로그인 가능

---

## 인증 흐름

### Google OAuth 2.0 Flow (Authorization Code Flow)

```
1. 사용자가 "Google로 로그인" 버튼 클릭
2. Google로 리다이렉트 (Client ID, Scope, Redirect URI 포함)
3. Google에서 사용자 인증
4. 사용자가 권한 동의
5. Google에서 Authorization Code 발급
6. Authorization Code를 Backend로 전송
7. Backend에서 Authorization Code를 Access Token으로 교환
8. Google에서 사용자 정보 조회 (ID, Email, Name, Picture)
9. Backend에서 사용자 검증 (기존 사용자인지 확인)
10. 세션/JWT 토큰 발급
11. Frontend로 리다이렉트 (로그인 완료)
```

---

## 스펙 상세

### Spec 1: Google 로그인 페이지 연동

#### Given (전제 조건)
- 사용자가 로그인 페이지 방문
- Google OAuth 2.0 설정 완료

#### When (행동)
- 사용자가 "Google로 로그인" 버튼 클릭

#### Then (기대 결과)
- Google 로그인 페이지로 리다이렉트
- Google에서 사용자 인증 후 Callback으로 돌아옴

#### 스펙 상세

**AWS Cognito 앱 클라이언트 설정**:
```
- App Client ID: [AWS Cognito 콘솔에서 발급]
- App Client Secret: [AWS Secrets Manager에서 안전하게 관리]
- Redirect URI: https://msp-platform.com/auth/google/callback
- Scopes: 
  - openid (필수)
  - email (필수)
  - profile (필수)
- Identity Provider: Google (소셔 로그인 연동)
```

**Frontend**:
```html
<button onclick="loginWithGoogle()">
  <img src="google-logo.png" />
  Google로 로그인
</button>

<script>
function loginWithGoogle() {
  window.location.href = 
    'https://<cognito-domain>.auth.ap-northeast-2.amazoncognito.com/oauth2/authorize?' +
    'client_id=YOUR_APP_CLIENT_ID&' +
    'redirect_uri=https://msp-platform.com/auth/google/callback&' +
    'scope=openid email profile&' +
    'response_type=code&' +
    'identity_provider=Google&' +
    'state=<random_state_token>';
}
</script>
```

**비즈니스 규칙**:
- State 토큰은 CSRF 공격 방지를 위해 필수
- State 토큰은 세션에 저장 후 Callback에서 검증
- SSL/TLS 필수

---

### Spec 2: Google Callback 처리 (고객)

#### Given (전제 조건)
- Google에서 Authorization Code와 State 반환

#### When (행동)
- Backend의 `/auth/google/callback` 엔드포인트 호출
- Authorization Code를 포함한 요청

#### Then (기대 결과)
- Authorization Code를 Access Token으로 교환
- Google에서 사용자 정보 조회
- 사용자 검증 (고객 DB에 존재하는지 확인)
- 로그인 성공 또는 실패
- JWT 토큰 발급 및 쿠키/로컬 스토리지에 저장

#### 스펙 상세

**입력값**:
```
- code: Google Authorization Code
- state: 검증용 State 토큰
- scope: 발급받은 Scope
```

**처리 로직**:
```
1. State 토큰 검증 (세션과 비교)
2. Authorization Code → Access Token 교환
   POST https://<cognito-domain>.auth.ap-northeast-2.amazoncognito.com/oauth2/token
   {
     "client_id": "YOUR_APP_CLIENT_ID",
     "client_secret": "YOUR_APP_CLIENT_SECRET",
     "code": "code",
     "grant_type": "authorization_code",
     "redirect_uri": "https://msp-platform.com/auth/google/callback"
   }

3. Cognito userInfo 엔드포인트로 사용자 정보 조회
   GET https://<cognito-domain>.auth.ap-northeast-2.amazoncognito.com/oauth2/userInfo
   Headers: Authorization: Bearer {access_token}

4. 응답 정보:
   {
     "sub": "cognito-user-uuid",
     "email": "user@company.com",
     "name": "John Doe",
     "identities": [{"providerName": "Google", "userId": "1234567890"}]
   }

5. DB에서 email 기반 고객 검색
   - 찾음: 기존 사용자 로그인
   - 못 찾음: "등록되지 않은 고객입니다" 에러 반환
```

**출력값**:
```json
{
  "code": "SUCCESS",
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIs...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIs...",
    "tokenType": "Bearer",
    "expiresIn": 3600,
    "user": {
      "userId": "cust_001",
      "customerName": "ABC주식회사",
      "email": "admin@abc.com",
      "googleId": "1234567890",
      "role": "CUSTOMER"
    }
  }
}
```

**비즈니스 규칙**:
- 고객은 시스템에 사전 등록된 이메일로만 로그인 가능
- 첫 Google 로그인 시 googleId와 연결
- 이후 로그인 시 googleId로 사용자 검색
- Access Token 만료 시 Refresh Token으로 재발급

**엣지 케이스**:
- State 토큰 불일치: "보안 검증 실패" 에러
- Authorization Code 만료/유효하지 않음: "구글 인증 실패" 에러
- 등록되지 않은 고객: "등록되지 않은 고객입니다" 에러
- 비활성 고객: "비활성 계정입니다" 에러

---

### Spec 3: Google Callback 처리 (관리자)

#### Given (전제 조건)
- 관리자 계정이 시스템에 사전 등록됨
- Google에서 Authorization Code와 State 반환

#### When (행동)
- Backend의 `/admin/auth/google/callback` 엔드포인트 호출
- Authorization Code를 포함한 요청

#### Then (기대 결과)
- Authorization Code를 Access Token으로 교환
- Google에서 사용자 정보 조회
- 관리자 DB에서 사용자 검증
- 로그인 성공 또는 실패
- JWT 토큰 발급

#### 스펙 상세

**입력값**:
```
- code: Google Authorization Code
- state: 검증용 State 토큰
```

**처리 로직**:
```
1~4번은 고객과 동일

5. DB에서 email 기반 관리자 검색
   - 찾음: 기존 관리자 로그인
   - 못 찾음: "등록되지 않은 관리자입니다" 에러 반환
```

**출력값**:
```json
{
  "code": "SUCCESS",
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIs...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIs...",
    "tokenType": "Bearer",
    "expiresIn": 3600,
    "user": {
      "adminId": "admin_001",
      "adminName": "김관리자",
      "email": "kim@msp.com",
      "googleId": "0987654321",
      "role": "ADMIN"
    }
  }
}
```

**비즈니스 규칙**:
- 관리자는 시스템에 사전 등록된 이메일로만 로그인 가능
- 첫 Google 로그인 시 googleId와 연결
- 관리자는 역할(Role) 확인 필수 (권한 검증)

---

### Spec 4: 토큰 관리

#### Given (전제 조건)
- 사용자가 로그인 완료
- Access Token 발급됨

#### When (행동)
- API 요청 시 Authorization 헤더에 토큰 포함

#### Then (기대 결과)
- 토큰 검증 및 요청 처리
- 토큰 만료 시 Refresh Token으로 재발급

#### 스펙 상세

**Access Token**:
```
- 유효 기간: 1시간 (3600초)
- 타입: JWT
- 포함 정보:
  - userId (또는 adminId)
  - email
  - role
  - customerId (고객인 경우)
  - iat (발급 시간)
  - exp (만료 시간)
```

**Refresh Token**:
```
- 유효 기간: 30일 (2592000초)
- 타입: JWT
- 데이터베이스에 저장
- HttpOnly 쿠키에 저장 (XSS 방지)
```

**토큰 검증 로직**:
```
1. Request Authorization 헤더에서 토큰 추출
   Authorization: Bearer {token}

2. JWT 서명 검증
   - Secret Key로 서명 확인
   - 변조 여부 확인

3. 토큰 만료 시간 확인
   - 만료되지 않음: 요청 처리
   - 만료됨: Refresh Token으로 재발급

4. Payload에서 사용자 정보 추출
```

**Refresh Token으로 재발급**:
```
POST /auth/refresh
Headers: {
  "Authorization": "Bearer {refresh_token}"
}

응답:
{
  "code": "SUCCESS",
  "data": {
    "accessToken": "새로운_access_token",
    "expiresIn": 3600
  }
}
```

**비즈니스 규칙**:
- Access Token 만료 시 Refresh Token으로만 새 Access Token 발급
- Refresh Token 만료 된 경우 재로그인 필요
- Refresh Token은 한 번 사용된 후 새로운 Refresh Token 발급 (Rotation)
- 로그아웃 시 Refresh Token 무효화

---

### Spec 5: 기존 사용자와 Google 계정 연결

#### Given (전제 조건)
- 기존에 일반 로그인으로 등록된 사용자
- 처음 Google 로그인 시도

#### When (행동)
- Google에서 받은 이메일이 시스템에 등록된 사용자와 일치
- 사용자가 Google 로그인 시도

#### Then (기대 결과)
- Google 계정과 기존 사용자 자동 연결
- 이후 Google 로그인 가능

#### 스펙 상세

**연결 로직**:
```
1. Google에서 받은 email로 기존 사용자 검색
2. 일치하는 사용자 찾음
3. 해당 사용자의 googleId 필드에 Google ID 저장
4. 로그인 완료
```

**출력값**:
```json
{
  "code": "SUCCESS",
  "data": {
    "message": "구글 계정이 연결되었습니다.",
    "accessToken": "...",
    "user": { ... }
  }
}
```

**비즈니스 규칙**:
- Email 기반 자동 연결 (명시적 동의는 쿠키나 세션으로 확인)
- 한 번 연결된 googleId는 변경 불가
- 같은 Google 계정으로 여러 사용자 연결 불가

---

### Spec 6: 로그아웃

#### Given (전제 조건)
- 사용자가 로그인된 상태

#### When (행동)
- 사용자가 로그아웃 버튼 클릭

#### Then (기대 결과)
- Refresh Token 데이터베이스에서 삭제/무효화
- 쿠키 삭제
- 로그인 페이지로 리다이렉트

#### 스펙 상세

**입력값**:
```
POST /auth/logout
Header: Authorization: Bearer {access_token}
```

**출력값**:
```json
{
  "code": "SUCCESS",
  "data": {
    "message": "로그아웃 되었습니다."
  }
}
```

**비즈니스 규칙**:
- Refresh Token 삭제 시 같은 토큰으로 새 Access Token 발급 불가
- 모든 기기의 세션 무효화 (각 Refresh Token 개별 삭제)

---

## 데이터 모델

### Customer (고객) - 수정
```
- customerId (PK, UUID)
- ... (기존 필드)
- googleId (String, Unique, nullable - Google 사용자 ID)
- googleEmail (String, nullable)
- googleConnectedAt (Timestamp, nullable - Google 연결 시간)
```

### AdminUser (관리자 사용자) - 신규
```
- adminId (PK, UUID)
- adminName (String)
- email (String, Unique)
- password (String, nullable - 일반 로그인 용)
- googleId (String, Unique, nullable - Google 사용자 ID)
- googleEmail (String, nullable)
- googleConnectedAt (Timestamp, nullable)
- role (SUPER_ADMIN, ADMIN, SUPPORT)
- status (ACTIVE, INACTIVE)
- createdAt (Timestamp)
- createdBy (String)
- updatedAt (Timestamp)
- updatedBy (String)
```

### RefreshToken (Refresh 토큰 관리)
```
- tokenId (PK, UUID)
- userId (String - customerId 또는 adminId)
- userType (CUSTOMER, ADMIN)
- token (String - 해시된 토큰)
- expiresAt (Timestamp)
- createdAt (Timestamp)
- lastUsedAt (Timestamp, nullable)
- revokedAt (Timestamp, nullable - 로그아웃/무효화 시)
```

### GoogleOAuthSession (OAuth 세션 - 일시적)
```
- sessionId (PK, UUID)
- state (String - CSRF 방지용)
- userType (CUSTOMER, ADMIN)
- createdAt (Timestamp)
- expiresAt (Timestamp - 10분)
```

---

## API 스펙 요약

| 메서드 | 엔드포인트 | 설명 | 권한 |
|--------|-----------|------|------|
| GET | `/auth/google/login` | Google 로그인 시작 | 비인증 |
| GET | `/auth/google/callback` | Google 콜백 (고객) | 비인증 |
| GET | `/admin/auth/google/login` | Google 로그인 시작 (관리자) | 비인증 |
| GET | `/admin/auth/google/callback` | Google 콜백 (관리자) | 비인증 |
| POST | `/auth/logout` | 로그아웃 | 인증 필수 |
| POST | `/auth/refresh` | 토큰 재발급 | 비인증 (Refresh Token 포함) |

---

## 보안 고려사항

**OAuth 2.0 보안**:
- State 토큰 필수 (CSRF 공격 방지)
- PKCE(Proof Key for Code Exchange) 고려 (특히 Mobile 지원)
- Authorization Code는 일회 사용만 가능
- Authorization Code 만료 시간: 10분 이하

**토큰 저장**:
- Refresh Token은 HttpOnly 쿠키에 저장 (XSS 방지)
- Access Token은 Memory 또는 SessionStorage에 저장
- 절대 LocalStorage에 Sensitive Token 저장 금지

**로그아웃**:
- 클라이언트에서 토큰 삭제
- 서버에서 Refresh Token 무효화

**전송 보안**:
- 모든 인증 통신은 HTTPS 필수
- SSL/TLS 인증서 필수
- HSTS 헤더 설정

**접근 제어**:
- 고객은 자신의 데이터만 접근 가능
- 관리자는 역할(Role)에 따른 데이터 접근 제어
- API 레벨에서 권한 검증 필수

**로깅 및 모니터링**:
- 모든 로그인/로그아웃 기록
- 토큰 재발급 기록
- 실패한 로그인 시도 기록
- 비정상적인 로그인 패턴 감지 (지역, IP 주소 등)

**기타**:
- Client Secret은 서버에서만 관리 (절대 클라이언트에 노출 금지)
- Google OAuth 설정에서 Redirect URI 화이트리스트 엄격히 관리
- Rate Limiting 적용 (로그인 시도 제한)

---

## 에러 처리

| 상황 | 에러 코드 | HTTP 상태 | 메시지 |
|------|---------|---------|--------|
| Authorization Code 만료 | AUTH_CODE_EXPIRED | 400 | 인증 코드가 만료되었습니다. 다시 시도하세요. |
| State 토큰 불일치 | INVALID_STATE | 400 | 보안 검증 실패. 다시 시도하세요. |
| 등록되지 않은 사용자 | USER_NOT_FOUND | 401 | 등록되지 않은 사용자입니다. |
| 비활성 사용자 | USER_INACTIVE | 401 | 비활성 계정입니다. |
| 토큰 만료 | TOKEN_EXPIRED | 401 | 토큰이 만료되었습니다. |
| Invalid Token | INVALID_TOKEN | 401 | 유효하지 않은 토큰입니다. |
| Refresh Token 만료 | REFRESH_TOKEN_EXPIRED | 401 | 재로그인이 필요합니다. |
| Google API 오류 | COGNITO_API_ERROR | 502 | AWS Cognito 인증 서비스 오류. 잠시 후 다시 시도하세요. |

---

## 변경 이력

| 버전 | 작성일 | 작성자 | 변경사항 |
|------|--------|--------|---------|
| 1.0 | 2026-02-20 | AI Assistant | 초안 작성 |
| 2.0 | 2026-03-06 | AI Assistant | GCP 기반에서 AWS Cognito 연동 방식으로 전환 |
