# 계약 관리 기능 - 스펙 주도 개발(SDD) 문서

## 개요
- **기능명**: 계약 관리 기능
- **목적**: 시스템 관리자가 public cloud MSP 회사의 고객과의 계약을 효과적으로 관리
- **액터**: 시스템 관리자
- **주요 요구사항**:
  - 계약서 정보 조회/생성/삭제
  - 계약서에 대상 고객사 등록/삭제 (계약-고객사 N:N 관계)
  - 계약 내 사업 그룹 구성 및 AWS 계정 등록/삭제
  - AWS 계정별 고객사 비용 청구 비율 설정
  - 사업 그룹별 Managed Service 등급 지정
  - Managed Service 등급 등록/수정/삭제
  - Managed Service 등급별 서비스 항목 및 MSP 비용 부과 수준(%) 설정
  - **계약 버전 관리**: 계약의 주요 정보(고객사, 사업 그룹, 비용 청구 비율, MSP 등급) 변경 시 새로운 버전 생성
  - **계약 변경 이력 조회**: 계약의 모든 버전과 변경사항 조회
  - **시점별 계약 정보 참조**: 비용 조회 시 당시 적용된 계약 버전 정보 자동 참조

---

## 스펙 상세

### Spec 1: 계약 생성

#### Given (전제 조건)
- 시스템 관리자가 인증된 상태
- 계약 관리 시스템에 접근 권한 보유
- 최소 1개 이상의 고객사가 등록되어 있음

#### When (행동)
- 시스템 관리자가 계약 정보 입력 폼에서 다음 정보를 입력하고 등록 버튼 클릭
  - 계약명 (필수)
  - 계약번호 (필수, 유일값)
  - 계약 시작일 (필수)
  - 계약 종료일 (필수)
  - 계약 설명 (선택)
  - 대상 고객사 선택 (최소 1개, 다중 선택)

#### Then (기대 결과)
- 계약 정보가 데이터베이스에 저장됨
- 계약ID가 자동 생성됨
- 선택된 고객사와의 N:N 관계 생성 (Contract_Customer 테이블)
- 성공 메시지 표시
- 생성된 계약 상세 페이지로 이동
- 생성 타임스탬프 자동 기록

#### 스펙 상세

**입력값 검증**:
```
- 계약명: 1자 이상 255자 이하
- 계약번호: 유니크, 정규식 검증 (예: CNT-2026-001)
- 계약 시작일: 유효한 날짜, 현재 이후
- 계약 종료일: 유효한 날짜, 시작일 이후
- 계약 설명: 최대 1000자
- 고객사: 최소 1개 이상 필수 선택
```

**출력값**:
```json
{
  "code": "SUCCESS",
  "data": {
    "contractId": "contract_001",
    "contractName": "ABC주식회사 2026년 MSP 계약",
    "contractNumber": "CNT-2026-001",
    "startDate": "2026-03-01",
    "endDate": "2027-02-28",
    "description": "연간 MSP 운영 계약",
    "status": "ACTIVE",
    "customers": [
      {
        "customerId": "cust_001",
        "customerName": "ABC주식회사",
        "assignedAt": "2026-02-12T10:30:00Z"
      }
    ],
    "businessGroupCount": 0,
    "createdAt": "2026-02-12T10:30:00Z",
    "createdBy": "admin_user_id"
  }
}
```

**비즈니스 규칙**:
- 같은 계약번호로는 중복 등록 불가
- 계약 종료일은 시작일보다 이후여야 함
- 신규 등록 계약은 기본 상태 'ACTIVE'로 설정
- 계약 생성 시 최소 1개의 고객사는 반드시 포함

**엣지 케이스**:
- 계약 종료일이 시작일보다 이전: 유효성 검사 실패
- 중복된 계약번호: "이미 존재하는 계약번호입니다" 메시지 표시
- 필수 항목 누락: 누락된 항목 명시 및 입력 요청
- 고객사 미선택: "최소 1개 이상의 고객사를 선택하세요" 메시지
- 동시성: 같은 계약번호로 동시 요청 시 첫 번째만 성공, 나머지 중복 오류

---

### Spec 2: 계약 목록 및 상세 조회

#### Given (전제 조건)
- 시스템 관리자가 인증된 상태
- 계약 관리 화면에 접근 가능

#### When (행동)
- 계약 목록 페이지 진입 또는 특정 계약 상세 페이지 요청
- 선택적 검색/필터링 조건 적용

#### Then (기대 결과)
- 계약 목록 또는 계약 상세 정보 표시
- 페이지네이션 지원 (목록의 경우)
- 검색/필터링 기능 지원

#### 스펙 상세

**목록 조회 입력값**:
```
- page: 1 (기본값)
- pageSize: 10 (기본값, 선택 가능: 10, 20, 50)
- searchKeyword (선택): 계약명, 계약번호로 검색
- statusFilter (선택): ACTIVE, INACTIVE, EXPIRED
- DateRange (선택): 계약 시작일 범위 필터
```

**목록 조회 출력값**:
```json
{
  "code": "SUCCESS",
  "data": {
    "totalCount": 15,
    "pageNumber": 1,
    "pageSize": 10,
    "contracts": [
      {
        "contractId": "contract_001",
        "contractName": "ABC주식회사 2026년 MSP 계약",
        "contractNumber": "CNT-2026-001",
        "startDate": "2026-03-01",
        "endDate": "2027-02-28",
        "status": "ACTIVE",
        "customerCount": 2,
        "businessGroupCount": 3,
        "createdAt": "2026-02-12T10:30:00Z",
        "createdBy": "admin_user_id"
      }
    ]
  }
}
```

**상세 조회 입력값**:
```
- contractId (필수)
```

**상세 조회 출력값**:
```json
{
  "code": "SUCCESS",
  "data": {
    "contractId": "contract_001",
    "contractName": "ABC주식회사 2026년 MSP 계약",
    "contractNumber": "CNT-2026-001",
    "startDate": "2026-03-01",
    "endDate": "2027-02-28",
    "description": "연간 MSP 운영 계약",
    "status": "ACTIVE",
    "customers": [
      {
        "customerId": "cust_001",
        "customerName": "ABC주식회사",
        "assignedAt": "2026-02-12T10:30:00Z"
      },
      {
        "customerId": "cust_002",
        "customerName": "XYZ회사",
        "assignedAt": "2026-02-12T10:32:00Z"
      }
    ],
    "businessGroups": [
      {
        "businessGroupId": "bg_001",
        "businessGroupName": "프로덕션 환경",
        "projectCount": 2,
        "createdAt": "2026-02-12T11:00:00Z"
      }
    ],
    "createdAt": "2026-02-12T10:30:00Z",
    "createdBy": "admin_user_id",
    "updatedAt": "2026-02-12T10:30:00Z",
    "updatedBy": "admin_user_id"
  }
}
```

**비즈니스 규칙**:
- 페이지 번호는 1부터 시작
- 총 개수 범위 초과 시 빈 배열 반환
- 검색어는 대소문자 구분 없음 (case-insensitive)
- 상태는 시작일/종료일 기반 자동 계산 (ACTIVE: 진행 중, EXPIRED: 종료)

---

### Spec 3: 계약-고객사 N:N 관계 관리 (새로운 계약 버전 생성)

#### Given (전제 조건)
- 시스템 관리자가 인증된 상태
- 기존 계약 정보 확인 중
- 고객사 변경이 필요한 상태

#### When (행동)
- 기존 계약의 고객사를 변경하려고 함 (고객사 추가 또는 제거)
- 변경할 고객사 선택 후 '새 버전으로 저장' 버튼 클릭

#### Then (기대 결과)
- 기존 계약은 유지되고 새로운 버전의 계약 레코드 생성
- 새 버전에 변경된 고객사 정보 적용
- 새 버전에 기존 사업 그룹, 청구 비율, MSP 등급 정보 상속
- 성공 메시지 표시
- 변경 이력 자동 기록 (변경 유형: CUSTOMER_CHANGE)
- 새 버전이 현재 활성 버전이 됨

#### 스펙 상세

**입력값 검증**:
```
- parentContractId: 기존 계약의 contractId (부모 버전)
- customerIds: 변경될 고객사 ID 배열, 최소 1개 이상 필수
- changeReason: 변경 사유 (선택)
```

**출력값**:
```json
{
  "code": "SUCCESS",
  "data": {
    "contractId": "contract_002",
    "contractName": "ABC주식회사 2026년 MSP 계약",
    "contractNumber": "CNT-2026-001",
    "version": 2,
    "parentContractId": "contract_001",
    "startDate": "2026-03-01",
    "endDate": "2027-02-28",
    "description": "연간 MSP 운영 계약",
    "status": "ACTIVE",
    "isLatestVersion": true,
    "customers": [
      {
        "customerId": "cust_001",
        "customerName": "ABC주식회사",
        "assignedAt": "2026-02-12T10:30:00Z"
      },
      {
        "customerId": "cust_004",
        "customerName": "XYZ회사 (신규)",
        "assignedAt": "2026-02-15T15:00:00Z"
      }
    ],
    "changeType": "CUSTOMER_CHANGE",
    "changeReason": "신규 고객사 추가",
    "createdAt": "2026-02-15T15:00:00Z",
    "createdBy": "admin_user_id"
  }
}
```

**비즈니스 규칙**:
- 계약은 최소 1개 이상의 고객사 보유 필수
- 고객사 변경 시 새로운 버전이 자동 생성됨
- 새 버전은 자동으로 현재 활성 버전이 됨
- 이전 버전들은 아카이빙되어 변경 이력으로 유지됨
- 중복된 고객사 할당 불가 (같은 버전 내에서)
- 사업 그룹, 청구 비율, MSP 등급 정보는 새 버전에 상속됨

**엣지 케이스**:
- 모든 고객사 선택 해제 시도: "최소 1개 이상의 고객사를 선택해야 합니다" 에러
- 계약ID 존재하지 않을 경우: 404 에러 반환
- 부존재 고객사ID 포함 시: 해당 항목 무시 또는 유효성 검사 오류
- 기존 버전과 동일한 고객사로 변경 시도: "변경사항이 없습니다" 경고 (버전 생성 안 함)

---

### Spec 4: 사업 그룹 관리 (새로운 계약 버전 생성)

#### Given (전제 조건)
- 시스템 관리자가 인증된 상태
- 기존 계약이 선택되어 있음
- 계약 상세 페이지의 사업 그룹 관리 탭에 접근

#### When (행동)
**신규 사업 그룹 추가 시**:
- 사업 그룹 추가 버튼 클릭 후 다음 정보 입력:
  - 사업 그룹명 (필수)
  - 사업 그룹 설명 (선택)
- '새 버전으로 저장' 버튼 클릭

**기존 사업 그룹 수정/삭제 시**:
- 현재 활성 버전의 모든 사업 그룹을 기반으로 변경
- 변경 후 '새 버전으로 저장' 버튼 클릭

#### Then (기대 결과)
- 새로운 버전의 계약 레코드 생성
- 수정된 사업 그룹 정보가 새 버전에 반영
- 새 버전이 현재 활성 버전이 됨
- 성공 메시지 표시
- 변경 이력 자동 기록 (변경 유형: BUSINESS_GROUP_CHANGE)

#### 스펙 상세

**입력값 검증**:
```
- parentContractId: 현재 활성 계약 버전의 contractId
- businessGroups: 변경될 사업 그룹 배열 (신규, 수정, 삭제 포함)
  - businessGroupId: 기존 사업 그룹 ID (수정/삭제 시), null (신규 시)
  - businessGroupName: 1자 이상 255자 이하, 계약 내 중복 불가
  - businessGroupDescription: 최대 1000자
  - status: "ACTIVE" 또는 "INACTIVE" (삭제는 INACTIVE로 마킹)
```

**출력값**:
```json
{
  "code": "SUCCESS",
  "data": {
    "contractId": "contract_003",
    "contractNumber": "CNT-2026-001",
    "version": 3,
    "parentContractId": "contract_002",
    "isLatestVersion": true,
    "changeType": "BUSINESS_GROUP_CHANGE",
    "changeReason": "사업 그룹 구조 개편",
    "businessGroups": [
      {
        "businessGroupId": "bg_001",
        "contractId": "contract_003",
        "businessGroupName": "프로덕션 환경",
        "businessGroupDescription": "고객사 프로덕션 AWS 계정",
        "status": "ACTIVE",
        "awsAccountCount": 2,
        "managedServiceLevel": null,
        "createdInVersion": 1,
        "lastModifiedInVersion": 3,
        "createdAt": "2026-02-12T11:30:00Z"
      },
      {
        "businessGroupId": "bg_004",
        "contractId": "contract_003",
        "businessGroupName": "개발 환경",
        "businessGroupDescription": "개발 및 테스트 환경",
        "status": "ACTIVE",
        "awsAccountCount": 0,
        "managedServiceLevel": null,
        "createdInVersion": 3,
        "lastModifiedInVersion": 3,
        "createdAt": "2026-02-15T16:00:00Z"
      }
    ],
    "createdAt": "2026-02-15T16:00:00Z",
    "createdBy": "admin_user_id"
  }
}
```

**비즈니스 규칙**:
- 사업 그룹 변경 시(추가, 수정, 삭제) 항상 새로운 계약 버전이 생성됨
- 계약 내에서 같은 이름의 사업 그룹 중복 불가
- 신규 생성 사업 그룹은 기본 상태 'ACTIVE'로 설정
- 사업 그룹 삭제는 물리적 삭제가 아닌 INACTIVE 상태 변경
- 사업 그룹에 연결된 AWS 계정 정보는 새 버전에 상속됨
- 첫 생성 시 계약 버전 1이 생성됨

**엣지 케이스**:
- 계약ID 존재하지 않음: 404 에러 반환
- 중복 이름: "계약 내 이미 존재하는 사업 그룹명입니다" 메시지
- 필수 항목 누락: 누락된 항목 명시 및 입력 요청
- 기존 버전과 동일한 사업 그룹 구조: "변경사항이 없습니다" 경고 (버전 생성 안 함)

---

### Spec 5: 사업 그룹 내 AWS 계정 관리 (새로운 계약 버전 생성)

#### Given (전제 조건)
- 시스템 관리자가 인증된 상태
- 기존 사업 그룹이 선택되어 있음
- AWS 계정 관리 화면에 접근

#### When (행동)
**신규 AWS 계정 추가 시**:
- AWS 계정 추가 버튼 클릭 후 다음 정보 입력:
  - AWS 계정 ID (필수, 12자리 숫자)
  - AWS 계정명 (필수)
  - 계정 설명 (선택)
- '새 버전으로 저장' 버튼 클릭

**기존 AWS 계정 수정/삭제 시**:
- 현재 활성 버전의 모든 계정을 기반으로 변경
- 변경 후 '새 버전으로 저장' 버튼 클릭

#### Then (기대 결과)
- 새로운 버전의 계약 레코드 생성
- 변경된 AWS 계정 정보가 새 버전에 반영
- 새 버전이 현재 활성 버전이 됨
- 성공 메시지 표시
- 변경 이력 자동 기록 (변경 유형: AWS_ACCOUNT_CHANGE)

#### 스펙 상세

**입력값 검증**:
```
- parentContractId: 현재 활성 계약 버전의 contractId
- businessGroupId: 대상 사업 그룹 ID
- awsAccounts: 변경될 AWS 계정 배열 (신규, 수정, 삭제 포함)
  - awsAccountId: 유니크, 정규식 검증, AWS Account ID 형식 준수 (12자리 숫자) (기존 시) / null (신규 시)
  - awsAccountName: 1자 이상 255자 이하
  - accountDescription: 최대 1000자
  - status: "ACTIVE" 또는 "INACTIVE"
```

**출력값**:
```json
{
  "code": "SUCCESS",
  "data": {
    "contractId": "contract_004",
    "contractNumber": "CNT-2026-001",
    "version": 4,
    "parentContractId": "contract_003",
    "isLatestVersion": true,
    "changeType": "AWS_ACCOUNT_CHANGE",
    "businessGroupId": "bg_001",
    "businessGroupName": "프로덕션 환경",
    "awsAccounts": [
      {
        "awsAccountId": "123456789012",
        "businessGroupId": "bg_001",
        "awsAccountName": "prod-main-service",
        "accountDescription": "주요 서비스 프로젝트",
        "status": "ACTIVE",
        "createdInVersion": 1,
        "lastModifiedInVersion": 4,
        "createdAt": "2026-02-12T12:00:00Z"
      },
      {
        "awsAccountId": "123456789014",
        "businessGroupId": "bg_001",
        "awsAccountName": "prod-analytics",
        "accountDescription": "분석 서비스 프로젝트",
        "status": "ACTIVE",
        "createdInVersion": 4,
        "lastModifiedInVersion": 4,
        "createdAt": "2026-02-15T17:00:00Z"
      }
    ],
    "createdAt": "2026-02-15T17:00:00Z",
    "createdBy": "admin_user_id"
  }
}
```

**비즈니스 규칙**:
- AWS 계정 변경 시(추가, 수정, 삭제) 항상 새로운 계약 버전이 생성됨
- AWS 계정ID는 시스템 전체에서 유니크
- 같은 사업 그룹 내 중복 AWS 계정 불가
- 신규 등록 계정은 기본 상태 'ACTIVE'로 설정
- 계정 삭제는 물리적 삭제가 아닌 INACTIVE 상태 변경
- 계정의 고객사 청구 비율 정보는 새 버전에 상속됨

**엣지 케이스**:
- 사업 그룹ID 존재하지 않음: 404 에러 반환
- 중복 AWS 계정ID: "이미 등록된 AWS 계정입니다" 메시지
- AWS 계정ID 형식 오류: 유효성 검사 실패
- 기존 버전과 동일한 프로젝트 구조: "변경사항이 없습니다" 경고 (버전 생성 안 함)

---

### Spec 6: AWS 계정 고객사 비용 청구 비율 설정 (새로운 계약 버전 생성)

#### Given (전제 조건)
- 시스템 관리자가 인증된 상태
- 계약에 여러 고객사가 등록되어 있음
- AWS 계정이 선택되어 있음
- 현재 적용 중인 청구 비율 정보 조회 가능

#### When (행동)
- AWS 계정의 비용 청구 비율 설정 페이지 진입
- 각 고객사별 청구 비율(%) 입력
- 모든 고객사 비율의 합계 확인 후 '새 버전으로 저장' 버튼 클릭

#### Then (기대 결과)
- 새로운 버전의 계약 레코드 생성
- 변경된 고객사별 비용 청구 비율이 새 버전에 반영
- 새 버전이 현재 활성 버전이 됨
- 비율 합계가 100%인지 검증됨
- 성공 메시지 표시
- 변경 이력 자동 기록 (변경 유형: BILLABLE_RATE_CHANGE)

#### 스펙 상세

**입력값 검증**:
```
- parentContractId: 현재 활성 계약 버전의 contractId
- awsAccountId: 존재하는 AWS 계정ID
- billableRates: 고객사별 청구 비율 배열
  - customerId: 존재하는 고객사ID (해당 계약에 속함)
  - rate: 0 ~ 100 사이의 숫자 (소수점 2자리까지)
- 모든 rate의 합계: 반드시 100% (오차 범위 ±0.01%)
```

**출력값**:
```json
{
  "code": "SUCCESS",
  "data": {
    "contractId": "contract_005",
    "contractNumber": "CNT-2026-001",
    "version": 5,
    "parentContractId": "contract_004",
    "isLatestVersion": true,
    "changeType": "BILLABLE_RATE_CHANGE",
    "awsAccountId": "123456789012",
    "businessGroupId": "bg_001",
    "awsAccountName": "prod-main-service",
    "totalBillableRate": 100,
    "billableRates": [
      {
        "customerId": "cust_001",
        "customerName": "ABC주식회사",
        "rate": 60.00,
        "createdInVersion": 3,
        "lastModifiedInVersion": 5
      },
      {
        "customerId": "cust_003",
        "customerName": "NEW회사",
        "rate": 40.00,
        "createdInVersion": 3,
        "lastModifiedInVersion": 5
      }
    ],
    "changeReason": "고객사별 비율 조정",
    "createdAt": "2026-02-15T18:00:00Z",
    "createdBy": "admin_user_id"
  }
}
```

**비즈니스 규칙**:
- 청구 비율 변경 시(수정) 항상 새로운 계약 버전이 생성됨
- 청구 비율 합계는 반드시 100% (오차 범위 ±0.01%)
- 청구 비율에 포함된 고객사는 해당 계약의 현재 활성 버전에 속한 고객사만 가능
- 청구 비율이 0%인 고객사도 설정 가능 (청구 제외)
- 청구 비율은 소수점 2자리까지 입력 가능
- **중요**: 비용 조회 시, 해당 비용 발생 시점의 계약 버전에 적용된 청구 비율을 참조해야 함

**엣지 케이스**:
- 청구 비율 합계가 100% 아님: "청구 비율의 합계는 100%이어야 합니다" 에러
- AWS 계정ID 존재하지 않음: 404 에러 반환
- 청구 비율에 계약 고객사 외 포함: "계약에 포함되지 않은 고객사입니다" 에러
- 잘못된 비율 형식: 유효성 검사 실패
- 기존 버전과 동일한 청구 비율: "변경사항이 없습니다" 경고 (버전 생성 안 함)

---

### Spec 7: Managed Service 등급 등록/수정/삭제 (마스터 데이터)

#### Given (전제 조건)
- 시스템 관리자가 인증된 상태
- Managed Service 등급 관리 화면에 접근

#### When (행동)
**생성 시**:
- Managed Service 등급 추가 버튼 클릭 후 다음 정보 입력:
  - 등급명 (필수)
  - 등급 코드 (필수, 유니크)
  - 등급 설명 (선택)
  - MSP 비용 부과 수준(%) (필수)

**수정 시**:
- 기존 등급 정보의 등급 코드를 제외한 정보 수정 가능
- **주의**: 사업 그룹에 이미 지정된 MSP 등급을 수정하면 모든 관련 계약에 영향을 미침
- 수정 후 '저장' 버튼 클릭

**삭제 시**:
- 등급 삭제 버튼 클릭 후 확인

#### Then (기대 결과)
- Managed Service 등급 정보가 저장/수정/삭제됨
- 성공 메시지 표시
- 등급 목록으로 이동
- 변경 이력 기록

#### 스펙 상세

**생성 입력값 검증**:
```
- levelName: 1자 이상 100자 이하
- levelCode: 유니크, 정규식 검증 (예: MSL-001)
- levelDescription: 최대 500자
- msrPercentage: 0 ~ 100 사이의 숫자 (소수점 2자리까지)
```

**생성 출력값**:
```json
{
  "code": "SUCCESS",
  "data": {
    "managedServiceLevelId": "msl_001",
    "levelName": "골드 등급",
    "levelCode": "MSL-GOLD",
    "levelDescription": "프리미엄 MSP 서비스",
    "msrPercentage": 15.00,
    "status": "ACTIVE",
    "services": [],
    "createdAt": "2026-02-12T13:00:00Z",
    "createdBy": "admin_user_id"
  }
}
```

**수정 입력값**:
```
- managedServiceLevelId: 존재하는 등급ID
- levelName (선택)
- levelDescription (선택)
- msrPercentage (선택)
- Note: levelCode는 수정 불가 (마스터 데이터 식별자)
```

**수정 출력값**:
```json
{
  "code": "SUCCESS",
  "data": {
    "managedServiceLevelId": "msl_001",
    "levelName": "골드 등급 (프리미엄)",
    "levelCode": "MSL-GOLD",
    "levelDescription": "프리미엄 MSP 서비스 - 24/7 지원",
    "msrPercentage": 18.00,
    "status": "ACTIVE",
    "affectedContractVersions": 5,
    "warning": "이 등급을 사용 중인 5개의 계약 버전에 변경사항이 즉시 적용됩니다",
    "updatedAt": "2026-02-12T13:10:00Z",
    "updatedBy": "admin_user_id"
  }
}
```

**삭제 입력값**:
```
- managedServiceLevelId: 존재하는 등급ID
```

**삭제 출력값**:
```json
{
  "code": "SUCCESS",
  "data": {
    "managedServiceLevelId": "msl_001",
    "message": "Managed Service 등급이 삭제되었습니다",
    "deletedAt": "2026-02-12T13:15:00Z"
  }
}
```

**비즈니스 규칙**:
- MSP 등급은 전체 시스템의 마스터 데이터 (계약 외부에서 관리)
- 등급 코드는 시스템 전체에서 유니크
- MSP 비용 부과 수준은 0~100% 사이
- 신규 등급은 기본 상태 'ACTIVE'로 설정
- 등급 수정 시 해당 등급을 사용 중인 모든 계약에 즉시 영향을 미침
- 등급 코드는 변경 불가 (마스터 데이터 식별자)
- 삭제 전 사업 그룹에서 사용 중인지 확인 필요

**엣지 케이스**:
- 등급 코드 중복: "이미 존재하는 등급 코드입니다" 메시지
- 필수 항목 누락: 누락된 항목 명시 및 입력 요청
- 등급 삭제 시 사용 중: "사업 그룹에서 사용 중인 등급은 삭제할 수 없습니다" 경고
- MSP 비율 범위 초과: "MSP 비율은 0~100% 사이여야 합니다" 에러

---

### Spec 8: Managed Service 등급별 서비스 항목 설정

#### Given (전제 조건)
- 시스템 관리자가 인증된 상태
- Managed Service 등급이 선택되어 있음
- 서비스 항목 관리 화면에 접근

#### When (행동)
- 서비스 항목 추가 버튼 클릭 후 다음 정보 입력:
  - 서비스 항목명 (필수)
  - 서비스 항목 설명 (선택)
  - 포함 여부 (필수, 예/아니오)
- '저장' 버튼 클릭

#### Then (기대 결과)
- 서비스 항목이 해당 등급에 저장됨
- 등급-서비스 항목 간 관계 생성
- 성공 메시지 표시
- 서비스 항목 목록에 추가됨

#### 스펙 상세

**입력값 검증**:
```
- managedServiceLevelId: 존재하는 등급ID
- serviceName: 1자 이상 255자 이하
- serviceDescription: 최대 500자
- isIncluded: boolean (해당 등급에 포함 여부)
```

**출력값**:
```json
{
  "code": "SUCCESS",
  "data": {
    "managedServiceLevelId": "msl_001",
    "levelName": "골드 등급",
    "levelCode": "MSL-GOLD",
    "msrPercentage": 15.00,
    "services": [
      {
        "serviceItemId": "si_001",
        "serviceName": "24/7 기술 지원",
        "serviceDescription": "연중무휴 기술 지원 제공",
        "isIncluded": true,
        "addedAt": "2026-02-12T13:30:00Z"
      },
      {
        "serviceItemId": "si_002",
        "serviceName": "매월 성능 리뷰",
        "serviceDescription": "월 1회 성능 최적화 리뷰",
        "isIncluded": true,
        "addedAt": "2026-02-12T13:35:00Z"
      },
      {
        "serviceItemId": "si_003",
        "serviceName": "컨설팅 서비스",
        "serviceDescription": "고급 아키텍처 컨설팅",
        "isIncluded": false,
        "addedAt": "2026-02-12T13:40:00Z"
      }
    ],
    "updatedAt": "2026-02-12T13:40:00Z",
    "updatedBy": "admin_user_id"
  }
}
```

**비즈니스 규칙**:
- 같은 등급 내 같은 서비스 항목 중복 추가 불가
- 등급별로 포함된 서비스와 미포함 서비스 모두 표시 가능
- 포함된 서비스는 해당 등급에 자동으로 제공됨
- 미포함 서비스는 별도 계약으로 추가 가능

**엣지 케이스**:
- 등급ID 존재하지 않음: 404 에러 반환
- 중복 서비스 항목: "해당 등급에 이미 추가된 서비스입니다" 메시지
- 필수 항목 누락: 누락된 항목 명시 및 입력 요청

---

### Spec 9: 사업 그룹별 고객사 담당자 지정

#### Given (전제 조건)
- 시스템 관리자가 인증된 상태
- 사업 그룹이 선택되어 있음
- 해당 계약에 최소 2개 이상의 고객사가 등록되어 있음
- 담당자 관리 화면에 접근

#### When (행동)
- 사업 그룹 상세 페이지에서 담당자 지정 탭 클릭
- 고객사별로 담당자 선택 (체크박스 또는 드롭다운)
- 각 고객사마다 최소 1명 이상의 담당자 선택
- '저장' 버튼 클릭

#### Then (기대 결과)
- 사업 그룹-고객사-담당자 관계가 저장됨
- 새로운 담당자 할당: 관계 생성 및 타임스탐프 기록
- 기존 담당자 제거: 관계 삭제
- 성공 메시지 표시
- 변경 이력 기록

#### 스펙 상세

**입력값 검증**:
```
- businessGroupId: 존재하는 사업 그룹ID
- contacts: 고객사별 담당자 할당 배열 (필수)
  - customerId: 존재하는 고객사ID (해당 계약에 속함)
  - contactIds: 할당할 담당자ID 배열, 최소 1개 이상 필수
```

**출력값**:
```json
{
  "code": "SUCCESS",
  "data": {
    "businessGroupId": "bg_001",
    "businessGroupName": "프로덕션 환경",
    "contractId": "contract_001",
    "totalAssignments": 6,
    "customerContactAssignments": [
      {
        "customerId": "cust_001",
        "customerName": "ABC주식회사",
        "contacts": [
          {
            "contactId": "cont_001",
            "contactName": "김영희",
            "position": "팀장",
            "email": "kim@company.com",
            "assignedAt": "2026-02-12T14:00:00Z"
          },
          {
            "contactId": "cont_002",
            "contactName": "이철수",
            "position": "과장",
            "email": "lee@company.com",
            "assignedAt": "2026-02-12T14:05:00Z"
          }
        ]
      },
      {
        "customerId": "cust_003",
        "customerName": "NEW회사",
        "contacts": [
          {
            "contactId": "cont_005",
            "contactName": "박민정",
            "position": "사원",
            "email": "park@company.com",
            "assignedAt": "2026-02-12T14:10:00Z"
          }
        ]
      }
    ],
    "addedAssignments": [
      {
        "customerId": "cust_003",
        "customerName": "NEW회사",
        "contactId": "cont_005",
        "contactName": "박민정",
        "assignedAt": "2026-02-12T14:10:00Z"
      }
    ],
    "removedAssignments": [
      {
        "customerId": "cust_001",
        "customerName": "ABC주식회사",
        "contactId": "cont_003",
        "contactName": "정수진",
        "unassignedAt": "2026-02-12T14:00:00Z"
      }
    ],
    "updatedAt": "2026-02-12T14:10:00Z",
    "updatedBy": "admin_user_id"
  }
}
```

**비즈니스 규칙**:
- 사업 그룹 내 각 고객사마다 최소 1명 이상의 담당자 필수 배정
- 1명의 담당자는 같은 사업 그룹 내 여러 고객사에 배정 가능
- 중복된 고객사-담당자 할당 불가 (같은 조합 중복 방지)
- 할당된 담당자는 반드시 해당 계약의 고객사에 속한 담당자여야 함
- 각 고객사별로 1명 이상의 담당자를 유지해야 함

**엣지 케이스**:
- 일부 고객사에 담당자 미배정: "모든 고객사에 최소 1명 이상의 담당자를 배정해야 합니다" 에러
- 특정 고객사의 담당자를 모두 삭제 시도: "각 고객사마다 최소 1명 이상의 담당자가 필요합니다" 에러
- 사업 그룹ID 존재하지 않음: 404 에러 반환
- 계약에 속하지 않은 고객사 포함: "계약에 포함되지 않은 고객사입니다" 에러
- 계약 고객사에 속하지 않은 담당자 포함: "해당 고객사의 담당자가 아닙니다" 에러
- 동시성: 같은 사업 그룹의 동시 업데이트 요청 시 마지막 업데이트 우선 적용

---

### Spec 10: 사업 그룹별 Managed Service 등급 지정 (새로운 계약 버전 생성)

#### Given (전제 조건)
- 시스템 관리자가 인증된 상태
- 사업 그룹이 선택되어 있음
- MSP 등급이 생성되어 있음
- 사업 그룹 상세 페이지에 접근

#### When (행동)
- 사업 그룹의 MSP 등급을 지정하거나 기존 지정을 변경
- 목록에서 새로운 MSP 등급 선택 후 '새 버전으로 저장' 버튼 클릭

#### Then (기대 결과)
- 새로운 버전의 계약 레코드 생성
- 해당 사업 그룹에 변경된 MSP 등급 정보 적용
- 새 버전이 현재 활성 버전이 됨
- 성공 메시지 표시
- 변경 이력 자동 기록 (변경 유형: MANAGED_SERVICE_LEVEL_CHANGE)

#### 스펙 상세

**입력값 검증**:
```
- parentContractId: 현재 활성 계약 버전의 contractId
- businessGroupId: 대상 사업 그룹 ID
- managedServiceLevelId: 지정할 MSP 등급 ID (또는 null로 초기화)
- changeReason: 변경 사유 (선택)
```

**출력값**:
```json
{
  "code": "SUCCESS",
  "data": {
    "contractId": "contract_006",
    "contractNumber": "CNT-2026-001",
    "version": 6,
    "parentContractId": "contract_005",
    "isLatestVersion": true,
    "changeType": "MANAGED_SERVICE_LEVEL_CHANGE",
    "businessGroupId": "bg_001",
    "businessGroupName": "프로덕션 환경",
    "managedServiceLevel": {
      "managedServiceLevelId": "msl_002",
      "levelName": "플래티늄 등급",
      "levelCode": "MSL-PLATINUM",
      "levelDescription": "매우 고급 MSP 서비스",
      "msrPercentage": 20.00,
      "status": "ACTIVE",
      "services": [
        {
          "serviceItemId": "si_001",
          "serviceName": "24/7 기술 지원",
          "isIncluded": true
        },
        {
          "serviceItemId": "si_002",
          "serviceName": "매월 성능 리뷰",
          "isIncluded": true
        },
        {
          "serviceItemId": "si_003",
          "serviceName": "컨설팅 서비스",
          "isIncluded": true
        }
      ]
    },
    "changeReason": "서비스 등급 업그레이드",
    "createdAt": "2026-02-15T19:00:00Z",
    "createdBy": "admin_user_id"
  }
}
```

**비즈니스 규칙**:
- MSP 등급 변경 시 항상 새로운 계약 버전이 생성됨
- 한 사업 그룹은 최대 1개의 MSP 등급을 보유 가능 (또는 null)
- MSP 등급 변경은 해당 사업 그룹의 서비스 항목을 동시에 변경함

**엣지 케이스**:
- 계약ID 존재하지 않음: 404 에러 반환
- 사업 그룹ID 존재하지 않음: 404 에러 반환
- 등급ID 존재하지 않음: 404 에러 반환
- 기존 버전과 동일한 등급: "변경사항이 없습니다" 경고 (버전 생성 안 함)

---

### Spec 11: 계약 변경 이력 조회

#### Given (전제 조건)
- 시스템 관리자가 인증된 상태
- 계약이 선택되어 있음
- 계약 변경 이력 조회 화면에 접근

#### When (행동)
- 특정 계약의 모든 버전과 변경사항 조회
- 선택적으로 특정 버전의 상세 내용 조회
- 특정 버전의 변경사항만 필터링

#### Then (기대 결과)
- 계약의 모든 버전 목록 표시 (최신 순서)
- 각 버전의 변경 유형, 시간, 담당자 정보 표시
- 이전 버전과의 비교 기능 제공 (선택사항)
- 버전 간 상세 차이 조회 가능

#### 스펙 상세

**입력값**:
```
- contractNumber 또는 contractId: 조회할 계약
- page: 1 (기본값)
- pageSize: 10 (기본값)
- filterByChangeType (선택): CUSTOMER_CHANGE, BUSINESS_GROUP_CHANGE, AWS_ACCOUNT_CHANGE, BILLABLE_RATE_CHANGE, MANAGED_SERVICE_LEVEL_CHANGE
```

**목록 조회 출력값**:
```json
{
  "code": "SUCCESS",
  "data": {
    "contractNumber": "CNT-2026-001",
    "contractName": "ABC주식회사 2026년 MSP 계약",
    "totalVersions": 6,
    "pageNumber": 1,
    "pageSize": 10,
    "versions": [
      {
        "contractId": "contract_006",
        "version": 6,
        "parentContractId": "contract_005",
        "isLatestVersion": true,
        "status": "ACTIVE",
        "changeType": "MANAGED_SERVICE_LEVEL_CHANGE",
        "changeReason": "서비스 등급 업그레이드",
        "summary": "프로덕션 환경의 MSP 등급을 골드에서 플래티늄으로 변경",
        "createdAt": "2026-02-15T19:00:00Z",
        "createdBy": "admin_user_id",
        "createdByName": "김관리자"
      },
      {
        "contractId": "contract_005",
        "version": 5,
        "parentContractId": "contract_004",
        "isLatestVersion": false,
        "status": "ARCHIVED",
        "changeType": "BILLABLE_RATE_CHANGE",
        "changeReason": "고객사별 비율 조정",
        "summary": "123456789012의 고객사 청구 비율 수정",
        "createdAt": "2026-02-15T18:00:00Z",
        "createdBy": "admin_user_id",
        "createdByName": "김관리자"
      },
      {
        "contractId": "contract_001",
        "version": 1,
        "parentContractId": null,
        "isLatestVersion": false,
        "status": "ARCHIVED",
        "changeType": "INITIAL_CREATE",
        "changeReason": null,
        "summary": "계약 최초 생성",
        "createdAt": "2026-02-12T10:30:00Z",
        "createdBy": "admin_user_id",
        "createdByName": "김관리자"
      }
    ]
  }
}
```

**버전 상세 조회 입력값**:
```
- contractId: 조회할 계약 버전의 contractId
```

**버전 상세 조회 출력값**:
```json
{
  "code": "SUCCESS",
  "data": {
    "contractId": "contract_006",
    "contractNumber": "CNT-2026-001",
    "version": 6,
    "parentContractId": "contract_005",
    "isLatestVersion": true,
    "status": "ACTIVE",
    "changeType": "MANAGED_SERVICE_LEVEL_CHANGE",
    "changeReason": "서비스 등급 업그레이드",
    "createdAt": "2026-02-15T19:00:00Z",
    "createdBy": "admin_user_id",
    "createdByName": "김관리자",
    "contractInfo": {
      "contractName": "ABC주식회사 2026년 MSP 계약",
      "startDate": "2026-03-01",
      "endDate": "2027-02-28",
      "description": "연간 MSP 운영 계약"
    },
    "customers": [
      {
        "customerId": "cust_001",
        "customerName": "ABC주식회사",
        "assignedAt": "2026-02-12T10:30:00Z"
      },
      {
        "customerId": "cust_003",
        "customerName": "NEW회사",
        "assignedAt": "2026-02-15T15:00:00Z"
      }
    ],
    "businessGroups": [
      {
        "businessGroupId": "bg_001",
        "businessGroupName": "프로덕션 환경",
        "managedServiceLevel": {
          "managedServiceLevelId": "msl_002",
          "levelName": "플래티늄 등급",
          "levelCode": "MSL-PLATINUM",
          "msrPercentage": 20.00
        },
        "awsAccounts": [
          {
            "awsAccountId": "123456789012",
            "awsAccountName": "prod-main-service"
          }
        ]
      }
    ],
    "billableRates": [
      {
        "awsAccountId": "123456789012",
        "customerId": "cust_001",
        "customerName": "ABC주식회사",
        "rate": 60.00
      },
      {
        "awsAccountId": "123456789012",
        "customerId": "cust_003",
        "customerName": "NEW회사",
        "rate": 40.00
      }
    ]
  }
}
```

**변경사항 비교 입력값**:
```
- contractId1: 비교할 첫 번째 버전 contractId
- contractId2: 비교할 두 번째 버전 contractId (일반적으로 더 최신)
```

**변경사항 비교 출력값**:
```json
{
  "code": "SUCCESS",
  "data": {
    "compareFrom": {
      "version": 5,
      "createdAt": "2026-02-15T18:00:00Z"
    },
    "compareTo": {
      "version": 6,
      "createdAt": "2026-02-15T19:00:00Z"
    },
    "differences": [
      {
        "changeType": "MANAGED_SERVICE_LEVEL_CHANGE",
        "businessGroupId": "bg_001",
        "businessGroupName": "프로덕션 환경",
        "before": {
          "levelCode": "MSL-GOLD",
          "levelName": "골드 등급",
          "msrPercentage": 15.00
        },
        "after": {
          "levelCode": "MSL-PLATINUM",
          "levelName": "플래티늄 등급",
          "msrPercentage": 20.00
        }
      }
    ],
    "totalChanges": 1
  }
}
```

**비즈니스 규칙**:
- 모든 계약 버전 변경 이력이 영구 보존됨
- 최신 버전만 status='ACTIVE'
- 이전 버전들은 status='ARCHIVED'로 유지
- 페이지 번호는 1부터 시작
- 변경 유형별 필터링 가능

**엣지 케이스**:
- 계약ID 존재하지 않음: 404 에러 반환
- 버전 범위 초과: 빈 배열 반환
- 비교 버전이 존재하지 않음: 404 에러 반환

---

### Spec 12: 사업 그룹별 고객사 담당자 조회

#### Given (전제 조건)
- 시스템 관리자가 인증된 상태
- 사업 그룹이 선택되어 있음
- 담당자 조회 화면에 접근

#### When (행동)
- 사업 그룹 상세 페이지에서 담당자 목록 탭 또는 조회 버튼 클릭
- 고객사별 배정된 담당자 목록 조회

#### Then (기대 결과)
- 사업 그룹 내 고객사별 담당자 목록 표시
- 각 담당자의 상세 정보 표시
- 페이지네이션 지원 (선택사항)

#### 스펙 상세

**입력값**:
```
- businessGroupId (필수)
- customerId (선택): 특정 고객사만 조회
- page: 1 (기본값)
- pageSize: 10 (기본값, 선택 가능: 10, 20, 50)
```

**출력값**:
```json
{
  "code": "SUCCESS",
  "data": {
    "businessGroupId": "bg_001",
    "businessGroupName": "프로덕션 환경",
    "contractId": "contract_001",
    "totalAssignments": 5,
    "pageNumber": 1,
    "pageSize": 10,
    "customerContactAssignments": [
      {
        "customerId": "cust_001",
        "customerName": "ABC주식회사",
        "totalContacts": 2,
        "contacts": [
          {
            "contactId": "cont_001",
            "contactName": "김영희",
            "position": "팀장",
            "email": "kim@company.com",
            "phone": "010-1234-5678",
            "department": "IT팀",
            "assignedAt": "2026-02-12T14:00:00Z",
            "assignedBy": "admin_user_id"
          },
          {
            "contactId": "cont_002",
            "contactName": "이철수",
            "position": "과장",
            "email": "lee@company.com",
            "phone": "010-2345-6789",
            "department": "영업팀",
            "assignedAt": "2026-02-12T14:05:00Z",
            "assignedBy": "admin_user_id"
          }
        ]
      },
      {
        "customerId": "cust_003",
        "customerName": "NEW회사",
        "totalContacts": 1,
        "contacts": [
          {
            "contactId": "cont_005",
            "contactName": "박민정",
            "position": "사원",
            "email": "park@company.com",
            "phone": "010-3456-7890",
            "department": "기술팀",
            "assignedAt": "2026-02-12T14:10:00Z",
            "assignedBy": "admin_user_id"
          }
        ]
      }
    ]
  }
}
```

**비즈니스 규칙**:
- 페이지 번호는 1부터 시작
- 총 개수 범위 초과 시 빈 배열 반환
- customerId 필터 적용 시 해당 고객사만 반환

---

## 데이터 모델

### Contract (계약 - 버전화됨)
```
- contractId (PK, UUID)
- contractNumber (String, Indexed)
- version (Integer, 1부터 시작)
- parentContractId (FK -> Contract, nullable - 버전 체인)
- contractName (String)
- startDate (Date)
- endDate (Date)
- description (String, nullable)
- status (ACTIVE/INACTIVE/EXPIRED/SUSPENDED)
- changeType (INITIAL_CREATE/CUSTOMER_CHANGE/BUSINESS_GROUP_CHANGE/AWS_ACCOUNT_CHANGE/BILLABLE_RATE_CHANGE/MANAGED_SERVICE_LEVEL_CHANGE, nullable)
- changeReason (String, nullable - 변경 사유)
- createdAt (Timestamp)
- createdBy (String - 관리자 ID)
- updatedAt (Timestamp)
- updatedBy (String - 관리자 ID, nullable)
- deletedAt (Timestamp, nullable - 소프트 삭제)
- Unique Constraint: (contractNumber, version)
- Index: (contractNumber, createdAt DESC)
```

**Status 정의**:
- **ACTIVE**: 진행 중인 계약 (계약 시작일 <= 현재 <= 계약 종료일, 최신 버전만)
- **INACTIVE**: 비활성 상태의 계약 (관리자가 수동으로 비활성화)
- **EXPIRED**: 계약 종료됨 (현재 > 계약 종료일)
- **SUSPENDED**: 계약은 유지하되 서비스 제공이 일시 중단됨

**버전 관리 규칙**:
- 계약 생성 시 version=1으로 시작
- 고객사, 사업 그룹, AWS 계정, 청구 비율, MSP 등급 변경 시 새로운 버전 생성
- 최신 버전만 status='ACTIVE' (또는 실제 계약 상태)
- 이전 버전들은 status='ARCHIVED' (또는 변경 후 상태)
- parentContractId로 버전 체인 추적 가능
- 모든 버전은 물리적으로 삭제되지 않음 (감사 추적)

### Contract_Customer (계약-고객사 N:N)
```
- contractCustomerId (PK, UUID)
- contractId (FK -> Contract)
- customerId (FK -> Customer)
- assignedAt (Timestamp)
- assignedBy (String - 관리자 ID)
- unassignedAt (Timestamp, nullable)
- unassignedBy (String - 관리자 ID, nullable)
- Unique Constraint: (contractId, customerId)
```

### BusinessGroup (사업 그룹 - 계약 버전별 스냅샷)
```
- businessGroupId (PK, UUID)
- contractId (FK -> Contract의 최신 버전)
- contractVersion (Integer - 이 사업 그룹이 생성/수정된 계약 버전)
- businessGroupName (String)
- businessGroupDescription (String, nullable)
- managedServiceLevelId (FK -> ManagedServiceLevel, nullable)
- status (ACTIVE/INACTIVE)
- createdAt (Timestamp)
- createdBy (String - 관리자 ID)
- createdInVersion (Integer)
- lastModifiedInVersion (Integer)
- updatedAt (Timestamp)
- updatedBy (String - 관리자 ID, nullable)
- deletedAt (Timestamp, nullable - 소프트 삭제)
- Unique Constraint: (contractId, businessGroupName) - 최신 버전 기준
- Index: (contractId, contractVersion)
```

**주요 변경사항**:
- 사업 그룹은 특정 계약 버전과 연결됨
- 사업 그룹 변경 시 새로운 contractVersion이 생성되고 사업 그룹이 새 버전에 복사/상속됨
- businessGroupId는 유지되지만 새 버전에서도 참조됨
- createdInVersion / lastModifiedInVersion으로 변경 이력 추적

**Status 정의**:
- **ACTIVE**: 활성 상태의 사업 그룹 (운영 중, 서비스 제공 중)
- **INACTIVE**: 비활성 상태의 사업 그룹 (일시 중단 또는 관리자 수동 비활성화)

### AWSAccount (AWS 계정 - 계약 버전별 스냅샷)
```
- awsAccountId (PK, String - AWS Account ID, 12자리 숫자)
- businessGroupId (FK -> BusinessGroup)
- contractVersion (Integer - 이 계정이 생성/수정된 계약 버전)
- awsAccountName (String)
- accountDescription (String, nullable)
- status (ACTIVE/INACTIVE)
- createdAt (Timestamp)
- createdBy (String - 관리자 ID)
- createdInVersion (Integer)
- lastModifiedInVersion (Integer)
- updatedAt (Timestamp)
- updatedBy (String - 관리자 ID, nullable)
- deletedAt (Timestamp, nullable - 소프트 삭제)
- Index: (businessGroupId, contractVersion)
```

**주요 변경사항**:
- AWS 계정은 특정 계약 버전과 연결됨
- 계정 변경 시 새로운 contractVersion이 생성되고 계정이 새 버전에 복사/상속됨
- createdInVersion / lastModifiedInVersion으로 변경 이력 추적

**Status 정의**:
- **ACTIVE**: 활성 상태의 AWS 계정 (운영 중, 청구 계산 포함)
- **INACTIVE**: 비활성 상태의 AWS 계정 (아카이브됨 또는 서비스 미제공)

### AWSAccount_Customer_BillableRate (AWS 계정별 고객사 비용 청구 비율 - 계약 버전별 스냅샷)
```
- billableRateId (PK, UUID)
- awsAccountId (FK -> AWSAccount)
- customerId (FK -> Customer)
- contractVersion (Integer - 이 비율이 적용된 계약 버전)
- rate (Decimal - 0~100%)
- createdAt (Timestamp)
- createdBy (String - 관리자 ID)
- createdInVersion (Integer)
- lastModifiedInVersion (Integer)
- updatedAt (Timestamp)
- updatedBy (String - 관리자 ID, nullable)
- Unique Constraint: (awsAccountId, customerId, contractVersion)
- Index: (awsAccountId, contractVersion)
```

**주요 변경사항**:
- 청구 비율은 특정 계약 버전과 연결됨
- 같은 (awsAccountId, customerId) 조합이라도 다른 계약 버전에서는 다른 비율을 가질 수 있음
- createdInVersion / lastModifiedInVersion으로 변경 이력 추적
- **중요**: 비용 조회 시, 해당 비용 발생 시점의 계약 버전과 매칭되는 청구 비율을 조회해야 함

### ManagedServiceLevel (Managed Service 등급 - 마스터 데이터)
```
- managedServiceLevelId (PK, UUID)
- levelName (String)
- levelCode (String, Unique)
- levelDescription (String, nullable)
- msrPercentage (Decimal - 0~100%)
- status (ACTIVE/INACTIVE)
- createdAt (Timestamp)
- createdBy (String - 관리자 ID)
- updatedAt (Timestamp)
- updatedBy (String - 관리자 ID, nullable)
- deletedAt (Timestamp, nullable - 소프트 삭제)
```

**주요 특징**:
- 마스터 데이터이므로 계약 버전과 직접 연결되지 않음
- 전체 시스템에서 공유되는 MSP 등급
- 등급 수정 시 모든 관련 계약에 즉시 영향을 미침
- BusinessGroup을 통해 특정 계약 버전의 등급 정보 추적 가능

**Status 정의**:
- **ACTIVE**: 활성 상태의 등급 (신규 계약에서 사용 가능)
- **INACTIVE**: 비활성 상태의 등급 (기존 계약은 유지하되 신규 등급으로 지정 불가)

### ManagedServiceLevel_ServiceItem (Managed Service 등급별 서비스 항목)
```
- levelServiceItemId (PK, UUID)
- managedServiceLevelId (FK -> ManagedServiceLevel)
- serviceName (String)
- serviceDescription (String, nullable)
- isIncluded (Boolean - 포함 여부)
- createdAt (Timestamp)
- createdBy (String - 관리자 ID)
- updatedAt (Timestamp)
- updatedBy (String - 관리자 ID, nullable)
```

### BusinessGroup_Customer_Contact (사업 그룹-고객사-담당자 관계)
```
- businessGroupContactId (PK, UUID)
- businessGroupId (FK -> BusinessGroup)
- customerId (FK -> Customer)
- contactId (FK -> Contact)
- assignedAt (Timestamp)
- assignedBy (String - 관리자 ID)
- unassignedAt (Timestamp, nullable)
- unassignedBy (String - 관리자 ID, nullable)
- Unique Constraint: (businessGroupId, customerId, contactId)
```

---

## API 스펙 요약

| 메서드 | 엔드포인트 | 설명 | Spec |
|--------|-----------|------|------|
| POST | `/admin/contracts` | 계약 생성 | Spec 1 |
| GET | `/admin/contracts` | 계약 목록 조회 | Spec 2 |
| GET | `/admin/contracts/{contractId}` | 계약 상세 조회 | Spec 2 |
| PUT | `/admin/contracts/{contractNumber}/customers` | 계약-고객사 관리 (새 버전 생성) | Spec 3 |
| DELETE | `/admin/contracts/{contractId}` | 계약 삭제 | - |
| POST | `/admin/contracts/{contractNumber}/business-groups` | 사업 그룹 관리 (새 버전 생성) | Spec 4 |
| GET | `/admin/contracts/{contractNumber}/business-groups` | 사업 그룹 목록 조회 | - |
| POST | `/admin/contracts/{contractNumber}/aws-accounts` | AWS 계정 관리 (새 버전 생성) | Spec 5 |
| GET | `/admin/contracts/{contractNumber}/aws-accounts` | AWS 계정 목록 조회 | - |
| PUT | `/admin/contracts/{contractNumber}/billable-rates` | AWS 계정 청구 비율 설정 (새 버전 생성) | Spec 6 |
| POST | `/admin/managed-service-levels` | Managed Service 등급 생성 (마스터 데이터) | Spec 7 |
| GET | `/admin/managed-service-levels` | Managed Service 등급 목록 조회 | - |
| PUT | `/admin/managed-service-levels/{managedServiceLevelId}` | Managed Service 등급 수정 (마스터 데이터) | Spec 7 |
| DELETE | `/admin/managed-service-levels/{managedServiceLevelId}` | Managed Service 등급 삭제 (마스터 데이터) | Spec 7 |
| POST | `/admin/managed-service-levels/{managedServiceLevelId}/service-items` | 서비스 항목 추가 | Spec 8 |
| GET | `/admin/managed-service-levels/{managedServiceLevelId}/service-items` | 서비스 항목 목록 조회 | - |
| DELETE | `/admin/managed-service-levels/{managedServiceLevelId}/service-items/{serviceItemId}` | 서비스 항목 삭제 | - |
| PUT | `/admin/business-groups/{businessGroupId}/managed-service-level` | 사업 그룹 MSP 등급 지정 (새 버전 생성) | Spec 10 |
| PUT | `/admin/business-groups/{businessGroupId}/contacts` | 사업 그룹별 고객사 담당자 지정 | Spec 9 |
| GET | `/admin/business-groups/{businessGroupId}/contacts` | 사업 그룹별 고객사 담당자 조회 | Spec 12 |
| GET | `/admin/contracts/{contractNumber}/versions` | 계약 변경 이력 조회 | Spec 11 |
| GET | `/admin/contracts/{contractId}/version-details` | 특정 계약 버전 상세 조회 | Spec 11 |
| GET | `/admin/contracts/compare-versions` | 계약 버전 간 변경사항 비교 | Spec 11 |

---

## 보안 고려사항

- 모든 API는 관리자 인증 필수
- 민감한 정보(AWS IAM 자격 증명) 암호화 저장
- API 호출 로그 기록 (누가, 언제, 무엇을 했는지)
- Rate Limiting 적용 (분당 요청 수 제한)
- CORS 정책 설정
- 청구 정보 변경 시 감사 로그 필수 기록

---

## 변경 이력

| 버전 | 작성일 | 작성자 | 변경사항 |
|------|--------|--------|---------|
| 1.0 | 2026-02-20 | AI Assistant | 초안 작성 |
| 1.1 | 2026-02-20 | AI Assistant | Spec 9, 10 추가 - 사업 그룹별 고객사 담당자 지정 기능 |
| 1.2 | 2026-02-20 | AI Assistant | 모든 엔티티의 status 정의 추가 (Contract, BusinessGroup, GCPProject, ManagedServiceLevel) |
| 2.0 | 2026-03-04 | AI Assistant | 계약 버전 관리 시스템 도입: <br/> - Contract 및 관련 엔티티에 버전 관리 추가 <br/> - Spec 3, 4, 5, 6 수정: 직접 수정 불가능, 새로운 버전 생성으로 변경 <br/> - Spec 10 추가: 사업 그룹 MSP 등급 지정 (새 버전 생성) <br/> - Spec 11 추가: 계약 변경 이력 조회 <br/> - Spec 12 (구 Spec 10): 사업 그룹별 고객사 담당자 조회 <br/> - 데이터 모델 업데이트: version, parentContractId, changeType, createdInVersion, lastModifiedInVersion 필드 추가 <br/> - 비용 청구 시 당시의 계약 버전 정보 참조 가능
| 3.0 | 2026-03-06 | AI Assistant | GCP 기반에서 AWS 기반으로 전환 (GCP 프로젝트 → AWS 계정) |

