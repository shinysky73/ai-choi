# 비용 조회 기능(빌링 대시보드) - 스펙 주도 개발(SDD) 문서

## 개요
- **기능명**: 비용 조회 기능
- **목적**: 고객이 자신의 비용을 확인할 수 있음
- **액터**: 고객
- **주요 요구사항**:
  - AWS Cost Explorer API로 비용 데이터 쿼리
  - 월별/일별/프로젝트/서비스/SKU/Tag별로 조회
  - 고객은 자신의 사업에 속한 비용만 조회 가능
  - 고객사별 분배율이 적용된 비용 표시
  - MSP 비용은 별도 항목으로 출력
  - 조회한 데이터를 CSV로 다운로드

---

## 스펙 상세

### Spec 1: 비용 조회 (필터링 및 집계)

#### Given (전제 조건)
- 고객이 인증된 상태
- 고객이 속한 계약에 최소 1개 이상의 AWS 계정 등록
- AWS Cost Explorer API 접근 가능

#### When (행동)
- 고객이 빌링 대시보드 진입
- 조회 조건 설정 후 조회 버튼 클릭
  - 조회 기간 (필수, 월/일 선택)
  - 집계 단위 (선택: 총액, 프로젝트별, 서비스별, SKU별, Tag별)
  - 프로젝트 필터 (선택, 다중 선택)
  - 서비스 필터 (선택, 다중 선택)
  - SKU 필터 (선택)
  - Tag 필터 (선택, KEY:VALUE 형식)

#### Then (기대 결과)
- AWS Cost Explorer에서 비용 데이터 쿼리
- 고객에게 할당된 AWS 계정의 비용만 필터링
- 고객사별 분배율 적용한 비용 계산
- MSP 비용 별도 계산 및 표시
- 조회 결과 표시
- 조회 이력 기록

#### 스펙 상세

**입력값 검증**:
```
- customerId: 인증된 고객ID
- startDate (필수): YYYY-MM-DD 형식, 현재 이전
- endDate (필수): YYYY-MM-DD 형식, startDate 이후
- aggregationType (선택): TOTAL, BY_PROJECT, BY_SERVICE, BY_SKU, BY_TAG (기본값: TOTAL)
- accountIds (선택): AWS Account ID 배열, 고객에게 할당된 계정만 가능
- services (선택): AWS 서비스명 배열 (예: Amazon EC2, Amazon S3, Amazon RDS)
- sku (선택): SKU명
- tags (선택): Tag 필터 배열 (예: environment:prod, team:backend)
- pageSize (선택): 1 ~ 1000, 기본값 100
- page (선택): 1 이상, 기본값 1
```

**출력값**:
```json
{
  "code": "SUCCESS",
  "data": {
    "customerId": "cust_001",
    "customerName": "ABC주식회사",
    "businessGroupId": "bg_001",
    "businessGroupName": "프로덕션 환경",
    "contractId": "contract_001",
    "queryPeriod": {
      "startDate": "2026-02-01",
      "endDate": "2026-02-28",
      "aggregationType": "BY_PROJECT"
    },
    "summary": {
      "awsCostBeforeMSP": 10000.00,
      "mspCost": 1500.00,
      "totalCost": 11500.00,
      "currency": "USD"
    },
    "billingData": [
      {
        "billingDate": "2026-02-01",
        "awsAccountId": "123456789012",
        "awsAccountName": "prod-main-service",
        "service": "Amazon EC2",
        "sku": "BoxUsage:c5.xlarge",
        "description": "Amazon EC2 C5 Instance running in us-east-1",
        "usageUnit": "core hours",
        "quantity": 720,
        "unitPrice": 5.50,
        "usageCost": 3960.00,
        "billableRate": 50.00,
        "allocatedCost": 1980.00,
        "currencyCode": "USD"
      },
      {
        "billingDate": "2026-02-15",
        "awsAccountId": "123456789012",
        "awsAccountName": "prod-main-service",
        "service": "Amazon S3",
        "sku": "TimedStorage-ByteHrs",
        "description": "Amazon S3 Standard Storage in us-east-1",
        "usageUnit": "GiB-months",
        "quantity": 100,
        "unitPrice": 0.020,
        "usageCost": 2.00,
        "billableRate": 50.00,
        "allocatedCost": 1.00,
        "currencyCode": "USD"
      }
    ],
    "mspCostDetails": [
      {
        "businessGroupId": "bg_001",
        "businessGroupName": "프로덕션 환경",
        "managedServiceLevel": "골드 등급",
        "msrPercentage": 15.00,
        "awsCostBeforeMSP": 1980.00,
        "mspCost": 297.00,
        "description": "Managed Service Charge (15%)"
      }
    ],
    "pagination": {
      "totalCount": 45,
      "pageNumber": 1,
      "pageSize": 100
    },
    "queriedAt": "2026-02-20T15:30:00Z"
  }
}
```

**비즈니스 규칙**:
- 조회 기간은 최대 1년까지 (365일)
- 고객은 자신이 속한 계약의 AWS 계정만 조회 가능
- 비용 데이터는 AWS Cost Explorer API에서 실시간 쿼리
- 할당 비용(allocatedCost) = usageCost × (billableRate / 100)
- MSP 비용 = 할당 비용 합계 × (msrPercentage / 100)
- 총 비용 = 할당 비용 합계 + MSP 비용 합계
- 조회 결과 페이지네이션 지원 (기본 100개, 최대 1000개)

**엣지 케이스**:
- 조회 기간이 365일 초과: "조회 기간은 최대 365일입니다" 에러
- startDate >= endDate: "종료일은 시작일보다 이후여야 합니다" 에러
- 고객에게 할당되지 않은 계정 선택: "접근 권한이 없는 프로젝트입니다" 에러
- Cost Explorer API 쿼리 실패: "비용 데이터 조회에 실패했습니다. 잠시 후 다시 시도하세요" 에러
- 조회 기간에 비용 데이터 없음: 빈 배열 반환, 총 비용 0

---

### Spec 2: 비용 조회 상세 (특정 항목 상세 조회)

#### Given (전제 조건)
- 고객이 인증된 상태
- 비용 조회 결과 화면 진입 또는 특정 항목 클릭

#### When (행동)
- 특정 비용 항목(SKU, 프로젝트 등)의 '상세' 버튼 클릭
- 또는 특정 항목으로 드릴다운 조회 수행

#### Then (기대 결과)
- 해당 항목의 상세 비용 정보 표시
- 일별 사용량 및 비용 변화 그래프 표시
- Tag별 비용 분석 (Tag이 있는 경우)

#### 스펙 상세

**입력값 검증**:
```
- customerId: 인증된 고객ID
- startDate (필수): YYYY-MM-DD
- endDate (필수): YYYY-MM-DD
- awsAccountId (필수): AWS Account ID
- service (선택): 서비스명
- sku (선택): SKU명
- tags (선택): Tag 필터 배열
```

**출력값**:
```json
{
  "code": "SUCCESS",
  "data": {
    "customerId": "cust_001",
    "awsAccountId": "123456789012",
    "service": "Amazon EC2",
    "sku": "BoxUsage:c5.xlarge",
    "queryPeriod": {
      "startDate": "2026-02-01",
      "endDate": "2026-02-28"
    },
    "summary": {
      "totalQuantity": 720,
      "totalUsageCost": 3960.00,
      "billableRate": 50.00,
      "totalAllocatedCost": 1980.00,
      "currencyCode": "USD"
    },
    "dailyBreakdown": [
      {
        "date": "2026-02-01",
        "quantity": 24,
        "unitPrice": 5.50,
        "usageCost": 132.00,
        "allocatedCost": 66.00
      },
      {
        "date": "2026-02-02",
        "quantity": 24,
        "unitPrice": 5.50,
        "usageCost": 132.00,
        "allocatedCost": 66.00
      }
    ],
    "tagBreakdown": [
      {
        "tag": "environment:prod",
        "quantity": 600,
        "usageCost": 3300.00,
        "allocatedCost": 1650.00,
        "percentage": 83.33
      },
      {
        "tag": "environment:dev",
        "quantity": 120,
        "usageCost": 660.00,
        "allocatedCost": 330.00,
        "percentage": 16.67
      }
    ]
  }
}
```

**비즈니스 규칙**:
- 조회 가능한 계정은 고객에게 할당된 계정만
- 상세 조회 결과는 일별로 분해 (최대 365개 행)
- Tag 분석은 AWS 리소스에 Tag가 있는 경우만 표시

---

### Spec 3: 비용 데이터 CSV 다운로드

#### Given (전제 조건)
- 고객이 인증된 상태
- 비용 조회 결과 화면 진입

#### When (행동)
- 비용 조회 결과 화면에서 'CSV 다운로드' 버튼 클릭
- 현재 조회 조건을 유지한 상태로 다운로드 진행

#### Then (기대 결과)
- CSV 파일 생성 (비용 데이터 전체 포함)
- 파일 다운로드 시작
- 다운로드 이력 기록

#### 스펙 상세

**입력값 검증**:
```
- customerId: 인증된 고객ID
- startDate (필수): YYYY-MM-DD
- endDate (필수): YYYY-MM-DD
- aggregationType (선택): 조회 시 사용한 집계 방식
- accountIds (선택): 조회 시 필터링한 AWS 계정
- services (선택): 조회 시 필터링한 서비스
```

**CSV 파일 포맷**:
```
고객명,사업그룹명,계약번호,청구일자,AWS계정,서비스,SKU,설명,사용량,단위,단가(USD),사용비용(USD),고객사분배율(%),할당비용(USD),MSP번등급,MSP비율(%),MSP비용(USD),총비용(USD),통화

ABC주식회사,프로덕션 환경,CNT-2026-001,2026-02-01,prod-main-account,Amazon EC2,BoxUsage:c5.xlarge,Amazon EC2 C5 Instance running in us-east-1,720,vCPU-Hours,5.50,3960.00,50.00,1980.00,골드 등급,15.00,297.00,2277.00,USD

... (이하 반복)

===== 합계 =====
총 AWS 사용 비용,10000.00
총 할당 비용,5000.00
총 MSP 비용,750.00
총 청구 비용,5750.00
```

**출력값**:
```json
{
  "code": "SUCCESS",
  "data": {
    "fileName": "billing_cust_001_20260201_20260228.csv",
    "fileSize": "45KB",
    "recordCount": 127,
    "generatedAt": "2026-02-20T15:35:00Z",
    "downloadUrl": "/api/customer/billing/downloads/billing_cust_001_20260201_20260228.csv",
    "expiresAt": "2026-03-06T15:35:00Z"
  }
}
```

**비즈니스 규칙**:
- CSV 파일명: `billing_{customerId}_{startDate}_{endDate}.csv`
- 다운로드 가능한 링크는 14일 유효
- 파일은 UTF-8 인코딩, BOM 포함
- 숫자는 쉼표 구분자 형식 (한국어 환경에서도 정상 보기 위해)

**엣지 케이스**:
- 다운로드 링크 만료: "다운로드 링크가 만료되었습니다. 다시 조회해주세요" 메시지
- CSV 생성 실패: "파일 생성에 실패했습니다. 잠시 후 다시 시도하세요" 에러
- 프로젝트에 비용 데이터 없음: 빈 CSV 생성 (헤더만 포함)

---

### Spec 4: 비용 조회 이력 조회

#### Given (전제 조건)
- 고객이 인증된 상태
- 비용 조회 이력 페이지 진입

#### When (행동)
- 비용 조회 이력 목록 확인
- 조회 이력 항목 클릭하여 재조회

#### Then (기대 결과)
- 최근 조회 이력 목록 표시
- 조회 조건, 조회 시간, 결과 요약 표시
- 조회 이력 재실행 가능

#### 스펙 상세

**입력값 검증**:
```
- customerId: 인증된 고객ID
- page (선택): 1 이상, 기본값 1
- pageSize (선택): 1 ~ 100, 기본값 20
```

**출력값**:
```json
{
  "code": "SUCCESS",
  "data": {
    "customerId": "cust_001",
    "totalCount": 45,
    "pageNumber": 1,
    "pageSize": 20,
    "queryHistories": [
      {
        "queryHistoryId": "qh_001",
        "queryCondition": {
          "startDate": "2026-02-01",
          "endDate": "2026-02-28",
          "aggregationType": "BY_PROJECT",
          "accountIds": ["123456789012"]
        },
        "result": {
          "totalAwsCost": 5000.00,
          "totalMspCost": 750.00,
          "totalCost": 5750.00,
          "recordCount": 42
        },
        "queriedAt": "2026-02-20T15:30:00Z",
        "queriedBy": "고객"
      },
      {
        "queryHistoryId": "qh_002",
        "queryCondition": {
          "startDate": "2026-01-01",
          "endDate": "2026-01-31",
          "aggregationType": "TOTAL"
        },
        "result": {
          "totalAwsCost": 4500.00,
          "totalMspCost": 675.00,
          "totalCost": 5175.00,
          "recordCount": 38
        },
        "queriedAt": "2026-02-15T10:45:00Z",
        "queriedBy": "고객"
      }
    ]
  }
}
```

**비즈니스 규칙**:
- 조회 이력은 최대 1년 보관
- 조회 이력별로 재조회 가능
- 조회 이력에서 CSV 다시 다운로드 가능

---

### Spec 5: 비용 비교 분석 (월별/프로젝트별 비교)

#### Given (전제 조건)
- 고객이 인증된 상태
- 비용 조회 결과 화면 진입

#### When (행동)
- 비용 비교 분석 버튼 클릭
- 비교 기간 설정 (예: 지난 3개월, 지난 6개월)
- 비교 방식 선택 (월별 비교, 프로젝트별 비교)

#### Then (기대 결과)
- 월별 또는 프로젝트별 비용 추이 표시
- 전월 대비 증감률 계산
- 그래프 형태로 시각화

#### 스펙 상세

**입력값 검증**:
```
- customerId: 인증된 고객ID
- startDate (필수): YYYY-MM-DD
- endDate (필수): YYYY-MM-DD
- comparisonType (필수): BY_MONTH, BY_PROJECT
- accountIds (선택): AWS 계정 필터
```

**출력값**:
```json
{
  "code": "SUCCESS",
  "data": {
    "customerId": "cust_001",
    "comparisonType": "BY_MONTH",
    "queryPeriod": {
      "startDate": "2025-11-01",
      "endDate": "2026-02-28"
    },
    "monthlyComparison": [
      {
        "period": "2025-11",
        "awsCost": 4200.00,
        "mspCost": 630.00,
        "totalCost": 4830.00,
        "previousPeriodCost": null,
        "changePercentage": null
      },
      {
        "period": "2025-12",
        "awsCost": 5100.00,
        "mspCost": 765.00,
        "totalCost": 5865.00,
        "previousPeriodCost": 4830.00,
        "changePercentage": 21.4
      },
      {
        "period": "2026-01",
        "awsCost": 4500.00,
        "mspCost": 675.00,
        "totalCost": 5175.00,
        "previousPeriodCost": 5865.00,
        "changePercentage": -11.8
      },
      {
        "period": "2026-02",
        "awsCost": 5800.00,
        "mspCost": 870.00,
        "totalCost": 6670.00,
        "previousPeriodCost": 5175.00,
        "changePercentage": 28.9
      }
    ],
    "summary": {
      "averageMonthlyAwsCost": 4900.00,
      "averageMonthlyCost": 5635.00,
      "maxCost": 6670.00,
      "maxCostPeriod": "2026-02",
      "minCost": 4830.00,
      "minCostPeriod": "2025-11"
    }
  }
}
```

**비즈니스 규칙**:
- 월별 비교는 최대 12개월까지 표시
- 프로젝트별 비교는 최대 6개월까지 표시
- 비교 기간이 비용 데이터를 포함하지 않으면 빈 배열 반환

---

## 데이터 모델

### BillingQuery (비용 조회 이력)
```
- queryId (PK, UUID)
- customerId (FK -> Customer)
- businessGroupId (FK -> BusinessGroup, nullable)
- contractId (FK -> Contract)
- startDate (Date)
- endDate (Date)
- aggregationType (TOTAL, BY_PROJECT, BY_SERVICE, BY_SKU, BY_TAG)
- filters (JSON - 적용된 필터 조건 저장)
- resultCount (Integer - 결과 건수)
- totalAwsCost (Decimal)
- totalMspCost (Decimal)
- totalCost (Decimal)
- executionTime (Long - 밀리초)
- status (SUCCESS, FAILURE, TIMEOUT)
- errorMessage (String, nullable)
- createdAt (Timestamp)
```

### BillingData (비용 데이터 캐시)
```
- billingDataId (PK, UUID)
- queryId (FK -> BillingQuery)
- customerId (FK -> Customer)
- awsAccountId (FK -> AWSAccount)
- billingDate (Date)
- service (String)
- sku (String)
- description (String, nullable)
- usageUnit (String)
- quantity (Decimal)
- unitPrice (Decimal)
- usageCost (Decimal)
- billableRate (Decimal)
- allocatedCost (Decimal)
- currencyCode (String)
- createdAt (Timestamp)
```

### MSPCost (MSP 비용 계산)
```
- mspCostId (PK, UUID)
- queryId (FK -> BillingQuery)
- customerId (FK -> Customer)
- businessGroupId (FK -> BusinessGroup)
- managedServiceLevelId (FK -> ManagedServiceLevel) [감사/추적용]
- levelCode (String - 계산 당시의 등급 코드)
- levelName (String - 계산 당시의 등급명)
- msrPercentageAtCalculation (Decimal - 0~100%, 계산 당시의 비율)
- awsCostBeforeMSP (Decimal)
- mspCost (Decimal)
- currencyCode (String)
- calculatedAt (Timestamp)
```

**설계 목적**:
- managedServiceLevelId: 현재 요금율과 비교 분석 가능
- levelCode, levelName, msrPercentageAtCalculation: 과거 청구 기록 불변성 보장
- 향후 등급 정보 변경 후에도 청구 당시 정확한 정보 추적 가능

### BillingExport (CSV 내보내기 이력)
```
- exportId (PK, UUID)
- queryId (FK -> BillingQuery)
- customerId (FK -> Customer)
- fileName (String)
- fileSize (Long - bytes)
- recordCount (Integer)
- downloadUrl (String)
- expiresAt (Timestamp)
- downloadedAt (Timestamp, nullable)
- createdAt (Timestamp)
```

---

## API 스펙 요약

| 메서드 | 엔드포인트 | 설명 | Spec |
|--------|-----------|------|------|
| GET | `/api/customer/billing/costs` | 비용 조회 (필터링/집계) | Spec 1 |
| GET | `/api/customer/billing/costs/{awsAccountId}` | 비용 상세 조회 | Spec 2 |
| POST | `/api/customer/billing/export/csv` | CSV 다운로드 | Spec 3 |
| GET | `/api/customer/billing/export/{exportId}/download` | CSV 파일 다운로드 | Spec 3 |
| GET | `/api/customer/billing/histories` | 비용 조회 이력 | Spec 4 |
| GET | `/api/customer/billing/histories/{queryId}/details` | 이력 상세 조회 | Spec 4 |
| GET | `/api/customer/billing/comparison` | 비용 비교 분석 | Spec 5 |

---

## 보안 고려사항

- 모든 API는 고객 인증 필수 (고객은 자신의 데이터만 접근 가능)
- 고객은 자신이 속한 계약의 AWS 계정만 조회 가능
- Cost Explorer API 호출은 AWS IAM 역할 기반 접근 제어 (RBAC)
- API 호출 로그 기록 (감사 로그)
- CSV 다운로드 링크는 시간 제한 있음 (14일)
- Rate Limiting 적용 (고객당 분당 요청 수 제한)
- 비용 데이터 캐싱 시 암호화 저장
- CORS 정책 설정 (고객 포털 도메인만 허용)

---

## AWS Cost Explorer / Athena 통합

### AWS 비용 데이터 소스
- AWS Cost and Usage Report (CUR) + Amazon Athena 활용
- 테이블: `cur_database.aws_cost_report` (Athena에서 CUR 쿼리)

### 주요 쿼리 로직 (Amazon Athena + CUR)
```sql
SELECT
  line_item_usage_account_id,
  line_item_product_code as service,
  line_item_usage_type as sku,
  line_item_usage_start_date,
  line_item_usage_end_date,
  product_region,
  line_item_resource_id as resource_name,
  resource_tags,
  line_item_unblended_cost as cost,
  line_item_currency_code as currency
FROM cur_database.aws_cost_report
WHERE
  DATE(line_item_usage_start_date) BETWEEN :start_date AND :end_date
  AND line_item_usage_account_id IN (:account_ids)
ORDER BY line_item_usage_start_date DESC
```

### 성능 고려사항
- Cost Explorer API 결과 캐싱 (TTL: 1시간)
- 대용량 조회 시 비동기 처리 (배경 작업)
- 페이지네이션 필수 (최대 1000개 행)

---

## 변경 이력

| 버전 | 작성일 | 작성자 | 변경사항 |
|------|--------|--------|---------|
| 1.0 | 2026-02-20 | AI Assistant | 초안 작성 |
| 1.1 | 2026-02-20 | AI Assistant | MSPCost 테이블 구조 개선 - 계산 당시 등급 정보 저장으로 청구 기록 불변성 보장 |
| 2.0 | 2026-03-06 | AI Assistant | GCP 기반에서 AWS 기반으로 전환 (BigQuery → AWS Cost Explorer/Athena, GCP 프로젝트 → AWS 계정) |
