# 업무 요청 관리(Support Case) - 스펙 주도 개발(SDD) 문서

## 개요
- **기능명**: 업무 요청 관리
- **목적**: 고객이 기술, 장애, 비용 등 여러 목적으로 MSP사에 지원 요청
- **액터**: 고객, 관리자
- **주요 요구사항**:
  - 고객이 Support Case 등록
  - Case 항목: 서비스 카테고리, 대상 AWS 계정, 중요도, 파일쳊부
  - 스레드 형태의 답변 관리
  - 티켓 상태 관리 (지원 대기, 고객 대기, 닫힘)
  - 메일 알림
  - 담당자 지정
  - 예상 응답 시간 설정 및 알림

---

## 스펙 상세

### Spec 1: Support Case 등록

#### Given (전제 조건)
- 고객이 인증된 상태
- 고객사가 활성 계약을 보유
- Case 등록 화면에 접근 가능

#### When (행동)
- 고객이 새 Case 생성 버튼 클릭
- 다음 정보 입력 후 등록:
  - 제목 (필수)
  - 설명 (필수)
  - 서비스 카테고리 (필수, ManagedServiceLevel_ServiceItem에서 선택)
  - 대상 AWS 계정 (필수, 고객이 속한 계정만)
  - 중요도 (필수: LOW, MEDIUM, HIGH, CRITICAL)
  - 파일첨부 (선택, 최대 5개, 각 파일 최대 10MB)

#### Then (기대 결과)
- Support Case가 데이터베이스에 저장됨
- Case ID 자동 생성 (예: CSE-2026-00001)
- 상태: WAITING_FOR_SUPPORT로 설정
- 생성 타임스탬프 기록
- 고객 및 할당된 관리자에게 메일 알림 발송
- Case 상세 페이지로 이동

#### 스펙 상세

**입력값 검증**:
```
- customerId: 인증된 고객ID
- caseTitle: 1자 이상 255자 이하
- caseDescription: 1자 이상 5000자 이하
- serviceItemId: 존재하는 서비스 항목ID (ManagedServiceLevel_ServiceItem)
- awsAccountId: 고객이 할당받은 AWS Account ID
- priority: LOW, MEDIUM, HIGH, CRITICAL 중 하나
- attachments (선택): 파일 배열
  - fileName: 파일명
  - fileSize: 바이트 단위
  - fileType: MIME 타입 (PDF, IMAGE, DOCUMENT, ARCHIVE)
- maxFileSize: 각 파일 최대 10MB
- maxFiles: 최대 5개
```

**출력값**:
```json
{
  "code": "SUCCESS",
  "data": {
    "caseId": "CSE-2026-00001",
    "customerId": "cust_001",
    "customerName": "ABC주식회사",
    "caseTitle": "Amazon S3 성능 문제",
    "caseDescription": "Amazon S3에서 파일 업로드 시 매우 느린 속도 문제 발생",
    "status": "WAITING_FOR_SUPPORT",
    "priority": "HIGH",
    "serviceItem": {
      "serviceItemId": "si_001",
      "serviceName": "기술 지원",
      "managedServiceLevel": {
        "managedServiceLevelId": "msl_001",
        "levelName": "골드 등급"
      }
    },
    "awsAccount": {
      "awsAccountId": "123456789012",
      "awsAccountName": "prod-main-service"
    },
    "assignedTo": null,
    "attachments": [
      {
        "attachmentId": "att_001",
        "fileName": "error_log.pdf",
        "fileSize": 1024,
        "fileType": "PDF",
        "uploadedAt": "2026-02-20T10:00:00Z"
      }
    ],
    "threadCount": 0,
    "createdAt": "2026-02-20T10:00:00Z",
    "createdBy": "cust_001",
    "updatedAt": "2026-02-20T10:00:00Z"
  }
}
```

**비즈니스 규칙**:
- Case 생성 시 기본 상태는 WAITING_FOR_SUPPORT
- 고객은 자신이 속한 계약의 프로젝트만 선택 가능
- 서비스 카테고리는 고객이 속한 사업 그룹의 Managed Service 등급에 포함된 항목만 선택 가능
- 파일 첨부는 선택사항이지만 최대 5개, 각 10MB 제한
- Case 생성 시 할당된 관리자가 없으면 NULL

**엣지 케이스**:
- 필수 항목 누락: 누락된 항목 명시
- 파일 크기 초과: "파일 크기는 10MB 이하여야 합니다" 에러
- 파일 개수 초과: "최대 5개까지 첨부 가능합니다" 에러
- 접근 권한 없는 계정 선택: "접근 권한이 없는 계정입니다" 에러
- 선택 불가능한 서비스 항목: "선택할 수 없는 서비스 항목입니다" 에러

---

### Spec 2: Support Case 목록 조회

#### Given (전제 조건)
- 사용자(고객 또는 관리자)가 인증된 상태
- Case 목록 화면에 접근 가능

#### When (행동)
- Support Case 목록 페이지 진입
- 선택적 필터 조건 적용:
  - 기간 (조회 시작일, 조회 종료일)
  - 사업 그룹 (다중 선택)
  - AWS 계정 (다중 선택)
  - 서비스 카테고리 (다중 선택)
  - 중요도 (다중 선택)
  - 상태 (다중 선택: OPEN, WAITING_FOR_SUPPORT, WAITING_FOR_CUSTOMER, CLOSED)
  - 정렬 (생성일, 수정일, 중요도)

#### Then (기대 결과)
- 고객: 자신의 Case만 조회 가능
- 관리자: 자신이 할당받은 Case 조회 가능
- 필터링된 목록 표시
- 페이지네이션 지원

#### 스펙 상세

**입력값**:
```
- userId: 인증된 사용자ID
- startDate (선택): YYYY-MM-DD
- endDate (선택): YYYY-MM-DD
- businessGroupIds (선택): UUID 배열
- awsAccountIds (선택): AWS Account ID 배열
- serviceItemIds (선택): UUID 배열
- priorities (선택): LOW, MEDIUM, HIGH, CRITICAL 배열
- statuses (선택): OPEN, WAITING_FOR_SUPPORT, WAITING_FOR_CUSTOMER, CLOSED 배열
- sortBy (선택): CREATED_AT, UPDATED_AT, PRIORITY (기본값: UPDATED_AT)
- sortOrder (선택): ASC, DESC (기본값: DESC)
- page: 1 (기본값)
- pageSize: 20 (기본값, 선택 가능: 10, 20, 50)
```

**출력값** (고객):
```json
{
  "code": "SUCCESS",
  "data": {
    "filteredCount": 15,
    "totalCount": 45,
    "pageNumber": 1,
    "pageSize": 20,
    "cases": [
      {
        "caseId": "CSE-2026-00001",
        "caseTitle": "Amazon S3 성능 문제",
        "status": "WAITING_FOR_SUPPORT",
        "priority": "HIGH",
        "createdAt": "2026-02-20T10:00:00Z",
        "updatedAt": "2026-02-20T10:00:00Z",
        "assignedTo": null,
        "latestReplyAt": "2026-02-20T10:00:00Z",
        "latestReplyBy": "고객 (ABC주식회사)",
        "threadCount": 0,
        "awsAccountName": "prod-main-service",
        "serviceItemName": "기술 지원"
      }
    ]
  }
}
```

**출력값** (관리자):
```json
{
  "code": "SUCCESS",
  "data": {
    "filteredCount": 25,
    "totalCount": 120,
    "pageNumber": 1,
    "pageSize": 20,
    "cases": [
      {
        "caseId": "CSE-2026-00001",
        "customerName": "ABC주식회사",
        "caseTitle": "Amazon S3 성능 문제",
        "status": "WAITING_FOR_CUSTOMER",
        "priority": "HIGH",
        "createdAt": "2026-02-20T10:00:00Z",
        "updatedAt": "2026-02-21T14:30:00Z",
        "assignedTo": {
          "adminId": "admin_001",
          "adminName": "김관리자"
        },
        "latestReplyAt": "2026-02-21T14:30:00Z",
        "latestReplyBy": "관리자 (김관리자)",
        "threadCount": 3,
        "expectedResponseTime": "2026-02-21T15:00:00Z",
        "awsAccountName": "prod-main-service"
      }
    ]
  }
}
```

**비즈니스 규칙**:
- 고객은 자신의 Case만 조회 가능
- 관리자는 자신에게 할당된 Case만 조회 가능
- 상태 WAITING_FOR_SUPPORT인 경우만 expectedResponseTime 표시
- latestReplyBy는 "역할 (이름)" 형식으로 표시

---

### Spec 3: Support Case 상세 조회

#### Given (전제 조건)
- 사용자(고객 또는 관리자)가 인증된 상태
- Case 목록에서 특정 Case 선택

#### When (행동)
- Case ID 기반 상세 조회 요청

#### Then (기대 결과)
- Case 상세 정보 표시
- 스레드(댓글/답변) 목록 표시
- 파일 다운로드 링크 제공

#### 스펙 상세

**입력값**:
```
- caseId: Support Case ID
- userId: 인증된 사용자ID
```

**출력값**:
```json
{
  "code": "SUCCESS",
  "data": {
    "caseId": "CSE-2026-00001",
    "customerName": "ABC주식회사",
    "customerId": "cust_001",
    "caseTitle": "Amazon S3 성능 문제",
    "caseDescription": "Amazon S3에서 파일 업로드 시 매우 느린 속도 문제 발생",
    "status": "WAITING_FOR_CUSTOMER",
    "priority": "HIGH",
    "serviceItem": {
      "serviceItemId": "si_001",
      "serviceName": "기술 지원"
    },
    "awsAccount": {
      "awsAccountId": "123456789012",
      "awsAccountName": "prod-main-service"
    },
    "assignedTo": {
      "adminId": "admin_001",
      "adminName": "김관리자",
      "email": "kim@msp.com"
    },
    "expectedResponseTime": "2026-02-21T15:00:00Z",
    "createdAt": "2026-02-20T10:00:00Z",
    "createdBy": "cust_001",
    "updatedAt": "2026-02-21T14:30:00Z",
    "closedAt": null,
    "initialAttachments": [
      {
        "attachmentId": "att_001",
        "fileName": "error_log.pdf",
        "fileSize": 1024,
        "fileType": "PDF",
        "uploadedAt": "2026-02-20T10:00:00Z",
        "downloadUrl": "/api/support/cases/CSE-2026-00001/attachments/att_001"
      }
    ],
    "threads": [
      {
        "threadId": "th_001",
        "author": {
          "type": "ADMIN",
          "id": "admin_001",
          "name": "김관리자"
        },
        "content": "안녕하세요. 해당 문제를 확인했습니다.",
        "attachments": [
          {
            "attachmentId": "att_002",
            "fileName": "analysis.pdf",
            "fileSize": 2048,
            "fileType": "PDF",
            "uploadedAt": "2026-02-21T10:30:00Z",
            "downloadUrl": "/api/support/cases/CSE-2026-00001/threads/th_001/attachments/att_002"
          }
        ],
        "createdAt": "2026-02-21T10:30:00Z",
        "updatedAt": "2026-02-21T10:30:00Z"
      },
      {
        "threadId": "th_002",
        "author": {
          "type": "CUSTOMER",
          "id": "cust_001",
          "name": "ABC주식회사"
        },
        "content": "감사합니다. 확인해보겠습니다.",
        "attachments": [],
        "createdAt": "2026-02-21T11:00:00Z",
        "updatedAt": "2026-02-21T11:00:00Z"
      },
      {
        "threadId": "th_003",
        "author": {
          "type": "ADMIN",
          "id": "admin_001",
          "name": "김관리자"
        },
        "content": "설정을 다음과 같이 변경하시면 해결될 것으로 예상됩니다.",
        "attachments": [],
        "createdAt": "2026-02-21T14:30:00Z",
        "updatedAt": "2026-02-21T14:30:00Z"
      }
    ]
  }
}
```

**비즈니스 규칙**:
- 고객과 관리자(할당받은)만 Case 조회 가능
- threads는 시간순 정렬 (오름차순)
- expectedResponseTime은 WAITING_FOR_SUPPORT 상태일 때만 표시

---

### Spec 4: Support Case에 답변 추가

#### Given (전제 조건)
- 사용자(고객 또는 관리자)가 인증된 상태
- Case를 열람 중
- Case 상태가 WAITING_FOR_SUPPORT 또는 WAITING_FOR_CUSTOMER

#### When (행동)
- 답변 작성 창에 내용 입력
- 선택적으로 파일 첨부 (최대 5개, 각 10MB)
- 답변 등록 버튼 클릭

#### Then (기대 결과)
- 답변이 thread에 추가됨
- Case 상태 자동 변경 (마지막 작성자에 따라)
- 모든 참여자에게 메일 알림 발송
- 답변 등록 완료 메시지 표시

#### 스펙 상세

**입력값**:
```
- caseId: Support Case ID
- userId: 인증된 사용자ID
- content: 1자 이상 5000자 이하
- attachments (선택): 파일 배열
  - fileName, fileSize, fileType
- maxFileSize: 각 파일 최대 10MB
- maxFiles: 최대 5개
```

**출력값**:
```json
{
  "code": "SUCCESS",
  "data": {
    "threadId": "th_004",
    "caseId": "CSE-2026-00001",
    "previousStatus": "WAITING_FOR_CUSTOMER",
    "newStatus": "WAITING_FOR_SUPPORT",
    "author": {
      "type": "CUSTOMER",
      "id": "cust_001",
      "name": "ABC주식회사"
    },
    "content": "감사합니다. 설정을 변경했고 잠시 테스트해보겠습니다.",
    "attachments": [],
    "createdAt": "2026-02-21T15:00:00Z"
  }
}
```

**비즈니스 규칙**:
- 고객 답변 → 상태 = WAITING_FOR_SUPPORT
- 관리자 답변 → 상태 = WAITING_FOR_CUSTOMER
- Case 상태가 CLOSED면 답변 추가 불가

**엣지 케이스**:
- Case가 CLOSED 상태: "종료된 Case는 답변을 추가할 수 없습니다" 에러
- 파일 크기/개수 초과: 파일 검증 에러
- 접근 권한 없는 Case: 404 에러

---

### Spec 5: Support Case 상태 관리 (열기/닫기)

#### Given (전제 조건)
- 사용자(고객 또는 관리자)가 인증된 상태
- Case를 열람 중

#### When (행동)
**닫기 시**:
- Case 닫기 버튼 클릭
- 종료 이유 (선택): 해결됨, 더이상 필요 없음, 일시 보류

**다시 열기 시**:
- Case 다시 열기 버튼 클릭 (CLOSED 상태일 때만)
- 재개 사유 입력 (선택)

#### Then (기대 결과)
- Case 상태 변경
- 모든 참여자에게 메일 알림 발송
- 상태 변경 이력 기록

#### 스펙 상세

**닫기 입력값**:
```
- caseId: Support Case ID
- userId: 인증된 사용자ID
- closeReason (선택): RESOLVED, NO_LONGER_NEEDED, ON_HOLD
- comment (선택): 최대 1000자
```

**닫기 출력값**:
```json
{
  "code": "SUCCESS",
  "data": {
    "caseId": "CSE-2026-00001",
    "previousStatus": "WAITING_FOR_SUPPORT",
    "newStatus": "CLOSED",
    "closedAt": "2026-02-22T10:00:00Z",
    "closedBy": "고객 (ABC주식회사)",
    "closeReason": "RESOLVED",
    "comment": "문제가 해결되었습니다."
  }
}
```

**다시 열기 입력값**:
```
- caseId: Support Case ID
- userId: 인증된 사용자ID
- reopenReason (선택): 최대 500자
```

**다시 열기 출력값**:
```json
{
  "code": "SUCCESS",
  "data": {
    "caseId": "CSE-2026-00001",
    "previousStatus": "CLOSED",
    "newStatus": "WAITING_FOR_SUPPORT",
    "reopenedAt": "2026-02-23T09:00:00Z",
    "reopenedBy": "관리자 (김관리자)",
    "reopenReason": "추가 문제 발견"
  }
}
```

**비즈니스 규칙**:
- 닫기: WAITING_FOR_SUPPORT, WAITING_FOR_CUSTOMER 상태에서만 가능
- 다시 열기: CLOSED 상태에서만 가능, 상태는 WAITING_FOR_SUPPORT로 변경

---

### Spec 6: Support Case 담당자 지정 (관리자만)

#### Given (전제 조건)
- 관리자가 인증된 상태
- Case를 열람 중

#### When (행동)
- Case 상세 페이지에서 담당자 지정 버튼 클릭
- 관리자 선택
- 저장 버튼 클릭

#### Then (기대 결과)
- 담당자 할당됨
- 할당된 관리자에게 메일 알림 발송
- 할당 이력 기록

#### 스펙 상세

**입력값**:
```
- caseId: Support Case ID
- adminId: 할당할 관리자ID
```

**출력값**:
```json
{
  "code": "SUCCESS",
  "data": {
    "caseId": "CSE-2026-00001",
    "assignedTo": {
      "adminId": "admin_001",
      "adminName": "김관리자",
      "email": "kim@msp.com"
    },
    "assignedAt": "2026-02-20T10:00:00Z",
    "assignedBy": "admin_002"
  }
}
```

**비즈니스 규칙**:
- 관리자만 담당자 할당 가능
- 같은 관리자 재할당 가능

---

### Spec 7: 예상 응답 시간 설정 (관리자만)

#### Given (전제 조건)
- 관리자가 인증된 상태
- Case 상태가 WAITING_FOR_SUPPORT

#### When (행동)
- Case 상세 페이지에서 예상 응답 시간 설정
- 시간 선택 (예: 1시간, 2시간, 4시간, 8시간, 1일)
- 또는 직접 시간 입력
- 저장 버튼 클릭

#### Then (기대 결과)
- 예상 응답 시간 저장됨
- 예상 응답 시간 1시간 전 관리자는 메일 알림 수신 (배경 작업)

#### 스펙 상세

**입력값**:
```
- caseId: Support Case ID
- responseTimeInHours: 1 이상의 정수
- 또는 expectedResponseAt: ISO 8601 타임스탬프
```

**출력값**:
```json
{
  "code": "SUCCESS",
  "data": {
    "caseId": "CSE-2026-00001",
    "expectedResponseTime": "2026-02-20T12:00:00Z",
    "timeUntilResponse": "2 hours 0 minutes",
    "setAt": "2026-02-20T10:00:00Z",
    "setBy": "admin_001"
  }
}
```

**비즈니스 규칙**:
- 예상 응답 시간은 현재 시간 이후여야 함
- Case 상태가 WAITING_FOR_SUPPORT일 때만 설정 가능
- 상태 변경 시 예상 응답 시간은 유지

---

## 데이터 모델

### SupportCase (Support Case)
```
- caseId (PK, String - 자동 생성: CSE-YYYY-00001 형식)
- customerId (FK -> Customer)
- businessGroupId (FK -> BusinessGroup)
- awsAccountId (FK -> AWSAccount)
- serviceItemId (FK -> ManagedServiceLevel_ServiceItem)
- caseTitle (String)
- caseDescription (String)
- status (OPEN, WAITING_FOR_SUPPORT, WAITING_FOR_CUSTOMER, CLOSED)
- priority (LOW, MEDIUM, HIGH, CRITICAL)
- assignedToAdminId (FK -> Admin User, nullable)
- expectedResponseAt (Timestamp, nullable)
- closeReason (RESOLVED, NO_LONGER_NEEDED, ON_HOLD, nullable)
- createdAt (Timestamp)
- createdBy (String - Customer ID)
- updatedAt (Timestamp)
- closedAt (Timestamp, nullable)
- closedBy (String - Admin 또는 Customer ID, nullable)
```

**Status 정의**:
- **OPEN**: 생성 직후 상태 (아직 첫 응답 전)
- **WAITING_FOR_SUPPORT**: 마지막 작성자가 고객 (관리자 응답 대기 중)
- **WAITING_FOR_CUSTOMER**: 마지막 작성자가 관리자 (고객 피드백 대기 중)
- **CLOSED**: 종료된 Case

### CaseThread (Case 스레드/댓글)
```
- threadId (PK, UUID)
- caseId (FK -> SupportCase)
- authorType (CUSTOMER, ADMIN)
- authorId (String - Customer ID 또는 Admin User ID)
- content (String)
- createdAt (Timestamp)
- updatedAt (Timestamp)
```

### CaseAttachment (Case 첨부 파일)
```
- attachmentId (PK, UUID)
- caseId (FK -> SupportCase, nullable - 초기 첨부)
- threadId (FK -> CaseThread, nullable - 답변 첨부)
- fileName (String)
- fileSize (Long - bytes)
- fileType (PDF, IMAGE, DOCUMENT, ARCHIVE, OTHER)
- storagePath (String - Amazon S3 경로)
- uploadedAt (Timestamp)
- uploadedBy (String - Customer 또는 Admin ID)
```

### CaseAuditLog (Case 감사 로그)
```
- auditLogId (PK, UUID)
- caseId (FK -> SupportCase)
- actionType (CREATED, ASSIGNED, RESPONDED, STATUS_CHANGED, CLOSED, REOPENED)
- actionDetails (JSON)
- performedBy (String)
- performedAt (Timestamp)
```

### CaseNotificationSchedule (예상 응답 시간 알림 스케줄)
```
- scheduleId (PK, UUID)
- caseId (FK -> SupportCase)
- assignedAdminId (FK -> Admin User)
- notificationTime (Timestamp - 예상 응답 시간 1시간 전)
- notified (Boolean - 알림 발송 여부)
- notifiedAt (Timestamp, nullable)
- createdAt (Timestamp)
```

---

## API 스펙 요약

| 메서드 | 엔드포인트 | 설명 | Spec | 권한 |
|--------|-----------|------|------|------|
| POST | `/api/support/cases` | Case 생성 | Spec 1 | 고객 |
| GET | `/api/support/cases` | Case 목록 조회 | Spec 2 | 고객/관리자 |
| GET | `/api/support/cases/{caseId}` | Case 상세 조회 | Spec 3 | 고객/관리자 |
| POST | `/api/support/cases/{caseId}/threads` | 답변 추가 | Spec 4 | 고객/관리자 |
| POST | `/api/support/cases/{caseId}/close` | Case 닫기 | Spec 5 | 고객/관리자 |
| POST | `/api/support/cases/{caseId}/reopen` | Case 다시 열기 | Spec 5 | 관리자 |
| PUT | `/api/support/cases/{caseId}/assign` | 담당자 지정 | Spec 6 | 관리자 |
| PUT | `/api/support/cases/{caseId}/expected-response-time` | 예상 응답 시간 설정 | Spec 7 | 관리자 |
| GET | `/api/support/cases/{caseId}/attachments/{attachmentId}` | 파일 다운로드 | - | 고객/관리자 |

---

## 메일 알림

### 발송 대상 및 시점

**Case 생성 시**:
- 고객 → 자신의 Case 생성 확인
- 할당된 관리자 → Case 할당 알림
- 미할당 시 → 팀 관리자 또는 모든 관리자 (설정에 따라)

**답변 추가 시**:
- 고객이 답변 → 할당된 관리자
- 관리자가 답변 → 고객

**예상 응답 시간 알림**:
- 예상 응답 시간 1시간 전 → 할당된 관리자

**Case 닫기/다시 열기 시**:
- 모든 참여자 (고객 + 할당 관리자)

---

## 배경 작업

### 예상 응답 시간 알림 스케줄러
- 매 5분마다 CaseNotificationSchedule 테이블 확인
- notifyTime이 현재 시간 ±5분 범위인 Case 검색
- 해당 관리자에게 메일 발송
- notified 플래그 업데이트

---

## 보안 고려사항

- 고객은 자신의 Case만 조회/수정 가능
- 관리자는 할당받은 Case만 조회 가능
- 파일 업로드는 화이트리스트 확장자만 허용 (PDF, JPG, PNG, ZIP, DOC, DOCX)
- 파일 저장소는 암호화된 S3 또는 GCS 사용
- 모든 Case 활동 감사 로그 기록
- API 호출 로그 기록
- 파일 다운로드 링크는 토큰 기반 일시 URL (24시간 유효)

---

## 변경 이력

| 버전 | 작성일 | 작성자 | 변경사항 |
|------|--------|--------|---------|
| 1.0 | 2026-02-20 | AI Assistant | 초안 작성 |
| 2.0 | 2026-03-06 | AI Assistant | GCP 기반에서 AWS 기반으로 전환 (GCP 프로젝트 → AWS 계정) |
