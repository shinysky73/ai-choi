# TDD Plan: 업무 요청 관리 (Support Case)

**PRD**: `docs/04-support-case/prd.md`
**Created**: 2026-03-06
**Status**: Planning

---

# Backend (TDD)

## Phase 1: Prisma 스키마 확장 (전제조건)

**Scope**: `apps/api-server/prisma/schema.prisma`
**행동 목표**: SupportCase, CaseThread, CaseAttachment, CaseAuditLog, CaseNotificationSchedule 모델과 관련 Enum(CaseStatus, CasePriority, AuthorType, CaseActionType, CloseReason, FileType)이 정의되어 마이그레이션이 완료된다.
**PRD AC**: 모든 FR의 전제조건 (데이터 모델)
**Edge Cases**: 없음 (스키마 정의 단계)

### Tests:
_(비워둠 -- `/go-phase` 실행 시 발견하면서 추가)_

---

## Phase 2: Spike -- S3 파일 업로드 & SES 메일 알림

**목적**: S3 첨부파일 업로드/다운로드와 SES 메일 발송의 인터페이스 설계를 확인한다.
**질문**:
1. S3 Presigned URL로 클라이언트 직접 업로드 vs 서버 경유 업로드 -- 어느 방식이 적절한가?
2. 파일 확장자 화이트리스트(PDF, JPG, PNG, ZIP, DOC, DOCX) 검증은 서버에서만 하는가?
3. SES 템플릿 기반 메일 vs 직접 HTML 구성 -- 어느 방식을 사용하는가?
4. 로컬 개발 시 S3/SES를 어떻게 모킹하는가? (LocalStack, 인터페이스 추상화 등)

**결과에 따른 분기**:
- Presigned URL 방식 → 프론트에서 직접 업로드, 서버는 메타데이터만 저장
- 서버 경유 방식 → Multer + S3 업로드 파이프라인 구성

---

## Phase 3: Case 생성 (FR-1)

**Scope**: `apps/api-server/src/support/`, `apps/api-server/src/support/attachment.service.ts`
**행동 목표**: 고객이 제목, 설명, 서비스 카테고리, AWS 계정, 중요도를 지정하여 Case를 생성할 수 있다. Case ID(CSE-YYYY-NNNNN)가 자동 생성되고, 파일을 최대 5개(각 10MB)까지 첨부할 수 있으며, 상태는 WAITING_FOR_SUPPORT로 설정된다.
**PRD AC**: FR-1의 AC 1~7
**Edge Cases**: 파일 크기/개수 초과, 권한 없는 AWS 계정, MSP 등급에 미포함된 서비스 항목

### Risks:
- 02-contract-management의 Contract, BusinessGroup, AWSAccount, ManagedServiceLevel_ServiceItem에 의존 (권한 검증)
- S3 파일 업로드를 인터페이스로 추상화하여 모킹해야 함

### Tests:
_(비워둠 -- `/go-phase` 실행 시 발견하면서 추가)_

---

## Phase 4: Case 목록 및 상세 조회 (FR-2, FR-3)

**Scope**: `apps/api-server/src/support/`
**행동 목표**: 고객은 자신의 Case를, 관리자는 할당된 Case를 필터링(기간, 사업 그룹, AWS 계정, 서비스 카테고리, 중요도, 상태)·정렬·페이지네이션하여 조회할 수 있다. 상세 조회에서 스레드(시간순), 첨부파일 다운로드 링크가 제공된다.
**PRD AC**: FR-2의 AC 1~6 / FR-3의 AC 1~4
**Edge Cases**: 필터 결과 없음, 접근 권한 없는 Case(404)

### Tests:
_(비워둠 -- `/go-phase` 실행 시 발견하면서 추가)_

---

## Phase 5: 답변 추가 및 상태 자동 전환 (FR-4)

**Scope**: `apps/api-server/src/support/`
**행동 목표**: 고객 또는 관리자가 Case에 답변(1~5000자, 파일 첨부 선택)을 추가할 수 있다. 고객 답변 시 WAITING_FOR_SUPPORT, 관리자 답변 시 WAITING_FOR_CUSTOMER로 상태가 자동 전환된다. CLOSED Case에는 답변 불가하다.
**PRD AC**: FR-4의 AC 1~5
**Edge Cases**: CLOSED Case 답변 시도, 파일 크기/개수 초과

### Tests:
_(비워둠 -- `/go-phase` 실행 시 발견하면서 추가)_

---

## Phase 6: Case 상태 관리 - 닫기/다시 열기 (FR-5)

**Scope**: `apps/api-server/src/support/`
**행동 목표**: WAITING_FOR_SUPPORT 또는 WAITING_FOR_CUSTOMER 상태에서 Case를 닫을 수 있고(종료 이유 선택), CLOSED 상태에서 다시 열 수 있다(WAITING_FOR_SUPPORT로 복귀). 상태 전환 규칙이 상태 머신으로 엄격히 적용된다.
**PRD AC**: FR-5의 AC 1~5
**Edge Cases**: 이미 CLOSED인 Case 닫기 시도, CLOSED가 아닌 Case 다시 열기 시도

### Tests:
_(비워둠 -- `/go-phase` 실행 시 발견하면서 추가)_

---

## Phase 7: 담당자 지정 및 예상 응답 시간 (FR-6, FR-7)

**Scope**: `apps/api-server/src/support/`, `apps/api-server/src/support/case-scheduler.service.ts`
**행동 목표**: 관리자가 Case에 담당자를 지정/재할당할 수 있다. WAITING_FOR_SUPPORT 상태에서 예상 응답 시간을 설정하면, 1시간 전에 담당 관리자에게 알림이 예약된다. 배경 스케줄러(@Cron)가 매 5분마다 알림 대상을 확인하여 발송한다.
**PRD AC**: FR-6의 AC 1~4 / FR-7의 AC 1~4
**Edge Cases**: 존재하지 않는 관리자ID, 과거 시간 설정, WAITING_FOR_SUPPORT가 아닌 상태에서 설정 시도

### Risks:
- @nestjs/schedule의 @Cron 데코레이터 테스트 방법 확인 필요

### Tests:
_(비워둠 -- `/go-phase` 실행 시 발견하면서 추가)_

---

## Phase 8: 알림 서비스 및 감사 로그 (횡단 관심사)

**Scope**: `apps/api-server/src/notification/`, `apps/api-server/src/support/audit-log.service.ts`
**행동 목표**: Case 생성/답변/상태변경/담당자지정 시 Amazon SES로 메일 알림이 발송된다. 모든 Case 활동(CREATED, ASSIGNED, RESPONDED, STATUS_CHANGED, CLOSED, REOPENED)이 감사 로그에 기록된다.
**PRD AC**: FR-1 AC 7 / FR-4 AC 4 / FR-5 AC 4, 5 / FR-6 AC 2, 4
**Edge Cases**: SES 발송 실패 시 Case 로직에 영향 없어야 함 (fire-and-forget)

### Risks:
- 알림 실패가 핵심 비즈니스 로직을 차단하지 않아야 함
- SES를 인터페이스로 추상화하여 모킹

### Tests:
_(비워둠 -- `/go-phase` 실행 시 발견하면서 추가)_

---

# UI/UX (Non-TDD)

## Phase 9: Case 목록 및 등록 화면 (FR-1, FR-2)

**Scope**: `apps/user-client/src/pages/support/`

### Tasks:
- [ ] Case 목록 테이블 (필터 패널, 정렬, 페이지네이션)
- [ ] Case 등록 폼 (서비스 카테고리 선택, AWS 계정 선택, 중요도, 파일 첨부)
- [ ] 파일 업로드 컴포넌트 (드래그앤드롭, 크기/개수/확장자 검증)

---

## Phase 10: Case 상세 및 스레드 화면 (FR-3, FR-4, FR-5)

**Scope**: `apps/user-client/src/pages/support/`

### Tasks:
- [ ] Case 상세 페이지 (상태 배지, 정보 패널, 담당자 표시)
- [ ] 스레드 타임라인 (고객/관리자 구분, 첨부파일 다운로드)
- [ ] 답변 작성 영역 (에디터, 파일 첨부)
- [ ] Case 닫기/다시 열기 모달 (종료 이유 선택)

---

## Phase 11: 관리자 전용 기능 화면 (FR-6, FR-7)

**Scope**: `apps/user-client/src/pages/support/`

### Tasks:
- [ ] 담당자 지정 드롭다운 (관리자 목록)
- [ ] 예상 응답 시간 설정 UI (프리셋 선택 + 직접 입력)
- [ ] 응답 시간 카운트다운 표시

---

## Notes

- **Phase 2(Spike) 선행 필수** -- S3 업로드 방식(Presigned URL vs 서버 경유)과 SES 연동 방식 확정 후 진행
- 상태 전환 규칙이 핵심: WAITING_FOR_SUPPORT <-> WAITING_FOR_CUSTOMER <-> CLOSED (상태 머신으로 엄격히 관리)
- 02-contract-management의 Contract, BusinessGroup, AWSAccount, ManagedServiceLevel_ServiceItem에 의존
- 알림(SES)은 fire-and-forget -- 발송 실패가 비즈니스 로직을 차단하면 안 됨
- 감사 로그는 모든 Case 활동에 대해 기록 (Phase 3~7에서 각각 호출, Phase 8에서 서비스 자체를 TDD)
- SDD 참조: `docs/sdd/aws-support-case-management-sdd.md`
