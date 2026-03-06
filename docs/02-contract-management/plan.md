# TDD Plan: 계약 관리

**PRD**: `docs/02-contract-management/prd.md`
**Created**: 2026-03-06
**Status**: Planning

---

# Backend (TDD)

## Phase 1: Prisma 스키마 확장 (전제조건)

**Scope**: `apps/api-server/prisma/schema.prisma`
**행동 목표**: Contract, Contract_Customer, BusinessGroup, AWSAccount, AWSAccount_Customer_BillableRate, ManagedServiceLevel, ManagedServiceLevel_ServiceItem, BusinessGroup_Customer_Contact 모델과 관련 Enum이 정의되어 마이그레이션이 완료된다.
**PRD AC**: 모든 FR의 전제조건 (데이터 모델)
**Edge Cases**: 없음 (스키마 정의 단계)

### Tests:
_(비워둠 -- `/go-phase` 실행 시 발견하면서 추가)_

---

## Phase 2: MSP 등급 마스터 데이터 CRUD (FR-7)

**Scope**: `apps/api-server/src/managed-service-level/`
**행동 목표**: MSP 등급(코드, 이름, MSP 비율)을 CRUD하고, 등급별 서비스 항목을 추가/삭제할 수 있다. 등급 코드는 유니크하며 생성 후 변경 불가하다. 사용 중인 등급은 삭제할 수 없다.
**PRD AC**: FR-7의 AC 1, 2, 3, 4, 5, 6
**Edge Cases**: 등급 코드 중복, 사용 중 삭제 시도, MSP 비율 범위 초과, 동일 서비스 항목 중복

### Tests:
_(비워둠 -- `/go-phase` 실행 시 발견하면서 추가)_

---

## Phase 3: 계약 생성 및 조회 (FR-1, FR-2)

**Scope**: `apps/api-server/src/contract/`
**행동 목표**: 관리자가 계약을 생성(계약번호 유일성, 날짜 검증, 최소 1개 고객사)하고, 목록/상세를 페이지네이션·검색·필터링으로 조회할 수 있다. 생성 시 version=1, status=ACTIVE로 설정된다.
**PRD AC**: FR-1의 AC 1~5 / FR-2의 AC 1~4
**Edge Cases**: 중복 계약번호, 종료일 < 시작일, 고객사 미선택, 동시 생성 요청, 존재하지 않는 contractId 조회

### Risks:
- 01-auth-and-customer의 Customer 모델 의존 (고객사 존재 검증)

### Tests:
_(비워둠 -- `/go-phase` 실행 시 발견하면서 추가)_

---

## Phase 4: 계약 버전 생성 - 고객사 변경 (FR-3)

**Scope**: `apps/api-server/src/contract/` (버전 생성 로직)
**행동 목표**: 계약의 고객사를 추가/제거하면 새 버전(version+1)이 생성되고 이전 버전은 ARCHIVED된다. 기존 사업 그룹, 청구 비율, MSP 등급 정보가 새 버전에 상속된다. 이 Phase에서 버전 생성 + 스냅샷 상속의 핵심 패턴을 확립한다.
**PRD AC**: FR-3의 AC 1~5
**Edge Cases**: 모든 고객사 제거 시도, 변경사항 없음 감지, 존재하지 않는 고객사ID

### Risks:
- 버전 생성 + 스냅샷 상속이 트랜잭션 내에서 원자적으로 수행되어야 함
- 이후 Phase 5~8이 이 패턴을 재사용하므로 설계가 중요

### Tests:
_(비워둠 -- `/go-phase` 실행 시 발견하면서 추가)_

---

## Phase 5: 사업 그룹 관리 (FR-4)

**Scope**: `apps/api-server/src/business-group/`
**행동 목표**: 계약 내 사업 그룹을 추가/수정/삭제(INACTIVE)하면 새 계약 버전이 생성된다. 사업 그룹명은 계약 내 유니크하며, 연결된 AWS 계정 정보가 새 버전에 상속된다.
**PRD AC**: FR-4의 AC 1~4
**Edge Cases**: 중복 사업 그룹명, 변경사항 없음 감지

### Risks:
- Phase 4의 버전 생성 패턴에 의존

### Tests:
_(비워둠 -- `/go-phase` 실행 시 발견하면서 추가)_

---

## Phase 6: AWS 계정 관리 (FR-5)

**Scope**: `apps/api-server/src/business-group/` (AWS 계정 서브 모듈)
**행동 목표**: 사업 그룹 내 AWS 계정을 추가/수정/삭제(INACTIVE)하면 새 계약 버전이 생성된다. AWS 계정ID는 12자리 숫자 형식이 검증되고 시스템 전체 유니크하다.
**PRD AC**: FR-5의 AC 1~5
**Edge Cases**: AWS 계정ID 형식 오류, 중복 AWS 계정ID, 존재하지 않는 사업 그룹ID

### Risks:
- Phase 5의 사업 그룹 모듈에 의존

### Tests:
_(비워둠 -- `/go-phase` 실행 시 발견하면서 추가)_

---

## Phase 7: 청구 비율 설정 (FR-6)

**Scope**: `apps/api-server/src/billable-rate/`
**행동 목표**: AWS 계정별로 고객사 비용 청구 비율(%)을 설정하면 새 계약 버전이 생성된다. 모든 고객사 비율의 합계가 100%(오차 +/-0.01%)로 검증된다.
**PRD AC**: FR-6의 AC 1~5
**Edge Cases**: 합계 != 100%, 계약에 속하지 않은 고객사 포함, 변경사항 없음 감지

### Tests:
_(비워둠 -- `/go-phase` 실행 시 발견하면서 추가)_

---

## Phase 8: MSP 등급 지정 및 담당자 배정 (FR-8, FR-9)

**Scope**: `apps/api-server/src/business-group/` (MSP 등급 지정, 담당자 배정)
**행동 목표**: 사업 그룹에 MSP 등급을 지정/변경하면 새 계약 버전이 생성된다. 사업 그룹 내 각 고객사에 담당자를 배정할 수 있으며, 해당 계약 고객사에 속한 담당자만 배정 가능하다.
**PRD AC**: FR-8의 AC 1~3 / FR-9의 AC 1~4
**Edge Cases**: 동일 등급 재지정, 존재하지 않는 등급ID, 담당자 미배정 고객사, 계약에 속하지 않은 고객사/담당자

### Tests:
_(비워둠 -- `/go-phase` 실행 시 발견하면서 추가)_

---

## Phase 9: 변경 이력 조회 및 버전 비교 (FR-10)

**Scope**: `apps/api-server/src/contract-history/`
**행동 목표**: 계약번호 기준 모든 버전을 최신순 조회하고, 변경 유형 필터링, 특정 버전 스냅샷 조회, 두 버전 간 diff 비교가 가능하다. 모든 버전은 영구 보존된다.
**PRD AC**: FR-10의 AC 1~5
**Edge Cases**: 존재하지 않는 계약번호, 비교 대상 버전 미존재

### Tests:
_(비워둠 -- `/go-phase` 실행 시 발견하면서 추가)_

---

# UI/UX (Non-TDD)

## Phase 10: 계약 목록 및 상세 화면 (FR-1, FR-2)

**Scope**: `apps/user-client/src/pages/contract/`

### Tasks:
- [ ] 계약 목록 테이블 (페이지네이션, 검색, 상태 필터)
- [ ] 계약 생성 폼 (계약번호, 계약명, 기간, 고객사 선택)
- [ ] 계약 상세 페이지 (고객사 목록, 사업 그룹 목록, 탭 구조)

---

## Phase 11: 사업 그룹 및 AWS 계정 관리 화면 (FR-4, FR-5, FR-6)

**Scope**: `apps/user-client/src/pages/contract/`

### Tasks:
- [ ] 사업 그룹 추가/수정/삭제 UI
- [ ] AWS 계정 추가/수정/삭제 UI (12자리 형식 입력 마스크)
- [ ] 청구 비율 설정 UI (합계 100% 실시간 검증)

---

## Phase 12: MSP 등급 관리 및 변경 이력 화면 (FR-7, FR-8, FR-10)

**Scope**: `apps/user-client/src/pages/managed-service-level/`, `apps/user-client/src/pages/contract/`

### Tasks:
- [ ] MSP 등급 목록/생성/수정 화면
- [ ] 서비스 항목 관리 UI
- [ ] 사업 그룹별 MSP 등급 지정 UI
- [ ] 계약 변경 이력 타임라인 뷰
- [ ] 버전 비교(diff) 화면

---

## Notes

- Phase 4에서 확립하는 "버전 생성 + 스냅샷 상속" 패턴이 Phase 5~8에서 반복 사용됨 -- Phase 4 설계에 가장 많은 시간 투자 필요
- 01-auth-and-customer의 Customer, Contact, AdminUser, AuthGuard에 의존
- Phase 2(MSP 등급)는 독립적이므로 Phase 3과 병렬 진행 가능
- 모든 버전 생성 작업은 Prisma 트랜잭션 내에서 원자적으로 수행
- SDD 참조: `docs/sdd/aws-contract-management-sdd.md`
