# IT Assets Manager — 시스템 아키텍처 설계서

| 항목      | 내용                                                                                                                                                                                             |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 문서 ID   | ARC-001 (이번 정리에서 부여)                                                                                                                                                                     |
| 버전      | v1.1.0                                                                                                                                                                                           |
| 작성일    | 2026-12-22                                                                                                                                                                                       |
| 상태      | Stage 04-01 공통 로깅 구현 반영 / 운영 검증 및 Git 반영 대기                                                                                                                                     |
| 관련 문서 | [프로젝트 개요서](../01-project/project-overview.md), [프로젝트 구조 설계서](project-structure.md), [IPC 명세서](../05-interface/ipc-specification.md), [ADR-0004](adr/0004-logging-strategy.md) |

## 1. 목적 및 적용 범위

기존 Excel 기반 사내 IT 자산 관리 업무를 전용 Windows 11 관리 PC에서 사용하는 로컬 데스크톱 시스템으로 전환한다. 독립 배포 단위를 유지하면서 업무별 책임, 데이터 무결성, 유지보수성 및 보안 경계를 확보한다. 이 문서는 Stage 02 상위 아키텍처, Stage 03 데이터베이스 기반 및 Stage 04-01 공통 로깅 구현 범위를 정의한다. 상세 데이터베이스 설계는 [데이터베이스 설계서](../04-database/database-design.md)를 참조한다.

## 2. 기술 구성과 배포 경계

| 영역                       | 기술                              | 상태               |
| -------------------------- | --------------------------------- | ------------------ |
| Desktop Runtime            | Electron                          | 기본 실행 구현     |
| 개발 및 번들               | electron-vite, npm, TypeScript    | 구현 및 검증       |
| 화면                       | React                             | 앱 정보 표시 구현  |
| 데이터                     | SQLite + TypeORM + better-sqlite3 | Stage 03 기반 구현 |
| 공통 로깅                  | electron-log 5.5.0                | Stage 04-01 구현   |
| UI 상세, 라우팅, 상태 관리 | 후속 선정·도입                    | 미구축             |
| 운영                       | Windows 11 전용 관리 PC           | 목표 환경          |

별도 웹 서버 및 DB 서버를 운영하지 않는 단일 로컬 앱이 목표다. 개발 시 Vite 서버를 로드하고 프로덕션 번들에서는 로컬 HTML을 로드한다. Windows 설치 파일 패키징과 설치 검증은 진행하지 않았다.

```mermaid
flowchart TB
    U["IT 관리자"] --> R
    subgraph LOCAL["전용 관리 PC · 단일 Electron 애플리케이션"]
        R["Renderer · React / Hook"]
        P["Preload · ContextBridge"]
        subgraph M["Main Process"]
            B["Bootstrap · Window"]
            G["IPC Wrapper · Sender Validator"]
            H["업무 Handler"]
            S["Service"]
            RE["Repository"]
            I["DB Infrastructure"]
            B --> G
            G --> H --> S --> RE --> I
        end
        SH["Shared · DTO / API 계약 / 채널 / 결과 타입"]
        R --> P --> G
        R -. 참조 .-> SH
        P -. 참조 .-> SH
        G -. 참조 .-> SH
        I --> D[("SQLite")]
    end
```

업무 Handler/Service/Repository는 목표 구조이며, DB 인프라는 Stage 03에서 구축하였다. 앱 조회 IPC 두 개와 Renderer 오류 보고 IPC를 구현하였다.

## 3. 아키텍처 결정

| 결정                                               | 요약                                               |
| -------------------------------------------------- | -------------------------------------------------- |
| [ADR-0001](adr/0001-architecture-selection.md)     | 기능 중심 계층형 Modular Monolith                  |
| [ADR-0002](adr/0002-error-handling-strategy.md)    | 내부 예외 + IPC 경계에서 ApiResult 변환            |
| [ADR-0003](adr/0003-electron-security-strategy.md) | Electron 보안 경계, URL Allowlist, IPC 발신자 검증 |
| [ADR-0004](adr/0004-logging-strategy.md)           | 공통 Logger, Renderer 오류 보고 및 Error Boundary  |

Main은 업무별 modules/{업무}/handlers, services, repositories, types 구조. Bootstrap, Window, IPC 등록, 공통 오류·보안 및 DB infrastructure를 분리한다. Preload는 업무별 API 파일 및 window.api 네임스페이스로 구성한다. Renderer는 기능별 Feature의 pages/components/hooks/types와 공통 UI를 관리한다. Shared는 업무별 계약과 중앙 IPC 규격을 분리하고 실행 환경에 의존하지 않는다.

## 4. 업무 모듈 경계

| 모듈        | 책임                                           |
| ----------- | ---------------------------------------------- |
| assets      | 자산 정보·부품 등록/수정/제거, 폐기, 이력 조회 |
| departments | 조직 계층 및 부서 등록/수정/삭제·비활성, 조회  |
| employees   | 직원 등록/수정, 소속, 퇴사, 조회               |
| assignments | 자산 지급/반납, 현재 현황 및 이력              |
| maintenance | 수리·점검 등 작업 이력                         |
| software    | 설치 소프트웨어 및 라이선스 통합 관리          |

지급·반납은 자산의 현재 상태와 지급 이력을 일관되게 변경해야 한다. 부품 교체 시 현재 정보와 유지보수 이력을 함께 관리한다. 퇴사는 물리 삭제와 구분하며 참조 이력 보존을 고려한다. 관계, 상태값, 트랜잭션 세부 기준은 DB 및 업무 설계 단계에서 확정한다.

## 5. 의존성 및 호출 규칙

| 참조 주체 / 대상 | Main | Preload | Renderer | Shared |
| ---------------- | ---- | ------- | -------- | ------ |
| Main             | 허용 | 금지    | 금지     | 허용   |
| Preload          | 금지 | 허용    | 금지     | 허용   |
| Renderer         | 금지 | 금지    | 허용     | 허용   |
| Shared           | 금지 | 금지    | 금지     | 허용   |

이는 소스 import 규칙이다. Preload 구현을 Renderer에 직접 import하지 않는다. Renderer는 window.api만 호출한다. Handler는 경계 입력 검증 및 Service 호출, Service는 업무 규칙 및 트랜잭션 조정, Repository는 데이터 접근을 담당한다. 업무 모듈 간 임의 Repository 접근과 순환 의존을 피한다. Path Alias는 각 프로세스에 맞게 @main, @preload, @renderer, @shared를 사용할 수 있으나 강제 보안 경계는 아니다.

## 6. 초기화 및 IPC 처리

```mermaid
flowchart TD
    A["index.ts · app.whenReady"] --> B["bootstrap"]
    B --> C["registerIpcHandlers · 한 번 등록"]
    B --> D["윈도우 이벤트 설정"]
    D --> E["createWindow"]
    E --> F["신뢰할 WebContents와 문서 URL 등록"]
    F --> G["loadURL 또는 loadFile"]
    A -->|activate · 창 없을 때| E
```

Stage 03에서는 DB 초기화 및 마이그레이션을 IPC 등록과 창 생성 전에 수행한다. 초기화 실패는 로그 기록 후 앱 종료로 처리한다. 창 재생성만으로 IPC를 중복 등록하지 않는다.

```mermaid
sequenceDiagram
    participant R as React Hook
    participant P as Preload
    participant W as IPC Wrapper
    participant V as Sender Validator
    participant H as Main Handler
    R->>P: window.api.app.getInfo()
    P->>W: invoke app:getInfo
    W->>V: isTrustedIpcSender(event)
    alt 발신자 불일치
        W-->>P: ApiFailure(FORBIDDEN)
    else 발신자 통과
        W->>H: 업무 콜백 호출
        alt 정상
            H-->>W: AppInfoResponse
            W-->>P: ApiSuccess
        else 예외
            H-->>W: AppError 또는 기타 예외
            W-->>P: ApiFailure
        end
    end
    P-->>R: ApiResult
    Note over R: 호출 자체 reject는 catch로 별도 처리
```

정상/실패 모두 success 리터럴 기반 유니온을 사용한다. 알려진 오류 코드는 INVALID_INPUT, NOT_FOUND, CONFLICT, FORBIDDEN, INTERNAL_ERROR. 예외 원본을 전달하지 않고 사용자 메시지와 내부 로그를 분리한다. Stage 04-01에서 Generic Tuple 기반 Rest Parameter 전달을 추가하였고, Logging Handler는 unknown 요청을 Type Guard로 런타임 검증한다. 범용 업무 Schema 검증은 후속 범위이다.

## 7. 보안 및 데이터 경계

BrowserWindow는 contextIsolation/sandbox/webSecurity를 활성화하고 nodeIntegration을 비활성화한다. Preload는 허용된 업무 API만 공개하고 우회 노출을 금지한다. 외부 링크는 HTTPS Origin Allowlist와 자격증명 차단, 새 창 deny 정책을 사용한다. Renderer의 새 Main Frame 문서 이동을 막고 CSP Meta 정책을 적용한다. Main의 IPC Validator는 사전 등록된 WebContents·Main Frame·문서 URL·HTTP(S) Origin을 확인한다. Hash 기반 같은 문서 이동은 허용한다. 상세 정책 및 미해결 항목은 ADR-0003을 참조한다.

영속 데이터는 절대로 Renderer에서 직접 접근하지 않는다. SQLite 파일 위치와 마이그레이션 및 무결성 기반은 Stage 03에서 구축하였다. 업무 트랜잭션·보존 및 백업/복구는 후속 범위이다. 로컬 실행 또는 sandbox 설정만으로 데이터 암호화나 사용자 접근 제어가 확보되는 것은 아니다.

## 8. Stage 02 최종 검토 및 검증

| 실습   | 결과                                                                                  |
| ------ | ------------------------------------------------------------------------------------- |
| 01~05  | 아키텍처 선정 및 프로세스별 목표 구조 확정                                            |
| 06~08  | Alias, IPC 공유 계약 및 초기 코드 분리 구현                                           |
| 09     | 정상/업무 예외/시스템 예외/IPC reject 처리 검증                                       |
| 10-A~C | 사용자 제출 tree/import 목록 검토, 타입 전용 import 개선, 역할 및 오류 흐름 이해 확인 |
| 10-D   | 기본 Electron 보안, 외부 링크, 페이지 이동, CSP, IPC 정상/거부 및 최종 복구 검증      |
| 10-E   | 본 문서 및 ADR, 연관 문서 갱신                                                        |
| 10-F   | 사용자 로컬 파일 반영 및 Git Commit 대기                                              |

코드 구조와 검증은 제출된 부분 코드, 명령 출력 및 사용자 완료 보고를 근거로 정리했다. 최종 소스 전체와 명령별 로그, Windows 설치 파일, 종합 보안 테스트를 직접 검증하지 않았다.

### 8.1. Stage 04-01 공통 로깅 기반

Main의 공통 Logger는 환경별 레벨(DEBUG/INFO), 동일 콘솔·파일 포맷, `userData/logs` 경로 및 5 MiB 로테이션 기준을 설정한다. Renderer에서는 전역 오류 이벤트 및 React Error Boundary가 `reportRendererError`를 호출하고 Preload → IPC Wrapper → Logging Handler를 거쳐 Main의 Renderer Scope에 기록한다. Renderer의 원본 예외/Stack Trace는 전송하지 않는다. 공통 로그와 업무 감사 이력은 별개이다. 상세 정책과 검증 범위는 [ADR-0004](adr/0004-logging-strategy.md)를 참조한다.

## 9. 후속 계획

1. Stage 03: 데이터 모델, SQLite/TypeORM 초기화 및 마이그레이션 기반 구축 완료.
2. Stage 04-01: 공통 로깅 및 Renderer 오류 처리 기반 구현 완료; 운영 검증 및 최종 빌드·커밋 대기.
3. 공통 UI/라우팅 및 업무별 입력 검증, 검색·조회, 실질적인 CRUD 기능을 점진적으로 추가.
4. 데이터의 로컬 보호, 로그 마스킹, 백업·복구, 자동화 테스트, 리다이렉트/하위 프레임·파일 프로토콜·배포 보안 강화.
5. 설치·운영 검증 및 사용자 인수인계 산출물 정리.

## 10. 변경 이력

| 버전   | 날짜       | 내용                                                                   |
| ------ | ---------- | ---------------------------------------------------------------------- |
| v1.0.0 | 2026-12-22 | Stage 02 기준선 작성                                                   |
| v1.1.0 | 2026-12-31 | Stage 03 DB 기반 및 Stage 04-01 로깅·인자 전달·Renderer 오류 처리 반영 |
