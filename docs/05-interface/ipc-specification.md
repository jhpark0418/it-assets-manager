# IT Assets Manager — IPC 인터페이스 명세서

| 항목 | 내용 |
|---|---|
| 문서 ID | IFC-001 |
| 버전 | v0.2.0 |
| 작성일 | 2026-12-18 |
| 최종 갱신일 | 2026-12-21 |
| 상태 | Draft (기본 앱 조회 API 구현 및 검증 완료) |
| 관련 실습 | Stage 02 / 실습 07-A~F, 08-A~F |
| 관련 문서 | [프로젝트 구조 설계서](../03-architecture/project-structure.md), [ADR-0001](../03-architecture/adr/0001-architecture-selection.md) |

## 1. 목적 및 범위

본 문서는 Renderer, Preload, Main 사이의 IPC 채널 및 공개 API 계약을 일관되게 관리하기 위한 규칙과 현재 구현된 인터페이스를 정의한다.

초기 버전에서는 앱 버전 및 앱 정보 조회 API 두 개를 기록한다. 자산, 부서, 직원, 지급·반납, 유지보수, 소프트웨어의 실제 업무 API는 상세 기능 설계 단계에서 추가한다. 공통 성공·실패 응답 형식과 오류 코드 정책은 Stage 02 / 실습 09에서 별도로 결정한다.

## 2. 통신 구조

```mermaid
sequenceDiagram
    participant R as Renderer
    participant P as Preload appApi
    participant M as Main IPC Handler
    R->>P: window.api.app.getInfo()
    P->>M: invoke app:getInfo
    M-->>P: AppInfoResponse
    P-->>R: Promise resolves to AppInfoResponse
```

Renderer의 useAppInfo Hook은 화면에서 사용하는 공개 window.api 객체를 호출하며, Preload는 미리 정의한 채널을 통해 요청을 전달한다. Main은 요청 처리, 최종 업무 검증 및 데이터 접근을 책임진다.

## 3. 명명 및 정의 규칙

| 대상 | 규칙 | 예시 |
|---|---|---|
| IPC 채널 | `{namespace}:{action}` | app:getInfo |
| Namespace | 소문자 업무 모듈명 | assets |
| Action | camelCase | getVersion, getById |
| 중앙 상수 객체 | SCREAMING_SNAKE_CASE | IPC_CHANNELS |
| 채널 그룹 및 속성 | SCREAMING_SNAKE_CASE | APP.GET_INFO |
| 공개 API | window.api.{namespace}.{action} | window.api.app.getInfo() |
| 요청·응답 DTO | PascalCase + Request 또는 Response | AppInfoResponse |
| 업무별 API 계약 | PascalCase + API | AppAPI |
| 최상위 API 계약 | API | Window.api: API |

IPC 채널값은 Shared의 중앙 상수 객체 한 곳에서 정의한다. Main과 Preload는 동일한 그룹화 상수를 참조하며 문자열을 중복 하드코딩하지 않는다. `as const`는 문자열 리터럴 타입 및 읽기 전용 타입 추론을 지원하지만 객체를 런타임에 동결하는 것은 아니다.

객체형 DTO 및 API 계약은 interface를 기본으로 하고, 유니온 및 상태 코드 타입은 type을 권장한다. 타입 참조 전용 import는 import type을 사용한다.

## 4. 적용 파일

| 경로 | 책임 |
|---|---|
| src/shared/constants/app.constants.ts | APP_NAME 상수 |
| src/shared/dtos/app-info.dto.ts | 애플리케이션 수준 응답 DTO |
| src/shared/ipc/channels.ts | 중앙 채널 정의 |
| src/shared/ipc/contracts/app.api.contract.ts | AppAPI 계약 |
| src/shared/ipc/api.contract.ts | 전체 API 계약 집계 |
| src/main/index.ts | Electron 생명주기 및 bootstrap 호출 |
| src/main/bootstrap/bootstrap.ts | 초기화 및 IPC 중앙 등록 호출 |
| src/main/ipc/register-handlers.ts | 전체 IPC Handler 등록 통합 |
| src/main/ipc/handlers/app.handler.ts | 앱 버전 및 앱 정보 Handler 등록 |
| src/preload/apis/app.api.ts | 앱 조회 IPC 호출 구현 |
| src/preload/index.ts | API 객체 통합 및 contextBridge 노출 |
| src/preload/index.d.ts | Window.api 전역 타입 |
| src/renderer/src/hooks/useAppInfo.ts | getInfo 호출 및 React 상태 관리 |
| src/renderer/src/App.tsx | Hook 반환값에 따른 UI 표시 |

실습 02-08에서 Main의 Handler를 분리하고 중앙 등록 함수와 bootstrap을 연결하였다. 두 채널의 공개 API, 채널명, 요청·응답 계약에는 변경이 없다. 앱 수준 DTO는 shared/dtos/에, 앱 수준 계약은 shared/ipc/contracts/에 배치한다. 업무 전용 DTO 및 계약은 shared/modules/{업무}/ 하위에 배치한다.

## 5. 구현된 IPC 채널 목록

| ID | 상수 | 채널명 | 공개 API | 요청 인자 | 응답 타입 | 상태 |
|---|---|---|---|---|---|---|
| IPC-APP-001 | IPC_CHANNELS.APP.GET_VERSION | app:getVersion | window.api.app.getVersion() | 없음 | Promise<string> | 구현 및 사용자 검증 완료 |
| IPC-APP-002 | IPC_CHANNELS.APP.GET_INFO | app:getInfo | window.api.app.getInfo() | 없음 | Promise<AppInfoResponse> | 구현 및 사용자 검증 완료 |

두 채널 모두 요청-응답 방식(ipcRenderer.invoke 및 ipcMain.handle)을 사용한다. Main은 동기적으로 값을 반환할 수 있지만, Renderer에서 호출하는 API는 Promise로 응답한다.

### 5.1. IPC-APP-001 앱 버전 조회

- 목적: 현재 실행 중인 애플리케이션의 버전 확인
- 요청 파라미터: 없음
- Main 처리: app.getVersion() 결과 반환
- 응답 타입: string (공개 API에서는 Promise<string>)
- 데이터 변경: 없음

호출 예시:
```typescript
const version = await window.api.app.getVersion()
```

응답 예시: "1.0.0". 실제 값은 실행 앱의 버전에 따라 달라진다.

### 5.2. IPC-APP-002 앱 정보 조회

- 목적: 앱 이름 및 버전 조회
- 요청 파라미터: 없음 (별도 Request DTO 불필요)
- Main 처리: APP_NAME 및 app.getVersion()을 AppInfoResponse 객체로 반환
- 응답 타입: AppInfoResponse (공개 API에서는 Promise<AppInfoResponse>)
- 데이터 변경: 없음

| 응답 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| name | string | O | Shared의 APP_NAME 상수로 정의한 앱 이름 |
| version | string | O | 현재 실행 애플리케이션의 버전 |

호출 예시:
```typescript
const info = await window.api.app.getInfo()
```

응답 예시:
```json
{
  "name": "IT Assets Manager",
  "version": "1.0.0"
}
```

## 6. 통신 계약

### 6.1. 중앙 채널 상수

```typescript
export const IPC_CHANNELS = {
  APP: {
    GET_VERSION: 'app:getVersion',
    GET_INFO: 'app:getInfo'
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

export interface AppAPI {
  getVersion(): Promise<string>
  getInfo(): Promise<AppInfoResponse>
}
```

### 6.4. 전체 API 계약

```typescript
import type { AppAPI } from './contracts/app.api.contract'

export interface API {
  app: AppAPI
}
```

업무 모듈 API를 추가할 때 각 계약을 독립적으로 정의하고 최상위 API에 네임스페이스를 추가한다. 구현되지 않은 업무 메서드는 미리 공개하지 않는다.

### 6.5. Preload API 구현 및 전역 타입 연결

Preload의 appApi 객체는 AppAPI 타입을 적용한다. 각 메서드는 해당 IPC 채널 상수를 참조하는 invoke 호출로 구현한다. 최상위 API 객체는 다음과 같이 실제 네임스페이스를 구성한다.

```typescript
const api: API = {
  app: appApi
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

## 7. 타입 안전성과 보안

- Main Handler의 응답 타입을 명시하여 반환 코드의 구조를 정적으로 검사한다.
- Preload API 객체 및 통합 객체의 타입을 명시하고 Renderer 전역 타입을 동일 계약으로 연결한다.
- ipcRenderer.invoke의 반환 타입이 Promise<any>인 경우, 인터페이스 선언만으로 채널과 실제 응답 사이의 타입 일치가 완전히 보장되지 않는다.
- TypeScript 타입은 실제 런타임 값을 검증하지 않는다. 향후 업무 API에 입력값 검증, 발신자 검증 및 필요 시 응답 검증을 적용한다.
- Renderer에는 허용된 업무 API만 공개하며 ipcRenderer 자체, 임의 채널 호출 기능 및 Electron 이벤트 객체를 직접 노출하지 않는다.
- 오류 처리, 공통 응답 형식 및 오류 코드 규칙은 실습 02-09에서 확정한다. 현재 두 조회 API는 직접 값을 반환한다.

## 8. 리팩토링 적용 및 검증 결과

### 8.1. 등록 및 호출 흐름

- 앱 준비 완료 후 index.ts가 bootstrap을 호출한다.
- bootstrap은 registerIpcHandlers를 통해 registerAppHandlers를 한 번 호출한다.
- app.handler.ts가 두 앱 조회 채널을 등록한다.
- 윈도우 재생성 시 Handler를 반복 등록하지 않는다.
- App.tsx는 useAppInfo에서 제공하는 데이터를 표시한다. Hook은 공개 API의 getInfo를 호출하고 DTO 타입과 null 초기 상태를 관리한다.
- 응답 형식과 채널명은 기존 계약 그대로 유지한다.

### 8.2. 검증 결과

| 검증 항목 | 기대 결과 | 결과 |
|---|---|---|
| getVersion() 호출 | 앱 버전 문자열 반환 | 정상 (사용자 보고) |
| getInfo() 호출 | name, version 객체 반환 | 정상 (사용자 보고) |
| 없는 메서드 getName() 호출 | TypeScript 오류 | 확인 완료 (사용자 보고) |
| 버전 문자열을 number에 할당 | TypeScript 오류 | 확인 완료 (사용자 보고) |
| 응답의 없는 author 속성 접근 | TypeScript 오류 | 확인 완료 (사용자 보고) |
| 임시 테스트 코드 제거 | 정상 코드 복원 | 완료 (사용자 보고) |
| npm run typecheck | 정상 종료 | 완료 (사용자 보고) |
| npm run dev | 앱 정상 실행 | 완료 (사용자 보고) |
| 중앙 등록 및 Bootstrap 분리 후 앱 조회 | 기존 계약 유지 | 정상 (사용자 보고) |
| useAppInfo 조회 및 앱 정보 표시 | 화면 정상 표시 | 정상 (사용자 보고) |
| npm run lint | 오류 없음 | 완료 (사용자 보고) |
| npx electron-vite build | 프로덕션 번들 생성 | 완료 (사용자 보고) |
| npm run start | 빌드 결과 실행 및 앱 정보 표시 | 정상 (사용자 보고) |

위 결과는 사용자 로컬 실행 환경에서 검증을 완료했다는 보고를 기준으로 기록했다. 최종 수정 파일 전문, 개별 로그 및 실제 출력 파일은 직접 확인하지 않았다. Windows 설치 파일과 실제 배포 환경 검증은 별도 범위이다.

## 9. 후속 설계

- 업무 모듈별 IPC 인터페이스 및 요청·응답 필드
- 페이지네이션·검색·정렬 요청 규격
- 런타임 검증 및 채널·타입 매핑 추가 전략
- 공통 오류 코드, 오류 전달 및 UI 처리 규격
- 이벤트 기반 IPC가 필요한 경우 구독·해제 계약
- 업무 API 테스트 및 Windows 설치·배포 환경에서의 IPC 검증

## 10. 변경 이력

| 버전 | 날짜 | 변경 내용 |
|---|---|---|
| v0.1.0 | 2026-12-18 | IPC 명명 규칙 및 앱 조회 API 두 개, DTO·계약·검증 결과 기록 |
| v0.2.0 | 2026-12-21 | Main 중앙 등록·Bootstrap 및 Renderer Hook 적용, 변경 없는 IPC 계약과 리팩토링·빌드 검증 결과 기록 |
