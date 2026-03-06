# PRD: 업무 요청 관리 (Support Case)

**Created**: 2026-03-06
**Status**: Draft
**Prerequisites**: 02-contract-management (계약, 사업 그룹, AWS 계정, MSP 등급 서비스 항목)

---

## 1. Problem

### 배경
MSP 고객사가 기술 지원, 장애 대응, 비용 문의 등을 요청할 때 이메일이나 전화로 소통한다. 요청의 접수, 처리 상태, 이력이 체계적으로 관리되지 않는다.

### 문제
1. 지원 요청이 이메일/전화로 분산되어 누락 발생
2. 요청의 처리 상태(대기/진행/완료)를 고객이 확인할 수 없음
3. 담당자 지정과 응답 시간 관리가 수작업
4. 과거 지원 이력 검색이 불가능하여 유사 문제 재발 시 처음부터 대응

### 영향
- 고객 지원 요청 누락으로 SLA 위반
- 응답 시간 초과로 고객 불만 증가
- 지원 이력 부재로 반복 문제에 비효율적 대응

---

## 2. Functional Requirements

### FR-1: Support Case 등록

**Description**: 고객이 서비스 카테고리, 대상 AWS 계정, 중요도를 지정하여 지원 요청을 등록한다.

**참조 SDD**: `docs/sdd/aws-support-case-management-sdd.md` — Spec 1

**Acceptance Criteria**:
- [ ] Case ID가 자동 생성된다 (형식: CSE-YYYY-NNNNN)
- [ ] 제목(1~255자), 설명(1~5000자), 서비스 카테고리, AWS 계정, 중요도(LOW/MEDIUM/HIGH/CRITICAL)가 필수 입력이다
- [ ] 서비스 카테고리는 고객이 속한 사업 그룹의 MSP 등급에 포함된 항목만 선택 가능하다
- [ ] 대상 AWS 계정은 고객이 할당받은 계정만 선택 가능하다
- [ ] 파일을 최대 5개, 각 10MB까지 첨부할 수 있다 (PDF, JPG, PNG, ZIP, DOC, DOCX)
- [ ] 생성 시 상태가 WAITING_FOR_SUPPORT로 설정된다
- [ ] 생성 시 고객 및 할당된 관리자에게 메일 알림이 발송된다

**Edge Cases**:
- 파일 크기 10MB 초과: "파일 크기는 10MB 이하여야 합니다" 에러
- 파일 5개 초과: "최대 5개까지 첨부 가능합니다" 에러
- 권한 없는 AWS 계정: "접근 권한이 없는 계정입니다" 에러
- MSP 등급에 미포함된 서비스 항목: "선택할 수 없는 서비스 항목입니다" 에러

---

### FR-2: Support Case 목록 조회

**Description**: 고객은 자신의 Case를, 관리자는 할당된 Case를 필터링하여 조회한다.

**참조 SDD**: `docs/sdd/aws-support-case-management-sdd.md` — Spec 2

**Acceptance Criteria**:
- [ ] 고객은 자신의 Case만 조회 가능하다
- [ ] 관리자는 자신에게 할당된 Case만 조회 가능하다
- [ ] 기간, 사업 그룹, AWS 계정, 서비스 카테고리, 중요도, 상태로 필터링할 수 있다
- [ ] 생성일, 수정일, 중요도 기준으로 정렬할 수 있다
- [ ] 페이지네이션(10/20/50)을 지원한다
- [ ] 각 Case에 최근 답변 시간/작성자, 스레드 수가 표시된다

**Edge Cases**:
- 필터 결과 없음: 빈 배열 반환

---

### FR-3: Support Case 상세 조회

**Description**: Case의 전체 정보와 스레드(댓글/답변) 목록, 첨부파일을 조회한다.

**참조 SDD**: `docs/sdd/aws-support-case-management-sdd.md` — Spec 3

**Acceptance Criteria**:
- [ ] Case 상세 정보(제목, 설명, 상태, 중요도, 담당자, 서비스 항목, AWS 계정)가 표시된다
- [ ] 스레드가 시간순(오름차순)으로 표시된다
- [ ] 각 스레드의 작성자 유형(CUSTOMER/ADMIN)과 이름이 표시된다
- [ ] 초기 첨부파일과 스레드별 첨부파일의 다운로드 링크가 제공된다

**Edge Cases**:
- 접근 권한 없는 Case: 404 에러

---

### FR-4: 답변 추가 (스레드)

**Description**: 고객 또는 관리자가 Case에 답변을 추가한다. 답변 주체에 따라 상태가 자동 전환된다.

**참조 SDD**: `docs/sdd/aws-support-case-management-sdd.md` — Spec 4

**Acceptance Criteria**:
- [ ] 답변 내용(1~5000자)을 작성하고, 선택적으로 파일(최대 5개, 각 10MB)을 첨부할 수 있다
- [ ] 고객 답변 시 상태가 WAITING_FOR_SUPPORT로 변경된다
- [ ] 관리자 답변 시 상태가 WAITING_FOR_CUSTOMER로 변경된다
- [ ] 답변 추가 시 상대방(고객↔관리자)에게 메일 알림이 발송된다
- [ ] CLOSED 상태의 Case에는 답변을 추가할 수 없다

**Edge Cases**:
- CLOSED Case에 답변 시도: "종료된 Case는 답변을 추가할 수 없습니다" 에러
- 파일 크기/개수 초과: 검증 에러

---

### FR-5: Case 상태 관리 (닫기/다시 열기)

**Description**: Case를 닫거나 다시 열 수 있다.

**참조 SDD**: `docs/sdd/aws-support-case-management-sdd.md` — Spec 5

**Acceptance Criteria**:
- [ ] WAITING_FOR_SUPPORT 또는 WAITING_FOR_CUSTOMER 상태에서 Case를 닫을 수 있다
- [ ] 닫기 시 종료 이유(RESOLVED/NO_LONGER_NEEDED/ON_HOLD)를 선택할 수 있다
- [ ] CLOSED 상태에서 다시 열 수 있으며, 상태는 WAITING_FOR_SUPPORT로 변경된다
- [ ] 상태 변경 시 모든 참여자에게 메일 알림이 발송된다
- [ ] 상태 변경 이력이 감사 로그에 기록된다

**Edge Cases**:
- 이미 CLOSED인 Case 닫기 시도: 상태 변경 불가
- CLOSED가 아닌 Case 다시 열기 시도: 상태 변경 불가

---

### FR-6: 담당자 지정

**Description**: 관리자가 Case에 담당 관리자를 지정한다.

**참조 SDD**: `docs/sdd/aws-support-case-management-sdd.md` — Spec 6

**Acceptance Criteria**:
- [ ] 관리자만 담당자를 지정할 수 있다
- [ ] 담당자 지정 시 해당 관리자에게 메일 알림이 발송된다
- [ ] 담당자 재할당이 가능하다
- [ ] 할당 이력이 감사 로그에 기록된다

**Edge Cases**:
- 존재하지 않는 관리자ID: 404 에러

---

### FR-7: 예상 응답 시간 설정

**Description**: 관리자가 Case의 예상 응답 시간을 설정하고, 시간 임박 시 알림을 받는다.

**참조 SDD**: `docs/sdd/aws-support-case-management-sdd.md` — Spec 7

**Acceptance Criteria**:
- [ ] WAITING_FOR_SUPPORT 상태일 때만 예상 응답 시간을 설정할 수 있다
- [ ] 시간 단위(1h/2h/4h/8h/1d) 선택 또는 직접 입력이 가능하다
- [ ] 예상 응답 시간 1시간 전에 담당 관리자에게 메일 알림이 발송된다
- [ ] 배경 스케줄러가 매 5분마다 알림 대상을 확인한다

**Edge Cases**:
- 과거 시간 설정: "예상 응답 시간은 현재 시간 이후여야 합니다" 에러
- WAITING_FOR_SUPPORT가 아닌 상태: 설정 불가

---

## 3. Affected Code

**수정 대상 (신규 생성):**

API Server (`apps/api-server/`):
- `prisma/schema.prisma` — SupportCase, CaseThread, CaseAttachment, CaseAuditLog, CaseNotificationSchedule 모델 추가
- `src/support/` — Case CRUD, 스레드 관리, 상태 전환 모듈
- `src/support/attachment.service.ts` — 파일 업로드/다운로드 (S3 연동)
- `src/support/case-scheduler.service.ts` — 예상 응답 시간 알림 스케줄러 (@Cron)
- `src/notification/` — 메일 알림 발송 모듈 (Amazon SES)
- `src/support/audit-log.service.ts` — Case 감사 로그

User Client (`apps/user-client/`):
- `src/pages/support/` — Case 목록, 상세, 등록, 스레드 페이지
- `src/components/file-upload/` — 파일 첨부 컴포넌트

**의존성:**
- Amazon S3 — 첨부파일 저장
- Amazon SES — 메일 알림 발송
- 02-contract-management의 Contract, BusinessGroup, AWSAccount, ManagedServiceLevel_ServiceItem

---

## 4. Out of Scope

- 실시간 채팅 (WebSocket)
- SLA 자동 측정/보고서
- Case 자동 할당 (라운드로빈 등)
- Case 템플릿 (자주 묻는 문의 유형)
- Slack/Teams 연동 알림
- 고객 만족도 설문 (Case 종료 후)
