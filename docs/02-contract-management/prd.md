# PRD: 계약 관리

**Created**: 2026-03-06
**Status**: Draft
**Prerequisites**: 01-auth-and-customer (고객사, 담당자, 인증 체계)

---

## 1. Problem

### 배경
MSP 회사가 고객사와 맺는 계약에는 고객사(N:N), 사업 그룹, AWS 계정, 고객사별 청구 비율, Managed Service 등급 등 복잡한 구조가 포함된다. 계약 정보는 시간에 따라 변경되며, 변경 시점의 정확한 계약 상태가 비용 정산의 근거가 된다.

### 문제
1. 계약 변경 이력이 관리되지 않아 "당시 청구 비율이 몇 %였는지" 확인 불가
2. 사업 그룹별 AWS 계정 할당과 청구 비율이 스프레드시트로 관리되어 오류 빈발
3. MSP 등급별 서비스 범위가 문서화되어 있지 않아 고객 분쟁 발생
4. 계약 변경 승인 프로세스 없이 즉시 반영되어 실수 복구가 어려움

### 영향
- 비용 정산 오류 → 고객 신뢰 하락
- 변경 이력 부재 → 분쟁 시 근거 제시 불가
- 후속 기능(빌링, Support Case)이 계약 데이터에 의존하므로 구현 불가

---

## 2. Functional Requirements

### FR-1: 계약 생성

**Description**: 시스템 관리자가 새 계약을 생성한다. 계약번호는 유일하며, 최소 1개 고객사를 포함해야 한다.

**참조 SDD**: `docs/sdd/aws-contract-management-sdd.md` — Spec 1

**Acceptance Criteria**:
- [ ] 계약번호(CNT-YYYY-NNN 형식)가 유일성 검증된다
- [ ] 계약 종료일이 시작일보다 이후인지 검증된다
- [ ] 최소 1개 이상의 고객사가 선택되어야 생성 가능하다
- [ ] 생성된 계약은 version=1, status=ACTIVE로 설정된다
- [ ] 계약-고객사 N:N 관계(Contract_Customer)가 생성된다

**Edge Cases**:
- 중복 계약번호: "이미 존재하는 계약번호입니다" 에러
- 종료일 < 시작일: 유효성 검사 실패
- 고객사 미선택: "최소 1개 이상의 고객사를 선택하세요" 에러
- 동시성 — 같은 계약번호로 동시 요청: 첫 번째만 성공

---

### FR-2: 계약 조회

**Description**: 계약 목록/상세를 조회한다. 검색, 필터링, 페이지네이션을 지원한다.

**참조 SDD**: `docs/sdd/aws-contract-management-sdd.md` — Spec 2

**Acceptance Criteria**:
- [ ] 계약 목록을 페이지네이션(10/20/50)으로 조회할 수 있다
- [ ] 계약명/계약번호로 검색할 수 있다 (case-insensitive)
- [ ] 상태(ACTIVE/INACTIVE/EXPIRED)로 필터링할 수 있다
- [ ] 계약 상세에서 고객사 목록, 사업 그룹 목록이 함께 조회된다

**Edge Cases**:
- 존재하지 않는 contractId: 404 에러 반환
- 총 개수 범위 초과: 빈 배열 반환

---

### FR-3: 계약-고객사 관계 변경 (새 버전 생성)

**Description**: 계약의 고객사를 추가/제거하면 새로운 계약 버전이 생성된다.

**참조 SDD**: `docs/sdd/aws-contract-management-sdd.md` — Spec 3

**Acceptance Criteria**:
- [ ] 고객사 변경 시 새로운 contractId가 생성되고 version이 +1된다
- [ ] 이전 버전은 ARCHIVED, 새 버전이 ACTIVE가 된다
- [ ] 기존 사업 그룹, 청구 비율, MSP 등급 정보가 새 버전에 상속된다
- [ ] 변경 이력에 changeType=CUSTOMER_CHANGE가 기록된다
- [ ] 변경 후에도 최소 1개 고객사가 유지되어야 한다

**Edge Cases**:
- 모든 고객사 제거 시도: "최소 1개 이상의 고객사를 선택해야 합니다" 에러
- 기존 버전과 동일한 고객사: "변경사항이 없습니다" 경고 (버전 생성 안 함)
- 존재하지 않는 고객사ID: 유효성 검사 오류

---

### FR-4: 사업 그룹 관리 (새 버전 생성)

**Description**: 계약 내 사업 그룹을 추가/수정/삭제하면 새로운 계약 버전이 생성된다.

**참조 SDD**: `docs/sdd/aws-contract-management-sdd.md` — Spec 4

**Acceptance Criteria**:
- [ ] 사업 그룹 변경 시 새로운 계약 버전이 생성된다 (changeType=BUSINESS_GROUP_CHANGE)
- [ ] 계약 내 동일 이름의 사업 그룹은 중복 불가하다
- [ ] 사업 그룹 삭제는 물리적 삭제가 아닌 INACTIVE 상태 변경이다
- [ ] 사업 그룹에 연결된 AWS 계정 정보가 새 버전에 상속된다

**Edge Cases**:
- 중복 사업 그룹명: "계약 내 이미 존재하는 사업 그룹명입니다" 에러
- 기존 버전과 동일한 구조: "변경사항이 없습니다" 경고

---

### FR-5: AWS 계정 관리 (새 버전 생성)

**Description**: 사업 그룹 내 AWS 계정을 추가/수정/삭제하면 새로운 계약 버전이 생성된다.

**참조 SDD**: `docs/sdd/aws-contract-management-sdd.md` — Spec 5

**Acceptance Criteria**:
- [ ] AWS 계정 변경 시 새로운 계약 버전이 생성된다 (changeType=AWS_ACCOUNT_CHANGE)
- [ ] AWS 계정ID는 12자리 숫자 형식이 검증된다
- [ ] AWS 계정ID는 시스템 전체에서 유니크하다
- [ ] 계정 삭제는 INACTIVE 상태 변경이다
- [ ] 계정의 청구 비율 정보가 새 버전에 상속된다

**Edge Cases**:
- 중복 AWS 계정ID: "이미 등록된 AWS 계정입니다" 에러
- AWS 계정ID 형식 오류(12자리 숫자가 아님): 유효성 검사 실패
- 존재하지 않는 사업 그룹ID: 404 에러

---

### FR-6: 고객사 청구 비율 설정 (새 버전 생성)

**Description**: AWS 계정별로 고객사 비용 청구 비율(%)을 설정한다. 합계는 반드시 100%여야 한다.

**참조 SDD**: `docs/sdd/aws-contract-management-sdd.md` — Spec 6

**Acceptance Criteria**:
- [ ] 청구 비율 변경 시 새로운 계약 버전이 생성된다 (changeType=BILLABLE_RATE_CHANGE)
- [ ] 모든 고객사 비율의 합계가 100%(오차 ±0.01%)로 검증된다
- [ ] 비율은 소수점 2자리까지 입력 가능하다 (0~100%)
- [ ] 비율 0%도 허용된다 (청구 제외 고객사)
- [ ] 비용 조회 시 해당 시점의 계약 버전 청구 비율이 참조된다

**Edge Cases**:
- 합계 != 100%: "청구 비율의 합계는 100%이어야 합니다" 에러
- 계약에 속하지 않은 고객사 포함: "계약에 포함되지 않은 고객사입니다" 에러
- 기존 버전과 동일한 비율: "변경사항이 없습니다" 경고

---

### FR-7: Managed Service 등급 관리 (마스터 데이터)

**Description**: MSP 등급을 시스템 전체 마스터 데이터로 CRUD한다. 등급별 서비스 항목과 MSP 비용 부과 수준(%)을 설정한다.

**참조 SDD**: `docs/sdd/aws-contract-management-sdd.md` — Spec 7, 8

**Acceptance Criteria**:
- [ ] 등급 코드(MSL-XXX)는 시스템 전체에서 유니크하다
- [ ] MSP 비용 부과 수준은 0~100%(소수점 2자리)로 설정된다
- [ ] 등급 수정 시 해당 등급을 사용 중인 모든 계약에 즉시 영향이 미치며, 영향받는 계약 수가 경고로 표시된다
- [ ] 등급 코드는 생성 후 변경 불가하다
- [ ] 등급별 서비스 항목(이름, 설명, 포함 여부)을 추가/삭제할 수 있다
- [ ] 같은 등급 내 동일 서비스 항목 중복 불가하다

**Edge Cases**:
- 등급 코드 중복: "이미 존재하는 등급 코드입니다" 에러
- 사용 중인 등급 삭제: "사업 그룹에서 사용 중인 등급은 삭제할 수 없습니다" 에러
- MSP 비율 범위 초과: "MSP 비율은 0~100% 사이여야 합니다" 에러

---

### FR-8: 사업 그룹별 MSP 등급 지정 (새 버전 생성)

**Description**: 사업 그룹에 MSP 등급을 지정/변경하면 새로운 계약 버전이 생성된다.

**참조 SDD**: `docs/sdd/aws-contract-management-sdd.md` — Spec 10

**Acceptance Criteria**:
- [ ] MSP 등급 변경 시 새로운 계약 버전이 생성된다 (changeType=MANAGED_SERVICE_LEVEL_CHANGE)
- [ ] 한 사업 그룹은 최대 1개의 MSP 등급을 보유한다 (또는 null)
- [ ] 등급 지정 시 해당 등급의 서비스 항목이 함께 표시된다

**Edge Cases**:
- 기존과 동일한 등급: "변경사항이 없습니다" 경고
- 존재하지 않는 등급ID: 404 에러

---

### FR-9: 사업 그룹별 고객사 담당자 지정

**Description**: 사업 그룹 내 각 고객사에 담당자를 배정한다.

**참조 SDD**: `docs/sdd/aws-contract-management-sdd.md` — Spec 9, 12

**Acceptance Criteria**:
- [ ] 사업 그룹 내 각 고객사에 최소 1명 이상의 담당자가 배정되어야 한다
- [ ] 1명의 담당자가 같은 사업 그룹 내 여러 고객사에 배정 가능하다
- [ ] 담당자는 해당 계약 고객사에 속한 담당자만 배정 가능하다
- [ ] 고객사별 배정된 담당자 목록을 페이지네이션으로 조회할 수 있다

**Edge Cases**:
- 일부 고객사에 담당자 미배정: "모든 고객사에 최소 1명 이상의 담당자를 배정해야 합니다" 에러
- 계약에 속하지 않은 고객사: "계약에 포함되지 않은 고객사입니다" 에러
- 해당 고객사에 속하지 않은 담당자: "해당 고객사의 담당자가 아닙니다" 에러

---

### FR-10: 계약 변경 이력 조회

**Description**: 계약의 모든 버전과 변경사항을 조회하고, 두 버전 간 차이를 비교할 수 있다.

**참조 SDD**: `docs/sdd/aws-contract-management-sdd.md` — Spec 11

**Acceptance Criteria**:
- [ ] 계약번호 기준으로 모든 버전 목록을 최신순으로 조회할 수 있다
- [ ] 변경 유형(CUSTOMER_CHANGE, BUSINESS_GROUP_CHANGE 등)으로 필터링할 수 있다
- [ ] 특정 버전의 전체 계약 스냅샷(고객사, 사업 그룹, AWS 계정, 청구 비율, MSP 등급)을 조회할 수 있다
- [ ] 두 버전 간 변경사항을 비교(diff) 조회할 수 있다
- [ ] 모든 버전은 영구 보존된다 (물리적 삭제 없음)

**Edge Cases**:
- 존재하지 않는 계약번호: 404 에러
- 비교 대상 버전 미존재: 404 에러

---

## 3. Affected Code

**수정 대상 (신규 생성):**

API Server (`apps/api-server/`):
- `prisma/schema.prisma` — Contract, Contract_Customer, BusinessGroup, AWSAccount, AWSAccount_Customer_BillableRate, ManagedServiceLevel, ManagedServiceLevel_ServiceItem, BusinessGroup_Customer_Contact 모델 추가
- `src/contract/` — 계약 CRUD, 버전 생성 로직, 스냅샷 상속 모듈
- `src/business-group/` — 사업 그룹 관리, AWS 계정 관리, 담당자 지정 모듈
- `src/billable-rate/` — 청구 비율 설정 모듈
- `src/managed-service-level/` — MSP 등급 CRUD, 서비스 항목 관리 모듈
- `src/contract-history/` — 변경 이력 조회, 버전 비교 모듈

**의존성:**
- 01-auth-and-customer의 Customer, Contact, AdminUser, AuthGuard

---

## 4. Out of Scope

- 계약 변경 승인 워크플로 (관리자 즉시 변경, 승인 프로세스 미적용)
- 계약 만료 자동 알림
- 계약서 PDF 생성/첨부
- 계약 삭제 시 관련 비용 데이터 처리 정책
