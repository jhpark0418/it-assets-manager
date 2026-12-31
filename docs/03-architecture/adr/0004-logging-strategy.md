# ADR-0004. 공통 로깅 및 Renderer 오류 처리 전략

| 항목      | 내용                                                                                                                                                                                    |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 프로젝트  | IT Assets Manager                                                                                                                                                                       |
| 상태      | Accepted (채택·개발 환경 구현 완료)                                                                                                                                                     |
| 결정일    | 2026-12-30                                                                                                                                                                              |
| 작성일    | 2026-12-31                                                                                                                                                                              |
| 버전      | v1.0.0                                                                                                                                                                                  |
| 관련 실습 | Stage 04 / 실습 04-01-A~D                                                                                                                                                               |
| 관련 문서 | [시스템 아키텍처](../architecture.md), [ADR-0002](0002-error-handling-strategy.md), [ADR-0003](0003-electron-security-strategy.md), [IPC 명세](../../05-interface/ipc-specification.md) |

## 1. 배경 및 목표

운영 PC에서 애플리케이션 오류가 발생했을 때 재현과 원인 추적이 가능하도록 Main 및 Renderer의 주요 오류를 로컬 파일에 남긴다. 콘솔 직접 호출을 공통 Logger로 전환하고 개발·운영 로그를 분리한다. 로그는 진단 목적이며 자산 지급·반납 등의 업무 감사 이력을 대체하지 않는다.

## 2. 대안 및 결정

| 대안         | 장점                                 | 고려 사항                              |
| ------------ | ------------------------------------ | -------------------------------------- |
| 직접 구현    | 외부 의존성 없음                     | 파일 관리·로테이션·출력 기능 직접 구현 |
| electron-log | Electron 환경 및 파일/콘솔 출력 지원 | 라이브러리 설정과 버전 관리 필요       |
| Winston      | 범용 Node.js 로깅 유연성             | Electron 프로세스 경계 통합 별도 설계  |

B안인 electron-log를 채택하였다. 현재 설치 버전은 5.5.0이다. Renderer 오류는 라이브러리의 자동 IPC 연동 대신 기존 Preload API, 명시적 IPC Channel, 발신자 검증 및 런타임 입력 검증을 재사용한다.

## 3. 구현 정책

| 항목        | 정책                                                                                                         |
| ----------- | ------------------------------------------------------------------------------------------------------------ |
| Main Logger | `src/main/common/logging/logger.ts`의 공통 인스턴스                                                          |
| 환경 판별   | `@electron-toolkit/utils`의 `is.dev`                                                                         |
| 개발        | debug: error, warn, info, verbose, debug 기록; silly 제외                                                    |
| 운영        | info: error, warn, info 기록                                                                                 |
| 출력 대상   | Console 및 File 동일 레벨·포맷                                                                               |
| 출력 형식   | `[{y}-{m}-{d} {h}:{i}:{s}.{ms}] [{level}]{scope} {text}`                                                     |
| 로그 위치   | `app.getPath('userData')/logs/`                                                                              |
| 파일명      | 개발 `main-dev.log`, 운영 `main.log`                                                                         |
| 로테이션    | `maxSize = 5 * 1024 * 1024` (5 MiB 기준), 기본 archive 기능으로 환경별 이전 파일 1개 (`*.old.log`) 보관 시도 |
| Scope       | Bootstrap, Database, ErrorHandler, Security, Window, Renderer                                                |

로테이션 기준은 엄격한 파일 크기 상한이 아니며 기존 파일 이동 실패 시 라이브러리의 기본 대체 처리에 따른다. 일자별 보관 및 별도 장기 보존 정책은 적용하지 않는다.

## 4. Renderer 오류 기록

```mermaid
flowchart TD
    A[window error] --> R[reportRendererError]
    B[unhandledrejection] --> R
    C[React ErrorBoundary] --> R
    R --> P[Preload loggingApi]
    P --> I[logging:reportError]
    I --> V[withIpcHandler / Sender 검증]
    V --> H[Type Guard / 허용 값 검증]
    H --> L[Main Logger / Renderer Scope]
    L --> F[Console / Log File]
```

- 발생 위치: `WINDOW_ERROR`, `UNHANDLED_REJECTION`, `REACT_ERROR_BOUNDARY`.
- 오류 유형: `Error`, `TypeError`, `ReferenceError`, `RangeError`, `SyntaxError`, `UnknownError`. 분류가 불가능하면 `UnknownError`로 기록한다.
- `window.api.logging.reportError(request)`는 `Promise<ApiResult<void>>`를 반환한다. 성공은 Handler가 완료되었음을 의미하며 파일 기록의 영속성을 별도 보증하는 것은 아니다.
- 전역 이벤트는 React 렌더링 전에 등록하고 HMR dispose 시 해제한다. Error Boundary는 App 하위 컴포넌트의 렌더링 오류에 대체 화면을 표시한다.
- 로깅 IPC 실패 시 Renderer는 고정 경고 메시지만 콘솔에 남겨 오류 보고의 재귀 호출을 피한다. 처리된 예외나 모든 종류의 런타임/프로세스 종료를 자동 포착하지 않는다.

## 5. 보안 및 민감정보

- Renderer는 파일 시스템·임의 IPC 채널에 직접 접근하지 않는다. 기존 Sandbox, contextIsolation 및 Sender 검증 정책을 유지한다.
- Main은 IPC 데이터를 unknown으로 받아 허용된 두 필드의 값만 검증·기록한다. 원본 오류 메시지, stack trace, 전체 요청 객체는 기록하지 않는다.
- 외부 URL 및 IPC 보안 검증 오류는 고정 메시지를 사용한다. 비밀번호, 제품 키, 인증정보, 개인정보, 요청 원본 및 SQL 파라미터를 업무 로그로 남기지 않는다.
- 현재 Main의 일반 예외 처리 및 일부 생명주기 로그에는 원본 오류 객체가 전달된다. 실제 업무 데이터 처리 도입 전에 마스킹 또는 안전한 오류 요약 정책을 추가해야 한다. 로그 파일의 접근 권한 및 보존·폐기 정책도 운영 환경에서 검증한다.

## 6. 검증 결과

| 항목                                     | 결과                                             |
| ---------------------------------------- | ------------------------------------------------ |
| 개발 환경 Console/File 및 DEBUG 필터     | 사용자 실행 출력 확인 (verbose 포함, silly 제외) |
| 개발용 파일 분리 및 출력 형식            | 구현 확인, 사용자 단계 완료 보고                 |
| 정상/비정상 Logging IPC 요청             | 사용자 정상 동작 보고                            |
| 전역 error 및 unhandledrejection         | 사용자 예상대로 동작 보고                        |
| React Error Boundary 및 임시 테스트 제거 | 사용자 완료 보고, 최종 소스 확인                 |
| Node 및 Web TypeScript 검사              | 직접 실행, 종료 코드 0                           |
| ESLint                                   | 직접 실행(별도 임시 cache 경로), 종료 코드 0     |
| 운영 INFO 레벨 및 실제 설치 실행         | 미검증                                           |
| 5 MiB 로테이션 실측                      | 미검증                                           |
| Stage 04-01 최종 빌드 및 Git 커밋        | 미검증/미반영                                    |

## 7. 후속 과제

- 공통 Schema 기반 입력 검증 도입 및 로깅 Type Guard 재검토 (04-02).
- 민감정보 마스킹·안전한 오류 식별 정보, 반복 보고 제한·중복 이벤트 처리 및 자동화 테스트.
- 로그 파일 쓰기 실패, 로테이션, 디스크 사용량 및 실제 패키징된 운영 환경 검증.
- 화면별 Error Boundary 및 복구 UI 개선.
