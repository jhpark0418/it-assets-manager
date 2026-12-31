# IT Assets Manager — IPC 인터페이스 명세서

| 항목        | 내용                                                                                                                                                                                                                                                                                                                                       |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 문서 ID     | IFC-001                                                                                                                                                                                                                                                                                                                                    |
| 버전        | v0.5.0                                                                                                                                                                                                                                                                                                                                     |
| 작성일      | 2026-12-18                                                                                                                                                                                                                                                                                                                                 |
| 최종 갱신일 | 2026-12-31                                                                                                                                                                                                                                                                                                                                 |
| 상태        | Stage 04-01 기준선 (앱 조회/Renderer 오류 보고, 업무 API 추가 예정)                                                                                                                                                                                                                                                                        |
| 관련 실습   | Stage 02 / 실습 07-A~F, 08-A~F, 09, 10; Stage 04 / 실습 04-01                                                                                                                                                                                                                                                                              |
| 관련 문서   | [프로젝트 구조 설계서](../03-architecture/project-structure.md), [ADR-0001](../03-architecture/adr/0001-architecture-selection.md), [ADR-0002](../03-architecture/adr/0002-error-handling-strategy.md), [ADR-0003](../03-architecture/adr/0003-electron-security-strategy.md), [ADR-0004](../03-architecture/adr/0004-logging-strategy.md) |

## 1. 목적 및 범위

본 문서는 Renderer, Preload, Main 사이의 IPC 채널 및 공개 API 계약을 일관되게 관리하기 위한 규칙과 현재 구현된 인터페이스를 정의한다.

현재 앱 버전 및 앱 정보 조회 API 두 개와 Renderer 오류 보고 API 한 개를 기록한다. 자산, 부서, 직원, 지급·반납, 유지보수, 소프트웨어의 실제 업무 API는 상세 기능 설계 단계에서 추가한다. 공통 성공·실패 응답 형식 및 오류 코드 정책은 Stage 02 / 실습 09에서 확정하였다.

## 2. 통신 구조

```mermaid
sequenceDiagram
    participant R as Renderer
    participant P as Preload appApi
    participant M as Main IPC Handler
    R->>P: window.api.app.getInfo()
    P->>M: invoke app:getInfo
    M-->>P: ApiResult<AppInfoResponse>
    P-->>R: Promise resolves to ApiResult<AppInfoResponse>
```

Renderer의 useAppInfo Hook은 화면에서 사용하는 공개 window.api 객체를 호출하며, Preload는 미리 정의한 채널을 통해 요청을 전달한다. Main은 요청 처리, 최종 업무 검증 및 데이터 접근을 책임진다.

## 3. 명명 및 정의 규칙

| 대상              | 규칙                               | 예시                     |
| ----------------- | ---------------------------------- | ------------------------ |
| IPC 채널          | `{namespace}:{action}`             | app:getInfo              |
| Namespace         | 소문자 업무 모듈명                 | assets                   |
| Action            | camelCase                          | getVersion, getById      |
| 중앙 상수 객체    | SCREAMING_SNAKE_CASE               | IPC_CHANNELS             |
| 채널 그룹 및 속성 | SCREAMING_SNAKE_CASE               | APP.GET_INFO             |
| 공개 API          | window.api.{namespace}.{action}    | window.api.app.getInfo() |
| 요청·응답 DTO     | PascalCase + Request 또는 Response | AppInfoResponse          |
| 업무별 API 계약   | PascalCase + API                   | AppAPI                   |
| 최상위 API 계약   | API                                | Window.api: API          |

IPC 채널값은 Shared의 중앙 상수 객체 한 곳에서 정의한다. Main과 Preload는 동일한 그룹화 상수를 참조하며 문자열을 중복 하드코딩하지 않는다. `as const`는 문자열 리터럴 타입 및 읽기 전용 타입 추론을 지원하지만 객체를 런타임에 동결하는 것은 아니다.

객체형 DTO 및 API 계약은 interface를 기본으로 하고, 유니온 및 상태 코드 타입은 type을 권장한다. 타입 참조 전용 import는 import type을 사용한다.

## 4. 적용 파일

| 경로                                             | 책임                                      |
| ------------------------------------------------ | ----------------------------------------- |
| src/shared/constants/app.constants.ts            | APP_NAME 상수                             |
| src/shared/dtos/app-info.dto.ts                  | 애플리케이션 수준 응답 DTO                |
| src/shared/ipc/channels.ts                       | 중앙 채널 정의                            |
| src/shared/ipc/ipc.types.ts                      | ApiSuccess, ApiFailure, ApiResult         |
| src/shared/ipc/ipc-result.ts                     | success, failure 생성 함수                |
| src/shared/errors/error-codes.ts                 | ERROR_CODES, ErrorCode                    |
| src/shared/errors/error.types.ts                 | ApiError                                  |
| src/main/common/errors/app.error.ts              | 업무 예외                                 |
| src/main/common/errors/error-handler.ts          | 예외 변환                                 |
| src/main/ipc/wrappers/ipc-handler.wrapper.ts     | 공통 응답·예외 처리 및 발신자 검증        |
| src/main/common/security/ipc-sender.validator.ts | WebContents 등록과 Sender Frame·문서 검증 |
| src/main/windows/main-window.ts                  | 의도한 문서 URL을 로딩 전에 등록          |
| src/shared/ipc/contracts/app.api.contract.ts     | AppAPI 계약                               |
| src/shared/ipc/api.contract.ts                   | 전체 API 계약 집계                        |
| src/main/index.ts                                | Electron 생명주기 및 bootstrap 호출       |
| src/main/bootstrap/bootstrap.ts                  | 초기화 및 IPC 중앙 등록 호출              |
| src/main/ipc/register-handlers.ts                | 전체 IPC Handler 등록 통합                |
| src/main/ipc/handlers/app.handler.ts             | 앱 버전 및 앱 정보 Handler 등록           |
| src/preload/apis/app.api.ts                      | 앱 조회 IPC 호출 구현                     |
| src/preload/index.ts                             | API 객체 통합 및 contextBridge 노출       |
| src/preload/index.d.ts                           | Window.api 전역 타입                      |
| src/renderer/src/hooks/useAppInfo.ts             | getInfo 호출 및 React 상태 관리           |
| src/renderer/src/App.tsx                         | Hook 반환값에 따른 UI 표시                |

실습 02-08에서 Main의 Handler를 분리하고 중앙 등록 함수와 bootstrap을 연결하였다. 실습 02-09에서는 채널명과 API 메서드명을 유지하고 응답 계약을 ApiResult로 변경하였다. 앱 수준 DTO는 shared/dtos/에, 앱 수준 계약은 shared/ipc/contracts/에 배치한다. 업무 전용 DTO 및 계약은 shared/modules/{업무}/ 하위에 배치한다.

## 5. 구현된 IPC 채널 목록

| ID          | 상수                              | 채널명              | 공개 API                                | 요청 인자            | 응답 타입                           | 상태                     |
| ----------- | --------------------------------- | ------------------- | --------------------------------------- | -------------------- | ----------------------------------- | ------------------------ |
| IPC-APP-001 | IPC_CHANNELS.APP.GET_VERSION      | app:getVersion      | window.api.app.getVersion()             | 없음                 | Promise<ApiResult<string>>          | 구현 및 사용자 검증 완료 |
| IPC-APP-002 | IPC_CHANNELS.APP.GET_INFO         | app:getInfo         | window.api.app.getInfo()                | 없음                 | Promise<ApiResult<AppInfoResponse>> | 구현 및 사용자 검증 완료 |
| IPC-LOG-001 | IPC_CHANNELS.LOGGING.REPORT_ERROR | logging:reportError | window.api.logging.reportError(request) | RendererErrorRequest | Promise<ApiResult<void>>            | 구현 및 사용자 검증 완료 |

세 채널 모두 요청-응답 방식(ipcRenderer.invoke 및 ipcMain.handle)을 사용한다. Main은 동기적으로 값을 반환할 수 있지만, Renderer에서 호출하는 API는 Promise로 응답한다.

### 5.1. IPC-APP-001 앱 버전 조회

- 목적: 현재 실행 중인 애플리케이션의 버전 확인
- 요청 파라미터: 없음
- Main 처리: app.getVersion() 결과 반환
- 성공 데이터 타입: string (공개 API에서는 Promise<ApiResult<string>>)
- 데이터 변경: 없음

호출 예시:

```typescript
const result = await window.api.app.getVersion()
if (result.success) console.log(result.data)
```

성공 응답 예시: `{ "success": true, "data": "1.0.0" }`. 실제 버전은 실행 앱에 따라 달라진다.

### 5.2. IPC-APP-002 앱 정보 조회

- 목적: 앱 이름 및 버전 조회
- 요청 파라미터: 없음 (별도 Request DTO 불필요)
- Main 처리: APP_NAME 및 app.getVersion()을 AppInfoResponse 객체로 반환
- 성공 데이터 타입: AppInfoResponse (공개 API에서는 Promise<ApiResult<AppInfoResponse>>)
- 데이터 변경: 없음

| 응답 필드 | 타입   | 필수 | 설명                                    |
| --------- | ------ | ---- | --------------------------------------- |
| name      | string | O    | Shared의 APP_NAME 상수로 정의한 앱 이름 |
| version   | string | O    | 현재 실행 애플리케이션의 버전           |

호출 예시:

```typescript
const result = await window.api.app.getInfo()
if (result.success) console.log(result.data)
```

응답 예시:

```json
{
  "success": true,
  "data": {
    "name": "IT Assets Manager",
    "version": "1.0.0"
  }
}
```

### 5.3. IPC-LOG-001 Renderer 오류 보고

- 목적: Renderer에서 분류된 오류를 Main의 Renderer Scope로 기록한다.
- 요청: RendererErrorRequest 객체 1개; Main Handler의 수신 타입은 unknown이다.
- 성공: `ApiResult<void>` (`{ success: true, data: undefined }`); 반환 데이터는 없으며 로그 파일의 영속성을 별도로 보증하지 않는다.
- 실패: 미등록/불허 발신자는 `FORBIDDEN`, 유효하지 않은 요청은 `INVALID_INPUT` 및 `잘못된 오류 보고 요청입니다.`; 예상하지 못한 예외는 `INTERNAL_ERROR`.
- 데이터 변경: 로그 기록만 수행하며 업무 DB를 변경하지 않는다.

| 필드      | 필수 | 허용값                                                                  |
| --------- | ---- | ----------------------------------------------------------------------- |
| source    | O    | WINDOW_ERROR, UNHANDLED_REJECTION, REACT_ERROR_BOUNDARY                 |
| errorType | O    | Error, TypeError, ReferenceError, RangeError, SyntaxError, UnknownError |

```typescript
const result = await window.api.logging.reportError({
  source: 'WINDOW_ERROR',
  errorType: 'TypeError'
})
```

기록 예시: `[error] (Renderer) WINDOW_ERROR: TypeError`. 원본 메시지, Stack Trace 및 추가 요청 속성은 기록하지 않는다. Type Guard는 객체이며 두 필드가 허용 값인지 확인한다(추가 속성은 거부하지 않으나 로그에 사용하지 않음).

## 6. 통신 계약

### 6.1. 중앙 채널 상수

```typescript
export const IPC_CHANNELS = {
  APP: {
    GET_VERSION: 'app:getVersion',
    GET_INFO: 'app:getInfo'
  },
  LOGGING: {
    REPORT_ERROR: 'logging:reportError'
  }
} as const
```

### 6.2. 응답 DTO

```typescript
export interface AppInfoResponse {
  name: string
  version: string
}
```

### 6.3. 업무별 API 계약

```typescript
import type { AppInfoResponse } from '@shared/dtos/app-info.dto'
import type { ApiResult } from '../ipc.types'

export interface AppAPI {
  getVersion(): Promise<ApiResult<string>>
  getInfo(): Promise<ApiResult<AppInfoResponse>>
}
```

로깅 API 계약은 `shared/ipc/contracts/logging.api.contract.ts`에 정의한다.

```typescript
export interface LoggingAPI {
  reportError(errorRequest: RendererErrorRequest): Promise<ApiResult<void>>
}
```

`RendererErrorRequest` 및 허용 값 배열은 `shared/dtos/renderer-error.dto.ts`에 정의하며 5.3절의 필드 및 값과 동일하다.

### 6.4. 전체 API 계약

```typescript
import type { AppAPI } from './contracts/app.api.contract'
import type { LoggingAPI } from './contracts/logging.api.contract'

export interface API {
  app: AppAPI
  logging: LoggingAPI
}
```

업무 모듈 API를 추가할 때 각 계약을 독립적으로 정의하고 최상위 API에 네임스페이스를 추가한다. 구현되지 않은 업무 메서드는 미리 공개하지 않는다.

### 6.5. Preload API 구현 및 전역 타입 연결

Preload의 appApi 객체는 AppAPI 타입을 적용한다. 각 메서드는 해당 IPC 채널 상수를 참조하는 invoke 호출로 구현한다. 최상위 API 객체는 다음과 같이 실제 네임스페이스를 구성한다.

```typescript
const api: API = {
  app: appApi,
  logging: loggingApi
}
```

contextBridge를 통한 실제 API 노출과 Window.api 전역 타입 선언이 동일한 API 계약을 따르도록 한다.

```typescript
import type { API } from '@shared/ipc/api.contract'

export {}

declare global {
  interface Window {
    api: API
  }
}
```

전역 선언 파일은 런타임 객체를 생성하지 않는다. 기존 평면형 API의 호출 방식에서 변경한 결과, app 네임스페이스를 실제 객체에 넣지 않으면 undefined 오류가 발생한다. 이 오류는 최상위 객체를 API 타입으로 선언하고 { app: appApi } 구조로 수정하여 해결하였다(사용자 보고 기준).

### 6.6. 공통 응답 및 오류 계약

```typescript
export interface ApiSuccess<T> {
  success: true
  data: T
}

export interface ApiFailure {
  success: false
  error: ApiError
}

export type ApiResult<T> = ApiSuccess<T> | ApiFailure

export interface ApiError {
  code: ErrorCode
  message: string
}
```

위 타입은 설명을 위해 합쳐서 표시하였다. 실제 파일은 4절의 구조로 분리한다. success 리터럴로 분기하면 TypeScript가 data 또는 error의 사용 범위를 좁힐 수 있다.

| 오류 코드      | 의미                                  |
| -------------- | ------------------------------------- |
| INVALID_INPUT  | 입력값 또는 요청 형식이 유효하지 않음 |
| NOT_FOUND      | 요청한 데이터가 없음                  |
| CONFLICT       | 현재 상태 또는 기존 데이터와 충돌     |
| FORBIDDEN      | IPC 발신자 검증 실패에 따른 접근 거부 |
| INTERNAL_ERROR | 예상하지 못한 내부 오류               |

오류 코드는 ERROR_CODES 상수에서 타입을 파생한다. 업무 예외는 AppError(code, message)로 표현하며 false 결과를 반환한다. 예상하지 못한 내부 예외는 Main에서 로그를 남기고 다음 실패 객체로 변환한다.

```json
{
  "success": false,
  "error": {
    "code": "INTERNAL_ERROR",
    "message": "시스템 오류가 발생했습니다."
  }
}
```

### 6.7. Handler 및 Renderer 처리 규칙

- Main의 withIpcHandler는 IpcMainInvokeEvent를 전달받아 isTrustedIpcSender(event)를 먼저 검증한다. 실패하면 FORBIDDEN을 직접 반환하고 콜백을 실행하지 않는다. 성공 시 Generic Tuple Rest Parameter의 인자를 `handler(...args)`에 전달하고 T 또는 Promise<T>를 await하여 success(data)로 변환하며, catch에서 handleError(error)를 호출한다.
- AppError는 오류 코드 및 사용자에게 제공 가능한 메시지로 변환한다. 원본 예외·스택·민감 정보를 IPC 응답에 포함하지 않는다.
- 일반 오류는 공통 Logger의 ErrorHandler Scope로 기록하고 INTERNAL_ERROR 실패 객체를 반환한다.
- Preload의 invoke는 결과를 그대로 전달한다. IPC 통신 실패 등으로 reject된 경우 ApiFailure가 반환된 것은 아니다.
- Renderer Hook은 초기 data=null, isLoading=true, error=null 상태를 관리하고 성공·실패 객체를 분기한다. Promise reject는 catch로 처리하여 'IPC 통신 오류가 발생했습니다.'를 표시하며 finally에서 isLoading을 false로 변경한다.

```mermaid
flowchart TD
  R["Renderer Hook"] --> P["Preload invoke"]
  P --> W["Main withIpcHandler"]
  W --> V{"Sender 검증"}
  V -->|통과| C["업무 콜백"]
  V -->|거부| F
  C -->|정상| S["success(data)"]
  C -->|예외| E["handleError"]
  E --> F["failure(code, message)"]
  S --> D["Renderer: success 분기"]
  F --> D
  P -. "IPC reject" .-> X["Renderer: catch"]
```

Wrapper는 `<T, Args extends unknown[]>`로 반환값과 콜백 인자를 추론한다. 정적 타입은 실제 IPC 경계의 값 검증을 대체하지 않으며, Logging Handler는 unknown을 수신하여 Type Guard로 검증한다. 범용 Schema 검증 전략은 후속 단계에서 설계한다.

### 6.8. 발신자 검증 실패 응답

```json
{
  "success": false,
  "error": {
    "code": "FORBIDDEN",
    "message": "허용되지 않은 접근입니다."
  }
}
```

신뢰 대상은 Main에서 화면 로딩 전에 등록한다. 등록 WebContents, Main Frame, Hash를 제외한 전체 문서 URL, HTTP(S)의 실제 Origin을 검증한다. file:은 앞선 조건을 통과한 경우에만 허용한다. 그 외 프로토콜 및 검증 예외는 거부한다. 공개 API 및 성공 DTO는 변경하지 않는다. 상세 정책은 [ADR-0003](../03-architecture/adr/0003-electron-security-strategy.md)을 참조한다.

## 7. 타입 안전성과 보안

- Main Handler의 응답 타입을 명시하여 반환 코드의 구조를 정적으로 검사한다.
- Preload API 객체 및 통합 객체의 타입을 명시하고 Renderer 전역 타입을 동일 계약으로 연결한다.
- ipcRenderer.invoke의 반환 타입이 Promise<any>인 경우, 인터페이스 선언만으로 채널과 실제 응답 사이의 타입 일치가 완전히 보장되지 않는다.
- TypeScript 타입은 실제 런타임 값을 검증하지 않는다. 실습 02-10에서 발신자 검증을 추가하였으며, 업무 API 입력값 검증 및 필요 시 응답 검증은 후속 범위이다.
- Renderer에는 허용된 업무 API만 공개하며 ipcRenderer 자체, 임의 채널 호출 기능 및 Electron 이벤트 객체를 직접 노출하지 않는다.
- 실습 02-09에서 공통 응답 및 오류 코드 규칙을 확정하였다. 두 조회 API 및 오류 보고 API는 ApiResult<T>를 반환하며 원본 예외를 직접 전송하지 않는다.

## 8. 리팩토링 적용 및 검증 결과

### 8.1. 등록 및 호출 흐름

- 앱 준비 완료 후 index.ts가 bootstrap을 호출한다.
- bootstrap은 registerIpcHandlers를 통해 registerAppHandlers 및 registerLoggingHandlers를 한 번 호출한다.
- app.handler.ts가 두 앱 조회 채널을 등록한다.
- 윈도우 재생성 시 Handler를 반복 등록하지 않는다.
- App.tsx는 useAppInfo의 data, isLoading, error를 통해 상태별 UI를 표시한다. Hook은 공개 API의 getInfo를 호출하고 성공·실패 객체와 IPC reject를 처리한다.
- 채널명 및 메서드명은 유지하며 02-09부터 응답을 ApiResult로 통일한다.

### 8.2. 실습 02-07~08 검증 결과 (당시 직접 반환 계약)

| 검증 항목                              | 기대 결과                      | 결과                    |
| -------------------------------------- | ------------------------------ | ----------------------- |
| getVersion() 호출                      | 앱 버전 문자열 반환            | 정상 (사용자 보고)      |
| getInfo() 호출                         | name, version 객체 반환        | 정상 (사용자 보고)      |
| 없는 메서드 getName() 호출             | TypeScript 오류                | 확인 완료 (사용자 보고) |
| 버전 문자열을 number에 할당            | TypeScript 오류                | 확인 완료 (사용자 보고) |
| 응답의 없는 author 속성 접근           | TypeScript 오류                | 확인 완료 (사용자 보고) |
| 임시 테스트 코드 제거                  | 정상 코드 복원                 | 완료 (사용자 보고)      |
| npm run typecheck                      | 정상 종료                      | 완료 (사용자 보고)      |
| npm run dev                            | 앱 정상 실행                   | 완료 (사용자 보고)      |
| 중앙 등록 및 Bootstrap 분리 후 앱 조회 | 기존 계약 유지                 | 정상 (사용자 보고)      |
| useAppInfo 조회 및 앱 정보 표시        | 화면 정상 표시                 | 정상 (사용자 보고)      |
| npm run lint                           | 오류 없음                      | 완료 (사용자 보고)      |
| npx electron-vite build                | 프로덕션 번들 생성             | 완료 (사용자 보고)      |
| npm run start                          | 빌드 결과 실행 및 앱 정보 표시 | 정상 (사용자 보고)      |

### 8.3. 실습 02-09 공통 응답 검증

| 검증 항목                | 기대 결과                                    | 결과                |
| ------------------------ | -------------------------------------------- | ------------------- |
| 정상 호출                | success: true 및 data                        | 정상 (사용자 보고)  |
| 임시 AppError(NOT_FOUND) | success: false 및 지정 코드·메시지           | 정상 (사용자 보고)  |
| 임시 일반 Error          | Main 로그 및 INTERNAL_ERROR, 일반 오류 표시  | 정상 (사용자 보고)  |
| GET_INFO 등록 일시 제거  | Promise reject, Hook catch 및 통신 오류 표시 | 정상 (사용자 보고)  |
| 정상 코드 복구           | 두 API 정상 동작 및 UI 복구                  | 정상 동작 확인 보고 |

위 결과는 사용자 로컬 실행 환경에서 검증을 완료했다는 보고를 기준으로 기록했다. 최종 수정 파일 전문, 개별 로그 및 실제 출력 파일은 직접 확인하지 않았다. Windows 설치 파일과 실제 배포 환경 검증은 별도 범위이다.

### 8.4. 실습 02-10 발신자 검증

| 시나리오                           | 기대 결과      | 결과                    |
| ---------------------------------- | -------------- | ----------------------- |
| 등록된 개발 환경 Main Frame        | 정상 ApiResult | 정상 확인 보고          |
| 등록된 프로덕션 Preview Main Frame | 정상 ApiResult | 정상 확인 보고          |
| 신뢰 등록 일시 누락                | FORBIDDEN      | 검증 완료 보고          |
| 등록 URL과 실제 문서 불일치        | FORBIDDEN      | 검증 완료 보고          |
| 등록 복구 및 Hash 변경             | 정상 호출      | 전체 시나리오 완료 보고 |

개별 테스트 실행 로그는 직접 확인하지 않았다. 발신자 검증은 업무 입력·권한 검증을 대체하지 않는다.

### 8.5. 실습 04-01 로깅 및 IPC 인자 전달 검증

| 추가 파일                                          | 책임                           |
| -------------------------------------------------- | ------------------------------ |
| `src/shared/dtos/renderer-error.dto.ts`            | 허용 값 및 요청 DTO            |
| `src/shared/ipc/contracts/logging.api.contract.ts` | LoggingAPI 계약                |
| `src/main/ipc/handlers/logging.handler.ts`         | 요청 검증 및 오류 보고 Handler |
| `src/preload/apis/logging.api.ts`                  | REPORT_ERROR invoke            |

| 검증 항목                                         | 결과                  |
| ------------------------------------------------- | --------------------- |
| 정상 오류 보고 및 파일 기록                       | 사용자 정상 동작 보고 |
| 잘못된 source 및 INVALID_INPUT 응답               | 사용자 정상 동작 보고 |
| 전역 JavaScript 오류·미처리 Promise 및 React 오류 | 사용자 완료 보고      |
| Node/Web 타입 검사 및 ESLint                      | 직접 실행 종료 코드 0 |
| 실제 운영 빌드, 로테이션 및 설치 실행             | 미검증                |

Renderer는 오류 보고 호출 자체가 실패하거나 ApiFailure이면 고정 경고 메시지를 Console에 남긴다. 원본 오류 메시지 및 전체 요청 객체를 전달하지 않는다. 상세 정책은 ADR-0004를 참조한다.

## 9. 후속 설계

- 업무 모듈별 IPC 인터페이스 및 요청·응답 필드
- 페이지네이션·검색·정렬 요청 규격
- 런타임 검증 및 채널·타입 매핑 추가 전략
- 업무별 추가 오류 코드와 메시지 정책, 오류 로그 및 자동화 테스트
- 이벤트 기반 IPC가 필요한 경우 구독·해제 계약
- 업무 API 테스트 및 Windows 설치·배포 환경에서의 IPC 검증

## 10. 변경 이력

| 버전   | 날짜       | 변경 내용                                                                                         |
| ------ | ---------- | ------------------------------------------------------------------------------------------------- |
| v0.1.0 | 2026-12-18 | IPC 명명 규칙 및 앱 조회 API 두 개, DTO·계약·검증 결과 기록                                       |
| v0.2.0 | 2026-12-21 | Main 중앙 등록·Bootstrap 및 Renderer Hook 적용, 변경 없는 IPC 계약과 리팩토링·빌드 검증 결과 기록 |
| v0.3.0 | 2026-12-21 | ApiResult 공통 응답, 오류 코드, wrapper, Hook 처리 및 오류 시나리오 검증 반영                     |
| v0.4.0 | 2026-12-22 | FORBIDDEN 및 IPC Sender 검증·테스트 결과 반영                                                     |
| v0.5.0 | 2026-12-31 | Logging IPC, Generic Tuple 인자 전달 및 요청 검증 반영                                            |
