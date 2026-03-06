# 고객사 관리 기능 - 스펙 주도 개발(SDD) 문서

## 개요
- **기능명**: 고객사 관리 기능
- **목적**: 시스템 관리자가 고객사 정보와 담당자를 효과적으로 관리
- **액터**: 시스템 관리자
- **주요 요구사항**:
  - 고객사 정보 등록/조회/수정/삭제
  - 고객사 담당자 등록/관리
  - 담당자-고객사 N:N 관계 관리

---

## 스펙 상세

### Spec 1: 고객사 정보 등록

#### Given (전제 조건)
- 시스템 관리자가 인증된 상태
- 고객사 관리 시스템에 접근 권한 보유

#### When (행동)
- 시스템 관리자가 고객사 정보 입력 폼에서 다음 정보를 입력하고 등록 버튼 클릭
  - 고객사명 (필수) 
  - 사업자등록번호 (필수, 유일값)
  - 대표 이메일 (필수)
  - 연락처 (필수)
  - 주소 (선택)
  - 설명 (선택)

#### Then (기대 결과)
- 고객사 정보가 데이터베이스에 저장됨
- 새로운 고객사에 고객사ID가 자동 생성됨
- 성공 메시지 표시
- 고객사 목록 화면으로 이동 또는 상세 페이지 표시
- 생성 타임스탬프 자동 기록

#### 스펙 상세

**입력값 검증**:
```
- 고객사명: 1자 이상 255자 이하, 중복 불가
- 사업자등록번호: 정규식 검증 (xxx-xx-xxxxx), 중복 불가
- 대표 이메일: 유효한 이메일 형식, 중복 불가
- 연락처: 010-0000-0000 또는 02-000-0000 형식
- 주소: 최대 500자
```

**출력값**:
```json
{
  "code": "SUCCESS",
  "data": {
    "customerId": "cust_001",
    "customerName": "ABC주식회사",
    "businessNumber": "123-45-67890",
    "email": "admin@abc.com",
    "phone": "02-1234-5678",
    "address": "서울시 강남구...",
    "description": "주요 고객사",
    "status": "ACTIVE",
    "createdAt": "2026-02-12T10:30:00Z",
    "createdBy": "admin_user_id"
  }
}
```

**비즈니스 규칙**:
- 같은 사업자등록번호로는 중복 등록 불가
- 동일 이메일로는 중복 등록 불가
- 동일 연락처 허용 (한 업체가 여러 부서로 나뉠 수 있음)
- 신규 등록 고객사는 기본 상태 'ACTIVE'로 설정

**엣지 케이스**:
- 사업자등록번호 형식이 잘못된 경우: 유효성 검사 실패 메시지 표시
- 중복된 사업자등록번호/이메일: "이미 존재하는 고객사입니다" 메시지 표시
- 필수 항목 누락: 누락된 항목 명시 및 입력 요청
- 동시성: 같은 사업자등록번호로 동시 요청 시 첫 번째만 성공, 나머지 중복 오류

---

### Spec 2: 고객사 담당자 등록

#### Given (전제 조건)
- 시스템 관리자가 인증된 상태
- 최소 1개 이상의 고객사가 등록되어 있음
- 담당자 관리 화면에 접근 가능

#### When (행동)
- 시스템 관리자가 담당자 정보를 입력하고 '담당자 등록' 버튼 클릭
  - 담당자명 (필수)
  - 직급 (필수)
  - 이메일 (필수)
  - 연락처 (필수)
  - 부서 (선택)
  - 설명 (선택)
- 1명 이상의 고객사 선택

#### Then (기대 결과)
- 담당자 정보가 데이터베이스에 저장됨
- 담당자-고객사 관계 N:N 매핑이 생성됨
- 성공 메시지 표시
- 담당자 목록 또는 상세 페이지로 이동

#### 스펙 상세

**입력값 검증**:
```
- 담당자명: 1자 이상 100자 이하
- 직급: 선택 목록 (팀장/과장/대리/사원 등)
- 이메일: 유효한 이메일 형식
- 연락처: 010-0000-0000 또는 02-000-0000 형식
- 부서: 최대 100자
- 고객사: 최소 1개 이상 선택 필수
```

**출력값**:
```json
{
  "code": "SUCCESS",
  "data": {
    "contactId": "cont_001",
    "contactName": "김영희",
    "position": "팀장",
    "email": "kim@company.com",
    "phone": "010-1234-5678",
    "department": "IT팀",
    "description": "주요 담당자",
    "customers": [
      {
        "customerId": "cust_001",
        "customerName": "ABC주식회사",
        "assignedAt": "2026-02-12T10:35:00Z"
      },
      {
        "customerId": "cust_002",
        "customerName": "XYZ회사",
        "assignedAt": "2026-02-12T10:35:00Z"
      }
    ],
    "status": "ACTIVE",
    "createdAt": "2026-02-12T10:35:00Z"
  }
}
```

**비즈니스 규칙**:
- 같은 이메일로 담당자 중복 등록 불가
- 1명의 담당자는 여러 고객사에 배정 가능
- 1개의 고객사는 여러 담당자를 가질 수 있음
- 담당자 등록 시 최소 1개 고객사는 반드시 선택

**엣지 케이스**:
- 고객사 선택 없이 등록 시도: "최소 1개 이상의 고객사를 선택하세요" 메시지
- 이메일 중복: "이미 등록된 담당자입니다" 메시지
- 고객사가 없을 경우: 담당자 등록 페이지 비활성화 또는 경고 표시

---

### Spec 3: 담당자-고객사 N:N 관계 관리 (관계 추가/제거)

#### Given (전제 조건)
- 시스템 관리자가 인증된 상태
- 이미 존재하는 담당자 정보 확인 중
- 체크박스로 고객사 목록 표시 중

#### When (행동)
- 기존 담당자의 고객사 할당 정보를 보는 중 고객사 선택/선택 해제
- '저장' 버튼 클릭

#### Then (기대 결과)
- 담당자-고객사 관계 정보 업데이트
- 새로운 고객사 추가된 경우: 관계 생성 및 타임스탐프 기록
- 기존 고객사 제거된 경우: 관계 삭제
- 성공 메시지 표시
- 변경 이력 기록

#### 스펙 상세

**입력값 검증**:
```
- 담당자 ID: 존재하는 담당자ID
- 선택된 고객사 ID 목록: 최소 1개 이상 필수
```

**출력값**:
```json
{
  "code": "SUCCESS",
  "data": {
    "contactId": "cont_001",
    "contactName": "김영희",
    "totalCustomers": 3,
    "addedCustomers": [
      {
        "customerId": "cust_003",
        "customerName": "NEW회사",
        "assignedAt": "2026-02-12T11:00:00Z"
      }
    ],
    "removedCustomers": [
      {
        "customerId": "cust_002",
        "customerName": "XYZ회사",
        "unassignedAt": "2026-02-12T11:00:00Z"
      }
    ],
    "currentCustomers": [
      {
        "customerId": "cust_001",
        "customerName": "ABC주식회사"
      },
      {
        "customerId": "cust_003",
        "customerName": "NEW회사"
      }
    ],
    "updatedAt": "2026-02-12T11:00:00Z",
    "updatedBy": "admin_user_id"
  }
}
```

**비즈니스 규칙**:
- 담당자는 최소 1개 이상의 고객사 보유 필수
- 고객사 제거 후에도 담당자가 최소 1개 고객사는 유지해야 함
- 중복된 고객사 할당 불가 (같은 담당자-고객사 조합 중복 방지)

**엣지 케이스**:
- 모든 고객사 선택 해제 시도: "최소 1개 이상의 고객사를 선택해야 합니다" 에러
- 담당자ID 존재하지 않을 경우: 404 에러 반환
- 부존재 고객사ID 포함 시: 해당 항목 무시 또는 유효성 검사 오류
- 동시성: 같은 담당자의 동시 업데이트 요청 시 마지막 업데이트 우선 적용

---

### Spec 4: 고객사 담당자 목록 조회

#### Given (전제 조건)
- 시스템 관리자가 인증된 상태
- 담당자 관리 목록 화면 진입

#### When (행동)
- 특정 고객사 상세 조회 시 '담당자 목록' 탭 또는 링크 클릭
- 또는 독립적으로 담당자 목록 페이지 조회

#### Then (기대 결과)
- 해당 고객사에 속한 모든 담당자 목록 표시
- 담당자명, 직급, 이메일, 연락처, 부서 표시
- 페이지네이션 지원 (기본 10개, 20개, 50개 선택)
- 검색/필터링 기능 제공

#### 스펙 상세

**입력값**:
```
- customerId (필수)
- page: 1 (기본값)
- pageSize: 10 (기본값, 선택 가능: 10, 20, 50)
- searchKeyword (선택): 담당자명, 이메일로 검색
```

**출력값**:
```json
{
  "code": "SUCCESS",
  "data": {
    "customerId": "cust_001",
    "customerName": "ABC주식회사",
    "totalCount": 5,
    "pageNumber": 1,
    "pageSize": 10,
    "contacts": [
      {
        "contactId": "cont_001",
        "contactName": "김영희",
        "position": "팀장",
        "email": "kim@company.com",
        "phone": "010-1234-5678",
        "department": "IT팀",
        "assignedAt": "2026-01-15T08:00:00Z"
      },
      {
        "contactId": "cont_002",
        "contactName": "이철수",
        "position": "과장",
        "email": "lee@company.com",
        "phone": "010-2345-6789",
        "department": "영업팀",
        "assignedAt": "2026-02-01T09:30:00Z"
      }
    ]
  }
}
```

**비즈니스 규칙**:
- 페이지 번호는 1부터 시작
- 총 개수 범위 초과 시 빈 배열 반환
- 검색어는 대소문자 구분 없음 (case-insensitive)

---

## 데이터 모델

### Customer (고객사)
```
- customerId (PK, UUID)
- customerName (String, Unique)
- businessNumber (String, Unique, 정규식: xxx-xx-xxxxx)
- email (String, Unique)
- phone (String)
- address (String, nullable)
- description (String, nullable)
- status (ACTIVE/INACTIVE/SUSPENDED)
- createdAt (Timestamp)
- createdBy (String - 관리자 ID)
- updatedAt (Timestamp)
- updatedBy (String - 관리자 ID, nullable)
- deletedAt (Timestamp, nullable - 소프트 삭제)
```

### Contact (담당자)
```
- contactId (PK, UUID)
- contactName (String)
- position (String - Enum)
- email (String, Unique)
- phone (String)
- department (String, nullable)
- description (String, nullable)
- status (ACTIVE/INACTIVE)
- createdAt (Timestamp)
- createdBy (String - 관리자 ID)
- updatedAt (Timestamp)
- updatedBy (String - 관리자 ID, nullable)
- deletedAt (Timestamp, nullable - 소프트 삭제)
```

### CustomerContact (고객사-담당자 관계)
```
- customerContactId (PK, UUID)
- customerId (FK -> Customer)
- contactId (FK -> Contact)
- assignedAt (Timestamp)
- assignedBy (String - 관리자 ID)
- unassignedAt (Timestamp, nullable)
- unassignedBy (String - 관리자 ID, nullable)
- Unique Constraint: (customerId, contactId)
```

---

## API 스펙 요약

| 메서드 | 엔드포인트 | 설명 | Spec |
|--------|-----------|------|------|
| POST | `/admin/customers` | 고객사 등록 | Spec 1 |
| GET | `/admin/customers` | 고객사 목록 조회 | - |
| GET | `/admin/customers/{customerId}` | 고객사 상세 조회 | - |
| PUT | `/admin/customers/{customerId}` | 고객사 수정 | - |
| DELETE | `/admin/customers/{customerId}` | 고객사 삭제 | - |
| POST | `/admin/contacts` | 담당자 등록 | Spec 2 |
| GET | `/admin/contacts` | 담당자 목록 조회 | - |
| GET | `/admin/contacts/{contactId}` | 담당자 상세 조회 | - |
| PUT | `/admin/contacts/{contactId}` | 담당자 수정 | - |
| PUT | `/admin/contacts/{contactId}/customers` | 담당자-고객사 관계 관리 | Spec 3 |
| GET | `/admin/customers/{customerId}/contacts` | 고객사 담당자 목록 조회 | Spec 4 |

---

## 보안 고려사항

- 모든 API는 관리자 인증 필수
- 개인정보(이메일, 연락처) 암호화 저장
- API 호출 로그 기록 (누가, 언제, 무엇을 했는지)
- Rate Limiting 적용 (분당 요청 수 제한)
- CORS 정책 설정

---

## 변경 이력

| 버전 | 작성일 | 작성자 | 변경사항 |
|------|--------|--------|---------|
| 1.0 | 2026-02-12 | AI Assistant | 초안 작성 |
| 2.0 | 2026-03-06 | AI Assistant | AWS 환경 기준으로 검토 완료 (용어 변경 없음 - 클라우드 비종속적 스펙) |
