# TDD Plan: 빌링 대시보드 (비용 조회)

**PRD**: `docs/03-billing-dashboard/prd.md`
**Created**: 2026-03-06
**Status**: Planning

---

# Backend (TDD)

## Phase 1: Prisma 스키마 확장 (전제조건)

**Scope**: `apps/api-server/prisma/schema.prisma`
**행동 목표**: BillingQuery, BillingData, MSPCost, BillingExport 모델과 관련 Enum(AggregationType, BillingQueryStatus)이 정의되어 마이그레이션이 완료된다.
**PRD AC**: 모든 FR의 전제조건 (데이터 모델)
**Edge Cases**: 없음 (스키마 정의 단계)

### Tests:
_(비워둠 -- `/go-phase` 실행 시 발견하면서 추가)_

---

## Phase 2: Spike -- AWS Cost Explorer/Athena 연동 방식

**목적**: AWS CUR + Athena 쿼리 방식의 실현 가능성과 인터페이스 설계를 확인한다.
**질문**:
1. Athena 쿼리 SDK(@aws-sdk/client-athena)의 비동기 쿼리 실행/결과 폴링 패턴은?
2. CUR 테이블 스키마(컬럼명, 타입)가 SDD의 쿼리와 일치하는가?
3. 로컬 개발 시 Athena를 어떻게 모킹할 것인가? (인터페이스 추상화 수준)
4. S3 Presigned URL로 CSV 다운로드 링크를 제공하는 방식은?

**결과에 따른 분기**:
- Athena SDK 사용 가능 → Phase 3부터 `AwsCostDataSource` 인터페이스로 추상화하여 진행
- 제약 발견 → 대안 접근 (Cost Explorer API 직접 사용 등)

---

## Phase 3: 비용 계산 로직 (FR-1 핵심)

**Scope**: `apps/api-server/src/billing/cost-calculator.service.ts`
**행동 목표**: 원시 AWS 비용 데이터에 고객사 분배율(billableRate)을 적용한 할당 비용과, 사업 그룹별 MSP 등급 비율을 적용한 MSP 비용을 정확하게 계산한다. 외부 의존성 없는 순수 비즈니스 로직이다.
**PRD AC**: FR-1의 AC 4 (할당 비용), AC 5 (MSP 비용), AC 6 (총 비용)
**Edge Cases**: 비율 0%(청구 제외), 소수점 정밀도, 비용 데이터 빈 배열

### Tests:
_(비워둠 -- `/go-phase` 실행 시 발견하면서 추가)_

---

## Phase 4: 비용 조회 서비스 (FR-1)

**Scope**: `apps/api-server/src/billing/billing.service.ts`, `apps/api-server/src/billing/aws-cost-explorer.service.ts`
**행동 목표**: 고객이 기간/집계단위/필터를 설정하여 비용을 조회할 수 있다. AWS 데이터소스에서 원시 비용을 가져오고, Phase 3의 계산기로 분배율/MSP 비용을 적용하며, 결과를 페이지네이션하여 반환한다. 조회 이력이 자동 기록된다.
**PRD AC**: FR-1의 AC 1~8
**Edge Cases**: 조회 기간 365일 초과, startDate >= endDate, 권한 없는 계정 조회, API 장애, 데이터 없음

### Risks:
- AWS Cost Explorer/Athena를 인터페이스로 추상화하여 모킹해야 함
- 고객-계약-AWS계정 권한 검증이 02-contract-management 모듈에 의존

### Tests:
_(비워둠 -- `/go-phase` 실행 시 발견하면서 추가)_

---

## Phase 5: 비용 상세 조회 (FR-2)

**Scope**: `apps/api-server/src/billing/billing.service.ts`
**행동 목표**: 특정 AWS 계정+서비스+SKU 조합의 일별 사용량/비용 변화와 Tag별 비용 분석을 조회할 수 있다.
**PRD AC**: FR-2의 AC 1~3
**Edge Cases**: 권한 없는 계정, Tag 없는 리소스

### Tests:
_(비워둠 -- `/go-phase` 실행 시 발견하면서 추가)_

---

## Phase 6: CSV 다운로드 (FR-3)

**Scope**: `apps/api-server/src/billing/billing-export.service.ts`
**행동 목표**: 조회 조건의 비용 데이터를 UTF-8+BOM CSV 파일로 생성하여 S3에 업로드하고, 14일 유효한 Presigned URL을 반환한다. 다운로드 이력이 기록된다.
**PRD AC**: FR-3의 AC 1~6
**Edge Cases**: 다운로드 링크 만료, CSV 생성 실패, 데이터 없음(헤더만)

### Risks:
- S3 업로드/Presigned URL 생성을 모킹해야 함

### Tests:
_(비워둠 -- `/go-phase` 실행 시 발견하면서 추가)_

---

## Phase 7: 조회 이력 (FR-4)

**Scope**: `apps/api-server/src/billing/billing-history.service.ts`
**행동 목표**: 고객의 비용 조회 이력을 페이지네이션으로 조회하고, 이력에서 동일 조건 재조회 및 CSV 재다운로드가 가능하다. 1년 초과 이력은 자동 삭제된다.
**PRD AC**: FR-4의 AC 1~5
**Edge Cases**: 보관 기간 초과 자동 삭제

### Tests:
_(비워둠 -- `/go-phase` 실행 시 발견하면서 추가)_

---

## Phase 8: 비용 비교 분석 (FR-5)

**Scope**: `apps/api-server/src/billing/billing-comparison.service.ts`
**행동 목표**: 월별(최대 12개월) 또는 프로젝트별(최대 6개월) 비용 추이를 비교하고, 전월 대비 증감률과 평균/최대/최소 요약을 제공한다.
**PRD AC**: FR-5의 AC 1~4
**Edge Cases**: 비교 기간에 데이터 없음, 첫 기간의 previousPeriodCost/changePercentage = null

### Tests:
_(비워둠 -- `/go-phase` 실행 시 발견하면서 추가)_

---

# UI/UX (Non-TDD)

## Phase 9: 비용 조회 대시보드 (FR-1, FR-2)

**Scope**: `apps/user-client/src/pages/billing/`

### Tasks:
- [ ] 비용 조회 필터 패널 (기간, 집계단위, 프로젝트/서비스/SKU/Tag 필터)
- [ ] 비용 요약 카드 (AWS 비용, MSP 비용, 총 비용)
- [ ] 비용 목록 테이블 (페이지네이션)
- [ ] 비용 상세 드릴다운 뷰 (일별 차트, Tag별 비중)

---

## Phase 10: CSV 다운로드 및 조회 이력 (FR-3, FR-4)

**Scope**: `apps/user-client/src/pages/billing/`

### Tasks:
- [ ] CSV 다운로드 버튼 (생성 중 로딩, 완료 시 다운로드)
- [ ] 조회 이력 목록 페이지 (조건 요약, 재조회 버튼)
- [ ] 이력 상세 모달 (조회 조건 전체, CSV 재다운로드)

---

## Phase 11: 비용 비교 분석 화면 (FR-5)

**Scope**: `apps/user-client/src/pages/billing/`, `apps/user-client/src/components/charts/`

### Tasks:
- [ ] 월별 비용 추이 라인/바 차트
- [ ] 프로젝트별 비용 비교 차트
- [ ] 증감률 표시 (상승/하락 색상 구분)
- [ ] 요약 카드 (평균, 최대, 최소)

---

## Notes

- **Phase 2(Spike)가 선행 필수** -- AWS Athena/S3 연동 방식 확인 후 인터페이스 설계
- Phase 3(비용 계산)은 외부 의존성 없는 순수 로직이므로 TDD에 가장 적합
- AWS Cost Explorer/Athena, S3는 인터페이스로 추상화하여 서비스 레이어에서 모킹
- 02-contract-management의 Contract, AWSAccount, BillableRate, ManagedServiceLevel에 의존
- 모든 API는 고객 인증 필수 -- JwtAuthGuard 적용
- SDD 참조: `docs/sdd/aws-billing-dashboard-sdd.md`
