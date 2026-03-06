# PRD: 인증 및 고객사 관리

**Created**: 2026-03-06
**Status**: Draft
**Prerequisites**: 없음 (최초 구현)

---

## 1. Problem

### 배경
Public Cloud MSP 회사가 고객사와 관리자를 위한 웹 포털을 구축한다. 시스템 접근을 위한 인증 체계와 고객사 기초 데이터 관리가 모든 기능의 전제조건이다.

### 문제
1. 고객과 관리자가 통합 로그인할 수 있는 시스템이 없음
2. 고객사 정보와 담당자가 스프레드시트로 관리되어 추적·검색이 어려움
3. 담당자가 여러 고객사를 겸임하는 경우 관계 파악이 불가능

### 영향
- 고객 식별 불가로 후속 기능(계약, 빌링, Support Case) 구현 자체가 불가
- 담당자 변경 시 이력 추적 불가

---

## 2. Functional Requirements

### FR-1: Google 로그인 (고객)

**Description**: 고객이 Google 계정(AWS Cognito 연동)으로 로그인한다. 사전 등록된 이메일만 허용한다.

**참조 SDD**: `docs/sdd/aws-google-login-sdd.md` — Spec 1, 2, 4, 5, 6

**Acceptance Criteria**:
- [ ] "Google로 로그인" 버튼 클릭 시 AWS Cognito Hosted UI → Google 인증 페이지로 리다이렉트된다
- [ ] Google 인증 완료 후 `/auth/google/callback`에서 Authorization Code → Access Token 교환이 수행된다
- [ ] DB에 등록된 이메일이면 JWT(Access Token 1시간 + Refresh Token 30일)가 발급된다
- [ ] DB에 미등록 이메일이면 401 "등록되지 않은 고객입니다" 에러가 반환된다
- [ ] 첫 Google 로그인 시 기존 사용자의 googleId 필드가 자동 연결된다
- [ ] 로그아웃(`POST /auth/logout`) 시 Refresh Token이 DB에서 무효화되고 쿠키가 삭제된다

**Edge Cases**:
- State 토큰 불일치: "보안 검증 실패" 에러 반환
- 비활성(INACTIVE/SUSPENDED) 고객: "비활성 계정입니다" 에러 반환
- Authorization Code 만료(10분 초과): "구글 인증 실패" 에러 반환
- 동일 Google 계정으로 여러 사용자 연결 시도: 거부

---

### FR-2: Google 로그인 (관리자)

**Description**: 관리자가 별도 엔드포인트로 Google 로그인한다. 사전 등록된 관리자 이메일만 허용하며, 역할(Role) 정보가 토큰에 포함된다.

**참조 SDD**: `docs/sdd/aws-google-login-sdd.md` — Spec 3

**Acceptance Criteria**:
- [ ] `/admin/auth/google/callback`에서 관리자 DB 기반으로 인증된다
- [ ] JWT Payload에 adminId, email, role(SUPER_ADMIN/ADMIN/SUPPORT)이 포함된다
- [ ] 미등록 이메일로 관리자 로그인 시 401 "등록되지 않은 관리자입니다" 에러가 반환된다

**Edge Cases**:
- 고객 콜백 URL로 관리자 이메일 로그인: 고객 DB에 없으므로 실패
- 관리자 콜백 URL로 고객 이메일 로그인: 관리자 DB에 없으므로 실패

---

### FR-3: 토큰 관리

**Description**: Access Token 만료 시 Refresh Token으로 재발급하며, Refresh Token Rotation을 적용한다.

**참조 SDD**: `docs/sdd/aws-google-login-sdd.md` — Spec 4

**Acceptance Criteria**:
- [ ] `POST /auth/refresh`로 새 Access Token이 발급된다
- [ ] Refresh Token 사용 시 새 Refresh Token이 함께 발급된다 (Rotation)
- [ ] 만료된 Refresh Token 사용 시 401 "재로그인이 필요합니다" 에러가 반환된다
- [ ] Refresh Token은 HttpOnly 쿠키에 저장된다 (XSS 방지)

**Edge Cases**:
- 이미 사용된(Rotated) Refresh Token 재사용: 토큰 탈취로 간주, 해당 사용자의 모든 Refresh Token 무효화

---

### FR-4: 고객사 등록/조회/수정/삭제

**Description**: 시스템 관리자가 고객사 정보를 CRUD한다.

**참조 SDD**: `docs/sdd/aws-customer-management-sdd.md` — Spec 1

**Acceptance Criteria**:
- [ ] 고객사 등록 시 사업자등록번호(xxx-xx-xxxxx), 이메일, 고객사명의 유일성이 검증된다
- [ ] 고객사 목록을 페이지네이션(10/20/50)으로 조회하고, 이름/사업자등록번호로 검색할 수 있다
- [ ] 고객사 수정 시 유일성 검증이 동일하게 적용된다
- [ ] 고객사 삭제는 소프트 삭제(deletedAt)로 처리된다
- [ ] 신규 고객사는 기본 상태 ACTIVE로 설정된다

**Edge Cases**:
- 중복 사업자등록번호: "이미 존재하는 고객사입니다" 에러
- 사업자등록번호 형식 오류: 유효성 검사 실패
- 동시성 — 같은 사업자등록번호로 동시 등록: 첫 번째만 성공

---

### FR-5: 고객사 담당자 관리

**Description**: 시스템 관리자가 담당자를 등록하고, 담당자-고객사 N:N 관계를 관리한다.

**참조 SDD**: `docs/sdd/aws-customer-management-sdd.md` — Spec 2, 3, 4

**Acceptance Criteria**:
- [ ] 담당자 등록 시 이메일 유일성이 검증되고, 최소 1개 고객사가 연결되어야 한다
- [ ] 담당자-고객사 관계를 추가/제거할 수 있으며, 제거 후에도 최소 1개 고객사가 유지된다
- [ ] 특정 고객사의 담당자 목록을 페이지네이션으로 조회하고, 이름/이메일로 검색할 수 있다
- [ ] 담당자 삭제는 소프트 삭제(deletedAt)로 처리된다

**Edge Cases**:
- 담당자의 모든 고객사 선택 해제: "최소 1개 이상의 고객사를 선택해야 합니다" 에러
- 이메일 중복: "이미 등록된 담당자입니다" 에러
- 존재하지 않는 고객사ID 포함: 유효성 검사 오류

---

## 3. Affected Code

**수정 대상 (신규 생성):**

API Server (`apps/api-server/`):
- `prisma/schema.prisma` — Customer, Contact, CustomerContact, AdminUser, RefreshToken, GoogleOAuthSession 모델
- `src/auth/` — Google OAuth + AWS Cognito 연동, JWT 발급/검증, AuthGuard, RolesGuard
- `src/customer/` — 고객사 CRUD 모듈
- `src/contact/` — 담당자 CRUD, 담당자-고객사 관계 관리 모듈
- `src/common/` — 페이지네이션 DTO, 에러 핸들링, 소프트 삭제 필터

User Client (`apps/user-client/`):
- `src/pages/auth/` — Google 로그인 페이지, 콜백 처리
- `src/contexts/auth.tsx` — 인증 상태 관리 (토큰 저장/갱신)
- `src/lib/api.ts` — API 클라이언트 (인터셉터에서 자동 토큰 갱신)

**의존성:**
- AWS Cognito — Google OAuth Identity Provider 연동
- PostgreSQL — 데이터 저장소
- Prisma 7 — ORM

---

## 4. Out of Scope

- 관리자 전용 웹 클라이언트 (admin-client) — 별도 프로젝트
- Google 외 IdP (Kakao, Naver 등) 연동
- 2FA(Multi-Factor Authentication)
- 비밀번호 기반 로그인 (Google 전용)
- 고객사 일괄 등록 (CSV 업로드)
