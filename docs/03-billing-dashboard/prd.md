# PRD: 빌링 대시보드 (비용 조회)

**Created**: 2026-03-06
**Status**: Draft
**Prerequisites**: 02-contract-management (계약, 사업 그룹, AWS 계정, 청구 비율, MSP 등급)

---

## 1. Problem

### 배경
MSP 고객사가 자신의 AWS 비용을 확인하려면 매번 MSP 담당자에게 요청해야 한다. MSP 담당자는 AWS Cost Explorer에서 수동으로 데이터를 추출하고, 고객사별 분배율과 MSP 비용을 수작업으로 계산한 후 엑셀로 전달한다.

### 문제
1. 고객이 자신의 비용을 즉시 확인할 수 없어 의사결정 지연
2. 수동 계산으로 인한 비용 정산 오류 발생
3. 분배율·MSP 비용 적용 로직이 사람마다 달라 일관성 부재
4. 비용 추이 분석(월별 비교, 프로젝트별 비교)이 수작업으로만 가능

### 영향
- 고객 불만 및 비용 확인 요청 대응에 MSP 인력 소모
- 정산 오류 시 고객 신뢰 하락 및 재정산 비용 발생

---

## 2. Functional Requirements

### FR-1: 비용 조회 (필터링 및 집계)

**Description**: 고객이 다양한 기준으로 자신의 AWS 비용을 조회한다. 고객사별 분배율과 MSP 비용이 자동 적용된다.

**참조 SDD**: `docs/sdd/aws-billing-dashboard-sdd.md` — Spec 1

**Acceptance Criteria**:
- [ ] 조회 기간(startDate~endDate), 집계 단위(TOTAL/BY_PROJECT/BY_SERVICE/BY_SKU/BY_TAG)를 설정하여 비용을 조회할 수 있다
- [ ] 프로젝트, 서비스, SKU, Tag(KEY:VALUE) 필터를 선택적으로 적용할 수 있다
- [ ] 고객은 자신이 속한 계약의 AWS 계정만 조회 가능하다
- [ ] 할당 비용 = usageCost × (billableRate / 100) 계산이 정확하다
- [ ] MSP 비용 = 할당 비용 합계 × (msrPercentage / 100) 계산이 정확하다
- [ ] 총 비용 = 할당 비용 합계 + MSP 비용 합계로 표시된다
- [ ] 결과가 페이지네이션(기본 100개, 최대 1000개)으로 반환된다
- [ ] 조회 이력이 자동 기록된다 (조회 조건, 결과 요약, 실행 시간)

**Edge Cases**:
- 조회 기간 365일 초과: "조회 기간은 최대 365일입니다" 에러
- startDate >= endDate: "종료일은 시작일보다 이후여야 합니다" 에러
- 권한 없는 AWS 계정 조회: "접근 권한이 없는 프로젝트입니다" 에러
- Cost Explorer API 장애: "비용 데이터 조회에 실패했습니다. 잠시 후 다시 시도하세요" 에러
- 조회 기간에 데이터 없음: 빈 배열 반환, 총 비용 0

---

### FR-2: 비용 상세 조회 (드릴다운)

**Description**: 특정 비용 항목의 일별 사용량/비용 변화와 Tag별 비용 분석을 조회한다.

**참조 SDD**: `docs/sdd/aws-billing-dashboard-sdd.md` — Spec 2

**Acceptance Criteria**:
- [ ] AWS 계정 + 서비스 + SKU 조합으로 상세 비용을 조회할 수 있다
- [ ] 일별 사용량(quantity), 단가(unitPrice), 사용 비용(usageCost), 할당 비용(allocatedCost)이 표시된다
- [ ] Tag가 있는 리소스의 경우 Tag별 비용 비중(percentage)이 분석된다

**Edge Cases**:
- 조회 가능한 계정이 아님: 권한 검증 실패
- Tag가 없는 리소스: Tag 분석 영역이 빈 배열로 반환

---

### FR-3: CSV 다운로드

**Description**: 현재 조회 조건의 비용 데이터를 CSV 파일로 다운로드한다.

**참조 SDD**: `docs/sdd/aws-billing-dashboard-sdd.md` — Spec 3

**Acceptance Criteria**:
- [ ] `POST /api/customer/billing/export/csv`로 CSV 생성을 요청하면 다운로드 URL이 반환된다
- [ ] CSV 파일은 UTF-8 인코딩 + BOM이 포함된다 (엑셀 한국어 호환)
- [ ] CSV에 헤더행, 데이터행, 합계행이 포함된다
- [ ] 파일명: `billing_{customerId}_{startDate}_{endDate}.csv`
- [ ] 다운로드 링크는 14일간 유효하다
- [ ] 다운로드 이력이 기록된다

**Edge Cases**:
- 다운로드 링크 만료: "다운로드 링크가 만료되었습니다. 다시 조회해주세요" 메시지
- CSV 생성 실패: "파일 생성에 실패했습니다. 잠시 후 다시 시도하세요" 에러
- 데이터 없음: 헤더만 포함된 빈 CSV 생성

---

### FR-4: 비용 조회 이력

**Description**: 과거 비용 조회 이력을 확인하고, 이력에서 재조회/CSV 재다운로드할 수 있다.

**참조 SDD**: `docs/sdd/aws-billing-dashboard-sdd.md` — Spec 4

**Acceptance Criteria**:
- [ ] 조회 이력 목록을 페이지네이션(기본 20개)으로 조회할 수 있다
- [ ] 각 이력에 조회 조건, 결과 요약(총 비용, 건수), 조회 시간이 표시된다
- [ ] 이력에서 동일 조건으로 재조회할 수 있다
- [ ] 이력에서 CSV를 다시 다운로드할 수 있다
- [ ] 조회 이력은 최대 1년 보관된다

**Edge Cases**:
- 이력 보관 기간 초과: 자동 삭제

---

### FR-5: 비용 비교 분석

**Description**: 월별 또는 프로젝트별 비용 추이를 비교 분석한다.

**참조 SDD**: `docs/sdd/aws-billing-dashboard-sdd.md` — Spec 5

**Acceptance Criteria**:
- [ ] 월별 비교(BY_MONTH)로 최대 12개월까지 비용 추이를 조회할 수 있다
- [ ] 프로젝트별 비교(BY_PROJECT)로 최대 6개월까지 비용 추이를 조회할 수 있다
- [ ] 전월 대비 증감률(changePercentage)이 계산된다
- [ ] 평균 월간 비용, 최대/최소 비용 기간이 요약으로 제공된다

**Edge Cases**:
- 비교 기간에 데이터 없음: 빈 배열 반환
- 첫 번째 기간은 previousPeriodCost와 changePercentage가 null

---

## 3. Affected Code

**수정 대상 (신규 생성):**

API Server (`apps/api-server/`):
- `prisma/schema.prisma` — BillingQuery, BillingData, MSPCost, BillingExport 모델 추가
- `src/billing/` — 비용 조회, 상세 조회, 비교 분석, CSV 내보내기 모듈
- `src/billing/aws-cost-explorer.service.ts` — AWS Cost Explorer/Athena 연동 서비스
- `src/billing/cost-calculator.service.ts` — 분배율/MSP 비용 계산 로직

User Client (`apps/user-client/`):
- `src/pages/billing/` — 대시보드, 조회, 상세, 비교 분석, 이력 페이지
- `src/components/charts/` — 비용 추이 그래프, Tag 비중 차트

**의존성:**
- AWS Cost Explorer / Amazon Athena — 비용 데이터 쿼리
- Amazon S3 — CSV 파일 저장
- 02-contract-management의 Contract, AWSAccount, BillableRate, ManagedServiceLevel

---

## 4. Out of Scope

- 비용 예측 (Cost Forecast)
- 비용 이상 탐지 (Cost Anomaly Detection)
- 비용 알림 (예산 초과 알림)
- 실시간 비용 스트리밍 (배치 조회만 지원)
- 다중 통화 지원 (USD만)
- AWS 외 클라우드 비용 (Azure, GCP)
