# TDD Plan: 인증 및 고객사 관리

**PRD**: `docs/01-auth-and-customer/prd.md`
**Created**: 2026-03-06
**Status**: Completed

---

# Backend (TDD)

## Phase 1: Prisma 스키마 및 공통 모듈 (FR-4, FR-5)

**Scope**: `apps/api-server/prisma/schema.prisma`, `apps/api-server/src/common/`
**행동 목표**: Customer, Contact, CustomerContact, AdminUser, RefreshToken, GoogleOAuthSession 모델이 정의되고, 페이지네이션 DTO와 소프트 삭제 필터가 공통 모듈로 제공된다.
**PRD AC**: 모든 FR의 전제조건 (데이터 모델)
**Edge Cases**: 없음 (스키마 정의 단계)

### Tests:
- [x] PaginationQueryDto: 기본값, 유효성 검증 (page, pageSize, search)
- [x] PaginatedResponseDto: totalPages 계산, 0건, 정확한 나눗셈

---

## Phase 2: 고객사 CRUD (FR-4)

**Scope**: `apps/api-server/src/customer/`
**행동 목표**: 관리자가 고객사를 등록/조회/수정/소프트삭제할 수 있고, 사업자등록번호·이메일·고객사명 유일성이 보장된다.
**PRD AC**: FR-4의 AC 1, 2, 3, 4, 5
**Edge Cases**: 중복 사업자등록번호, 사업자등록번호 형식 오류, 동시 등록 시 첫 번째만 성공

### Risks:
- 소프트 삭제 필터가 Phase 1에서 올바르게 구현되어야 함

### Tests:
- [x] CreateCustomerDto: 유효성 검증 (필수 필드, 사업자등록번호 형식, 이메일 형식)
- [x] CustomerService.create: ACTIVE 상태 생성, 중복 시 ConflictException
- [x] CustomerService.findAll: 소프트삭제 제외 페이지네이션, 검색 필터
- [x] CustomerService.findOne: 조회 성공, NotFoundException
- [x] CustomerService.update: 필드 수정, 중복 시 ConflictException
- [x] CustomerService.softDelete: deletedAt 설정, 이미 삭제된 경우 NotFoundException

---

## Phase 3: 담당자 CRUD 및 N:N 관계 (FR-5)

**Scope**: `apps/api-server/src/contact/`
**행동 목표**: 관리자가 담당자를 등록(최소 1개 고객사 필수)/조회/수정/소프트삭제할 수 있고, 담당자-고객사 N:N 관계를 추가/제거할 수 있다.
**PRD AC**: FR-5의 AC 1, 2, 3, 4
**Edge Cases**: 모든 고객사 선택 해제(최소 1개 유지), 이메일 중복, 존재하지 않는 고객사ID

### Risks:
- Phase 2의 Customer 모듈에 의존 (고객사가 먼저 존재해야 함)

### Tests:
- [x] CreateContactDto: 유효성 검증 (customerIds 필수/최소1개, 이메일, 선택 필드)
- [x] ContactService.create: 고객사 관계 생성, 미존재 고객사 BadRequest, 이메일 중복 Conflict
- [x] ContactService.findByCustomer: 페이지네이션 조회
- [x] ContactService.updateCustomers: 관계 업데이트, 미존재 고객사 BadRequest
- [x] ContactService.softDelete: deletedAt 설정

---

## Phase 4: Google OAuth 인증 - 고객 (FR-1)

**Scope**: `apps/api-server/src/auth/`
**행동 목표**: 고객이 Google 계정(AWS Cognito)으로 로그인할 수 있고, 사전 등록된 이메일만 허용되며, JWT가 발급된다. 첫 로그인 시 googleId가 자동 연결된다.
**PRD AC**: FR-1의 AC 1, 2, 3, 4, 5, 6
**Edge Cases**: State 토큰 불일치, 비활성 고객, Authorization Code 만료, 동일 Google 계정 중복 연결 시도

### Risks:
- AWS Cognito 외부 의존성 -- 토큰 교환/userInfo 호출을 모킹해야 함
- Phase 1의 GoogleOAuthSession, RefreshToken 모델에 의존

### Tests:
- [x] initiateGoogleLogin: OAuth 세션 생성, Authorization URL 반환
- [x] handleGoogleCallback: 등록된 고객 인증 및 JWT 발급
- [x] handleGoogleCallback: 유효하지 않은 state → BadRequestException
- [x] handleGoogleCallback: 만료된 state → BadRequestException
- [x] handleGoogleCallback: 미등록 이메일 → UnauthorizedException
- [x] handleGoogleCallback: 비활성 고객 → UnauthorizedException
- [x] handleGoogleCallback: 첫 Google 로그인 시 googleId 자동 연결
- [x] handleGoogleCallback: 중복 Google 계정 연결 → ConflictException

---

## Phase 5: Google OAuth 인증 - 관리자 (FR-2)

**Scope**: `apps/api-server/src/auth/` (admin 관련 엔드포인트 추가)
**행동 목표**: 관리자가 별도 엔드포인트(`/admin/auth/google/callback`)로 Google 로그인할 수 있고, JWT에 adminId/role이 포함된다.
**PRD AC**: FR-2의 AC 1, 2, 3
**Edge Cases**: 고객 콜백으로 관리자 로그인 시도(실패), 관리자 콜백으로 고객 로그인 시도(실패)

### Risks:
- Phase 4의 공통 OAuth 로직을 재사용하면서 고객/관리자 분기가 올바르게 작동해야 함

### Tests:
- [x] handleGoogleCallback(ADMIN): 등록된 관리자 인증, JWT에 role 포함
- [x] handleGoogleCallback(ADMIN): 미등록 관리자 → UnauthorizedException
- [x] handleGoogleCallback(ADMIN): userType 불일치 → BadRequestException

---

## Phase 6: 토큰 관리 및 로그아웃 (FR-3)

**Scope**: `apps/api-server/src/auth/` (refresh, logout, guards)
**행동 목표**: Access Token 만료 시 Refresh Token으로 재발급(Rotation 포함)되고, 로그아웃 시 Refresh Token이 무효화된다. AuthGuard와 RolesGuard가 보호된 엔드포인트에 적용된다.
**PRD AC**: FR-3의 AC 1, 2, 3, 4
**Edge Cases**: 이미 사용된 Refresh Token 재사용 시 모든 토큰 무효화 (탈취 감지)

### Risks:
- Refresh Token Rotation 로직이 동시 요청에서 race condition 발생 가능
- Guard 적용 시 Phase 2, 3의 기존 엔드포인트에 영향

### Tests:
- [x] refreshTokens: 새 토큰 페어 발급 + Rotation (기존 토큰 revoke)
- [x] refreshTokens: 만료된 Refresh Token → UnauthorizedException
- [x] refreshTokens: 이미 사용된 토큰 재사용 → 전체 토큰 무효화
- [x] logout: 사용자의 모든 Refresh Token revoke
- [x] JwtAuthGuard: 유효한 Bearer 토큰 허용
- [x] JwtAuthGuard: 토큰 없음 → UnauthorizedException
- [x] JwtAuthGuard: 유효하지 않은 토큰 → UnauthorizedException
- [x] RolesGuard: 역할 요구 없으면 통과
- [x] RolesGuard: 필요 역할 보유 시 통과
- [x] RolesGuard: 필요 역할 미보유 → ForbiddenException

---

# Frontend Logic (TDD)

## Phase 7: API 클라이언트 및 토큰 관리 (FR-1, FR-3)

**Scope**: `apps/user-client/src/lib/api.ts`, `apps/user-client/src/contexts/auth.tsx` (또는 zustand store)
**행동 목표**: API 클라이언트가 Access Token을 자동 첨부하고, 401 응답 시 Refresh Token으로 자동 갱신한다. 인증 상태(로그인/로그아웃)가 전역으로 관리된다.
**PRD AC**: FR-3의 AC 4 (HttpOnly 쿠키), FR-1의 AC 6 (로그아웃)
**Edge Cases**: Refresh Token 갱신 중 동시 요청 처리, 갱신 실패 시 로그인 페이지 리다이렉트

### Tests:
- [x] createApiClient: axios 인스턴스 생성
- [x] createApiClient: request interceptor에서 Authorization 헤더 첨부
- [x] createApiClient: 토큰 없을 때 헤더 미첨부
- [x] useAuthStore: 초기 상태 (미인증)
- [x] useAuthStore: setAuth로 토큰+사용자 설정
- [x] useAuthStore: logout 시 상태 초기화
- [x] useAuthStore: setToken으로 토큰만 업데이트

---

# UI/UX (Non-TDD)

## Phase 8: 로그인 페이지 및 콜백 처리 (FR-1)

**Scope**: `apps/user-client/src/pages/auth/`

### Tasks:
- [x] Google 로그인 버튼 (백엔드 /auth/google/login으로 리다이렉트)
- [x] `/auth/callback` 콜백 페이지 (토큰 수신 및 store 저장)
- [x] 로그인 성공 시 메인 페이지로 리다이렉트
- [x] 에러 상태 표시 (미등록, 비활성 등)
- [x] 로그아웃 버튼 및 처리

---

## Notes

- API 서버: Jest + ts-jest (ESM), Frontend: Vitest + jsdom + testing-library
- Prisma 7 + PrismaPg adapter 사용 중
- AWS Cognito 의존성은 서비스 레이어에서 추상화하여 테스트 시 모킹
- 관리자 전용 웹 클라이언트(admin-client)는 Out of Scope -- 관리자 API만 구현
- Phase 1은 스키마 + 공통 모듈이므로 빠르게 진행 가능
- Phase 2, 3은 순차 의존 (고객사 → 담당자)
- Phase 4, 5는 인증이므로 Phase 2, 3과 독립적으로 진행 가능하나 Phase 1 이후 시작
