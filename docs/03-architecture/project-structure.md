# IT Assets Manager — 프로젝트 구조 설계서

| 항목        | 내용                                                                                                                                                                                                                                                                                     |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 문서 ID     | ARC-002                                                                                                                                                                                                                                                                                  |
| 버전        | v1.1.0                                                                                                                                                                                                                                                                                   |
| 작성일      | 2026-12-18                                                                                                                                                                                                                                                                               |
| 최종 갱신일 | 2026-12-31                                                                                                                                                                                                                                                                               |
| 상태        | Stage 04-01 구현 반영 / Git 반영 대기                                                                                                                                                                                                                                                    |
| 관련 문서   | [ADR-0001. 프로젝트 아키텍처 선택](adr/0001-architecture-selection.md), [ADR-0002. 공통 응답 및 예외 처리](adr/0002-error-handling-strategy.md), [ADR-0003](adr/0003-electron-security-strategy.md), [시스템 아키텍처 설계서](architecture.md), [ADR-0004](adr/0004-logging-strategy.md) |
| 관련 실습   | Stage 02, Stage 03, Stage 04 / 실습 04-01-A~D                                                                                                                                                                                                                                            |

## 1. 목적 및 범위

본 문서는 ADR-0001에서 채택한 기능 중심 계층형 아키텍처를 실제 프로젝트의 디렉터리 및 코드 책임으로 구체화한다. 현재 버전은 Main Process의 업무 모듈, 계층 구조, 초기화, 인프라 배치 및 기본 의존성 원칙, Preload의 업무별 API 구조 및 보안 경계, Renderer의 기능 중심 구조와 UI·데이터 접근 책임, Shared의 업무별 데이터 계약과 중앙 통신 규격, TypeScript 및 electron-vite 경로 별칭 설정, 기본 IPC 채널과 API 계약 구현 및 초기 코드 리팩토링 결과 및 공통 응답·예외 처리 구조를 정의한다.

현재 구현된 IPC 규격과 향후 채널 규칙은 [IPC 인터페이스 명세서](../05-interface/ipc-specification.md)에서 관리한다. 앞선 목표 구조는 장기 설계이며, Stage 02 당시 소스 구조는 12.1절, Stage 04-01 추가·변경 사항은 12.5절에서 구분한다.

## 2. 전체 소스코드 구조

```text
src/
├── main/       # 애플리케이션 실행 및 업무 처리
├── preload/    # 업무별 네임스페이스 기반 IPC API 노출
├── renderer/   # 업무 기능 중심 React 사용자 인터페이스
└── shared/     # 업무별 데이터 계약 및 중앙 IPC 통신 규격
```

전체 애플리케이션은 단일 배포 단위인 모듈러 모놀리스 방향을 유지한다. 각 프로세스의 책임을 구분하고 Renderer에서 Main 내부 코드나 DB로 직접 접근하지 않는다.

## 3. Main Process 목표 구조

```text
src/main/
├── index.ts
├── bootstrap/
│   └── bootstrap.ts
├── windows/
│   └── main-window.ts
├── ipc/
│   ├── register-handlers.ts
│   ├── handlers/
│   │   └── app.handler.ts
│   └── wrappers/
│       └── ipc-handler.wrapper.ts
├── config/
│   └── security.config.ts
├── common/
│   ├── errors/
│   │   ├── app.error.ts
│   │   └── error-handler.ts
│   └── security/
│       ├── external-url.validator.ts
│       └── ipc-sender.validator.ts
├── infrastructure/
│   └── database/
│       ├── connection.ts
│       ├── schema/
│       └── migrate.ts
└── modules/
    ├── assets/
    │   ├── handlers/
    │   │   └── asset.handler.ts
    │   ├── services/
    │   │   └── asset.service.ts
    │   ├── repositories/
    │   │   └── asset.repository.ts
    │   └── types/
    │       └── asset.types.ts
    ├── departments/
    ├── employees/
    ├── assignments/
    ├── maintenance/
    └── software/
```

모든 핵심 업무 모듈에 assets와 동일한 계층별 하위 디렉터리 패턴을 적용한다. 단, 실제로 필요한 시점에 파일과 디렉터리를 생성한다.

### 3.1. 상위 디렉터리별 책임

| 경로            | 책임                                                 | 배치하지 않을 코드                    |
| --------------- | ---------------------------------------------------- | ------------------------------------- |
| index.ts        | Main 진입점, Electron 생명주기 연결, 초기화 호출     | 상세 업무 로직, SQL, 윈도우 옵션 전체 |
| bootstrap/      | 초기화 순서 조정, 의존성 구성, 초기화 실패 대응 연결 | 자산 지급 등 개별 업무의 규칙         |
| windows/        | BrowserWindow 생성, 옵션, 표시 및 윈도우 관리        | DB 조회, 자산 관리 업무               |
| ipc/            | 모듈별 IPC Handler 등록 및 중복 등록 방지            | 개별 업무 로직, 직접 SQL              |
| config/         | 실행 환경 및 앱 설정값 관리                          | 업무 정책, 비밀정보 하드코딩          |
| common/         | Main에서 재사용되는 오류 처리, 로깅, 공통 헬퍼       | 특정 업무에만 필요한 로직             |
| infrastructure/ | 데이터베이스, 필요 시 외부 기술 연동 구현            | 업무 규칙, UI 처리                    |
| modules/        | 업무 기능별 Handler, Service, Repository, 내부 타입  | 윈도우 생성 및 앱 전체 초기화         |

### 3.2. 초기화 분리

index.ts는 Electron의 실행 진입점과 생명주기 이벤트를 연결하고, 실제 시작에 필요한 작업 순서는 bootstrap에서 조정한다. bootstrap은 각 구성 요소를 직접 구현하는 대신 호출하고 의존성을 연결한다. Spring Boot의 자동 초기화 및 의존성 구성과 비교할 수 있으나, 별도의 DI 컨테이너 사용은 현 단계에서 강제하지 않는다.

```mermaid
flowchart TD
    A["index.ts<br/>앱 실행 및 준비"] --> B["bootstrap<br/>초기화 조정"]
    B --> C["설정 및 데이터베이스 초기화"]
    C --> D["필요한 마이그레이션 실행"]
    D --> E["Repository · Service · Handler 구성"]
    E --> F["IPC Handler 등록"]
    F --> G["메인 윈도우 생성"]
```

DB 초기화 또는 마이그레이션에 실패한 경우 정상 업무 화면을 준비 완료 상태로 표시하지 않는다. 종료 시 필요한 자원 정리는 생명주기 처리와 연결하고, 세부 구현은 이후 초기화 및 오류 처리 실습에서 결정한다. 창을 다시 열 때 DB 초기화와 IPC 등록이 불필요하게 중복되지 않도록 구분한다.

### 3.3. 인프라 구조

Stage 02 당시 목표 구조는 infrastructure/database/였으나, Stage 03 실제 구현은 `src/main/infra/database/` 및 TypeORM 기반이다. 데이터베이스 연결·PRAGMA·마이그레이션·생명주기를 이 영역에서 관리하며 엔티티는 업무 모듈별 entities/에 배치한다. 아래 표는 당시 목표 구조로, 실제 파일 구조는 데이터베이스 설계서를 참조한다.

| 구성 요소     | 책임                             |
| ------------- | -------------------------------- |
| connection.ts | DB 연결 및 생명주기              |
| schema/       | Drizzle 기반 스키마 및 관계 정의 |
| migrate.ts    | 마이그레이션 실행 진입점 (예시)  |

마이그레이션 SQL 산출물의 실제 위치 및 배포 포함 방식, DB 저장 경로, 연결 드라이버, 트랜잭션 전달 방식은 데이터베이스 설계에서 확정한다. 파일 시스템·Excel·PowerShell 연동 등의 인프라 기능도 필요한 시점에 추가한다. infrastructure로 분리한다고 해서 기술 독립성이 자동으로 확보되는 것은 아니다.

## 4. 핵심 업무 모듈

| 모듈        | 주요 책임                                                                          |
| ----------- | ---------------------------------------------------------------------------------- |
| assets      | 자산 등록·수정·조회, 하드웨어 및 시스템 정보, 부품 추가·제거·교체, 현재 상태, 폐기 |
| departments | 부서 등록·수정·조회, 조직 계층, 계층 내 정렬, 삭제 또는 비활성화                   |
| employees   | 직원 등록·수정·조회, 소속 부서 변경, 재직 상태 및 퇴사 처리                        |
| assignments | 자산 지급·반납, 현재 지급 현황 및 지급·반납 이력 조회                              |
| maintenance | 수리, 점검, 부품 교체, 포맷·초기화 등의 작업 이력과 결과 관리                      |
| software    | 자산별 소프트웨어 설치 현황, 보유 라이선스 및 할당·만료 정보 관리                  |

### 4.1. 업무 경계

- 하드웨어 및 시스템 정보는 자산에 종속되므로 assets에서 관리한다.
- 부서와 직원은 서로 관련되지만 각각 독립적인 업무와 생명주기가 있으므로 별도 모듈로 분리한다.
- assignments는 지급·반납 업무를 조정하고 관련 이력을 관리한다. assets는 자산의 현재 상태와 사용자 정보에 대한 관리 책임을 가진다.
- maintenance는 수리·점검 등 작업 이력을 관리한다. 부품 교체가 발생하면 assets의 현재 부품 정보와 maintenance의 이력이 일관되게 변경되어야 한다.
- software는 소프트웨어 및 라이선스 관리를 하나의 모듈로 통합한다. 설치 정보와 라이선스 권한 정보는 별도로 구분한다.
- 퇴사는 물리 삭제와 구분한다. 지급 이력에 연결된 직원 및 부서의 삭제는 제한하는 방향을 적용한다. 실제 상태 값과 제약조건은 업무·DB 설계에서 구체화한다.

```mermaid
flowchart LR
    E["employees"] --> D["departments"]
    AS["assignments"] --> E
    AS --> A["assets"]
    M["maintenance"] --> A
    S["software"] --> A
```

화살표는 업무상 참조 및 협력 관계를 나타낸다. 실제 import 관계나 DB 외래키 설계를 확정한 것은 아니다.

대시보드, 데이터 가져오기·내보내기, 설정, 백업·복구는 지원 기능으로 구분하고 해당 기능 상세 설계에서 모듈 또는 인프라 배치를 확정한다.

## 5. 모듈 내부 구성 및 계층별 책임

모듈 내부는 계층별 하위 디렉터리 구조(B안)를 사용한다.

| 디렉터리      | 책임                                              | 의존성                                     |
| ------------- | ------------------------------------------------- | ------------------------------------------ |
| handlers/     | IPC 요청 수신, 경계 검증, Service 호출, 응답 전달 | 같은 모듈의 Service, 통신 계약             |
| services/     | 업무 규칙, 처리 순서, 트랜잭션 단위 조정          | Repository, 필요한 모듈의 명시적 접근 경계 |
| repositories/ | 조회·저장 및 DB 접근 로직 캡슐화                  | infrastructure/database, 내부 타입         |
| types/        | 해당 Main 업무 모듈 내부 전용 타입 정의           | 필요한 경우 공통 타입                      |

Preload와 Renderer도 사용하는 요청·응답 계약은 Shared 영역에 배치하며 상세 규격은 실습 02-07에서 결정한다. Main 내부 전용 타입과 분리한다.

```mermaid
flowchart LR
    R["Renderer"] --> P["Preload"]
    P --> H["Handler"]
    H --> S["Service"]
    S --> RE["Repository"]
    RE --> I["infrastructure/database"]
    I --> DB[("SQLite")]
```

## 6. 의존성 및 유지보수 원칙

1. 기본 호출 방향은 Handler → Service → Repository → DB 인프라이다.
2. IPC 등록 영역은 업무 Handler를 연결하며 해당 업무를 처리하지 않는다.
3. Repository의 직접 DB 접근은 각 업무 모듈의 데이터 접근 계층으로 제한한다. 업무 Service가 SQL을 직접 처리하지 않는다.
4. 인프라 코드는 특정 업무 모듈의 Service 또는 Handler에 역으로 의존하지 않는다.
5. 모듈 간 협력은 명시적 접근 경계를 통하고, 임의 내부 Repository 접근이나 순환 의존을 피한다.
6. 여러 쓰기 작업이 하나의 업무 단위를 이루는 경우 공통 트랜잭션에 포함하여 부분 반영을 방지한다. 구체적인 구현 방식은 후속 DB 설계에서 확정한다.
7. common/은 Main 전용 공통 기능으로 제한하며, 필요하지 않은 추상화는 도입하지 않는다.
8. 업무 모듈과 계층 디렉터리는 소문자를 사용하며 여러 단어는 kebab-case로 구분한다. 일반 업무 모듈은 복수형, maintenance와 software는 불가산명사 형태를 유지한다.
9. 모듈 내부 파일은 asset.handler.ts처럼 업무명과 역할을 구분하는 형태를 사용한다.

## 7. Preload 구조 설계

### 7.1. 설계 결정

- API 노출 방식: 업무별 네임스페이스 구조(B안).
- 디렉터리 구성: 업무별 API 파일 분리(B안).
- Renderer에는 기존의 `window.api` 객체를 진입점으로 제공한다.
- Main의 업무 모듈 경계와 Preload의 API 그룹을 일관되게 구성한다.

평면형 API 또는 단일 파일 구성은 초기에는 간단하지만 기능이 증가하면 하나의 객체나 파일에 API가 집중된다. 업무별 그룹화는 초기 객체 구성 및 타입 관리 비용이 조금 늘어나는 대신 코드 탐색, 자동완성, 명명 충돌 방지, 기능 확장에 유리하다.

### 7.2. 목표 디렉터리 구조

```text
src/preload/
├── index.ts
├── index.d.ts
└── apis/
    ├── app.api.ts
    ├── asset.api.ts
    ├── department.api.ts
    ├── employee.api.ts
    ├── assignment.api.ts
    ├── maintenance.api.ts
    └── software.api.ts
```

| 영역               | 책임                                                         |
| ------------------ | ------------------------------------------------------------ |
| index.ts           | 업무별 API 객체 통합 및 contextBridge를 통한 window.api 노출 |
| index.d.ts         | Renderer의 Window.api 타입 선언 및 정적 타입 검사 지원       |
| apis/              | 업무 기능별 명시적인 IPC 호출 함수 구성                      |
| app.api.ts         | 앱 버전 등 애플리케이션 수준 API                             |
| asset.api.ts       | 자산 관리 API                                                |
| department.api.ts  | 부서 관리 API                                                |
| employee.api.ts    | 직원 관리 API                                                |
| assignment.api.ts  | 지급·반납 API                                                |
| maintenance.api.ts | 유지보수 API                                                 |
| software.api.ts    | 소프트웨어 및 라이선스 API                                   |

Preload는 통신 경계이므로 Main과 같은 Handler, Service, Repository 계층을 만들지 않는다. 업무 처리 및 데이터베이스 접근은 Main에 유지한다. index.d.ts는 타입을 선언할 뿐 실제 API 노출은 index.ts에서 수행한다.

### 7.3. 공개 API 네임스페이스

| 그룹        | 담당 범위             | 호출 형태 예시                                        |
| ----------- | --------------------- | ----------------------------------------------------- |
| app         | 앱 공통 정보          | window.api.app.getVersion(), window.api.app.getInfo() |
| assets      | 자산 관리             | window.api.assets.getAll()                            |
| departments | 부서 관리             | window.api.departments.getAll()                       |
| employees   | 직원 관리             | window.api.employees.resign(...)                      |
| assignments | 지급·반납             | window.api.assignments.assign(...)                    |
| maintenance | 유지보수 이력         | window.api.maintenance.getAll()                       |
| software    | 설치 현황 및 라이선스 | window.api.software.getLicenses()                     |

app의 getVersion() 및 getInfo()는 구현된 계약이며, 기타 업무 메서드명과 인자는 구조를 설명하기 위한 예시이다. 실제 업무 계약은 기능 상세 설계에서 정의한다. 기존 평면형 getAppVersion()의 네임스페이스 변경은 실습 02-07에서 수행하였다. 초기 Main 구조 리팩토링은 실습 02-08에서 수행하였다.

### 7.4. IPC 호출 흐름

```mermaid
flowchart LR
    R["Renderer<br/>window.api.assets.getAll()"] --> P["Preload<br/>asset.api.ts"]
    P -->|"허용된 IPC 요청"| H["Main<br/>Asset Handler"]
    H --> S["Asset Service"]
    S --> RE["Asset Repository"]
    RE --> DB[("SQLite")]
```

Preload는 지정된 채널로 요청을 전달하고 응답을 Renderer에 반환한다. 호출자는 Electron 내부 IPC 구현을 직접 사용할 필요가 없다.

### 7.5. 보안 및 의존성 원칙

1. contextBridge를 이용해 업무별로 필요한 기능만 노출한다.
2. contextIsolation을 활성화하고 Renderer에서 Node.js 직접 접근을 허용하지 않는 방향을 유지한다.
3. ipcRenderer 자체 또는 임의 채널 호출이 가능한 범용 invoke/send 함수는 노출하지 않는다.
4. 각 API 함수는 지정된 IPC 채널만 호출한다. 요청 및 응답의 런타임 검증, 채널별 권한 또는 발신자 검증은 Main 경계에서 수행한다.
5. 이벤트 API가 필요한 경우 허용된 이벤트만 구독하도록 하고, Electron 이벤트 객체 자체는 Renderer로 전달하지 않으며 구독 해제 방법을 제공한다.
6. Preload는 Main의 내부 업무 코드, Repository, 데이터베이스 객체 및 Renderer UI 코드를 직접 import하지 않는다.
7. 프로세스 간 공유 계약은 Shared에 배치하는 방향으로 설계하고, Shared의 디렉터리 구조는 실습 02-05에서 정하고, 구체적인 타입 선언 및 IPC 호출 규격은 실습 02-07에서 확정한다.
8. 실제 구현 시 기존 템플릿이 별도로 노출하는 범용 Electron API와 중복 또는 불필요한 기능이 없는지 검토한다.

API 노출 제한은 보안 경계를 구성하는 일부일 뿐 Main의 런타임 검증을 대체하지 않는다. 실습 02-10에서 Context Isolation Guard Clause, 우회 노출 제거, Sandbox 및 Sender 검증 등을 적용하였다. 상세 내용은 ADR-0003을 참조한다.

## 8. Renderer 구조 설계

### 8.1. 설계 결정

- Renderer 아키텍처: 기능 중심 구조(Feature-based Architecture, B안).
- 페이지 배치: 업무별 Feature 내부 pages/에 배치(B안).
- 데이터 접근: 업무별 Hook에서 명시적으로 노출된 Preload API(window.api)를 직접 호출(A안). 데이터 변환, 공통 호출 처리 또는 테스트 대체 등 구체적인 필요성이 생기면 Renderer 전용 API 계층을 추가한다.
- 공통 컴포넌트: 기본 UI(components/ui/)와 재사용 복합 컴포넌트(components/common/)를 분리한다.
- Main의 업무 모듈 및 Preload의 API 네임스페이스와 Renderer의 업무별 Feature 구성을 일관되게 유지한다.

기술적 역할별 분류(A안)는 초기 구조가 간단하지만 하나의 업무 코드가 여러 영역에 분산된다. FSD(C안)는 보다 세분화된 계층 및 의존성 관리에 유리할 수 있으나 현재 단일 개발자·로컬 업무 시스템 규모에서는 추가 분류 비용이 발생한다. 기능 중심 구조는 업무 관련 코드 탐색 및 점진적 확장에 유리한 절충안이다.

### 8.2. 목표 디렉터리 구조

```text
src/renderer/src/
├── main.tsx
├── App.tsx
├── router/
├── layouts/
│   ├── MainLayout.tsx
│   ├── Sidebar.tsx
│   └── Header.tsx
├── components/
│   ├── ui/
│   └── common/
│       ├── PageHeader.tsx
│       ├── DataTable.tsx
│       └── ConfirmDialog.tsx
├── features/
│   ├── assets/
│   │   ├── pages/
│   │   │   ├── AssetListPage.tsx
│   │   │   └── AssetDetailPage.tsx
│   │   ├── components/
│   │   │   ├── AssetTable.tsx
│   │   │   └── AssetForm.tsx
│   │   ├── hooks/
│   │   │   └── useAssets.ts
│   │   └── types/
│   │       └── asset-form.types.ts
│   ├── departments/
│   ├── employees/
│   ├── assignments/
│   ├── maintenance/
│   └── software/
├── hooks/
├── stores/
├── types/
├── utils/
├── constants/
├── assets/
└── styles/
```

각 업무 Feature에 필요한 pages, components, hooks, types 하위 디렉터리를 생성한다. 파일과 디렉터리는 필요한 시점에만 추가한다. 최상위 assets/는 이미지 또는 폰트 등 정적 리소스이며 features/assets/는 자산 관리 업무로 구별한다. 대시보드 및 기타 지원 화면은 후속 상세 설계에서 필요한 단위로 추가한다.

| 경로                        | 책임                                                        |
| --------------------------- | ----------------------------------------------------------- |
| main.tsx                    | React 애플리케이션 진입점 및 렌더링 초기화                  |
| App.tsx                     | 애플리케이션 최상위 구성 및 공통 Provider 연결              |
| router/                     | 화면 경로 및 레이아웃 연결                                  |
| layouts/                    | Sidebar, Header 등 공통 화면 뼈대                           |
| components/ui/              | 버튼, 입력, 다이얼로그 등의 기본 UI                         |
| components/common/          | DataTable, PageHeader, ConfirmDialog 등 업무 독립적 복합 UI |
| features/{업무}/pages/      | 해당 업무 화면 구성 및 사용자 흐름                          |
| features/{업무}/components/ | 업무 전용 테이블, 필터, 폼 등의 UI                          |
| features/{업무}/hooks/      | 업무별 조회·변경 호출과 UI 데이터 처리                      |
| features/{업무}/types/      | 업무별 화면 및 폼 전용 타입                                 |
| hooks/                      | 여러 화면이 재사용하는 업무 독립적 React 로직               |
| stores/                     | 공유가 필요한 전역 UI 상태                                  |
| types/                      | Renderer에서만 사용하는 공통 타입                           |
| utils/                      | 업무 독립적 포맷팅 등 순수 헬퍼                             |
| constants/                  | Renderer 전용 공통 상수                                     |
| assets/                     | 이미지, 폰트 등 정적 리소스                                 |
| styles/                     | 전역 CSS 및 테마                                            |

### 8.3. 화면 구성과 컴포넌트 재사용

```mermaid
flowchart TD
    L["MainLayout"] --> N["Sidebar · Header"]
    L --> P["AssetListPage"]
    P --> F["AssetSearchFilter"]
    P --> T["AssetTable"]
    P --> D["AssetFormDialog"]
    T --> CT["공통 DataTable"]
    CT --> UI["기본 UI · Table · Button"]
    D --> AF["AssetForm"]
```

- Page는 화면 조합과 사용자 흐름을 담당한다.
- Feature Component는 특정 업무의 정보 표현 또는 사용자 상호작용을 담당한다.
- common은 업무 의미를 가지지 않는 재사용 복합 UI를 관리한다.
- ui는 기본 UI 부품을 관리한다. shadcn/ui 적용은 UI 기반 구축 시 확정한다.
- 공통 영역으로 올리는 기준은 특정 업무 독립성 및 실제 재사용 필요성이다. 처음부터 모든 컴포넌트를 공통화하지 않는다.
- 여러 업무를 조합하는 화면은 해당 화면의 주된 목적에 따라 소유 Feature를 정하고, 경계가 맞지 않으면 별도의 상위 조합 영역을 검토한다.

### 8.4. 데이터 접근 및 처리 흐름

```mermaid
flowchart LR
    P["Page / Component"] --> H["Feature Hook"]
    H --> W["window.api.assets"]
    W --> PRE["Preload API"]
    PRE --> IPC["Main IPC Handler"]
    IPC --> S["Service"]
    S --> R["Repository"]
    R --> DB[("SQLite")]
```

Feature Hook이 기존 업무별 네임스페이스의 공개 API를 호출하고 화면에서 필요한 조회·변경 상태를 관리한다. 예를 들어 useAssets는 window.api.assets.getAll()을 호출할 수 있다. 로딩, 오류, 완료 응답 및 변경 후 데이터 갱신을 UI의 책임으로 처리한다.

단순한 전달만 하는 Renderer API 래퍼는 의무화하지 않는다. 공통 응답 변환, 예외 변환, 테스트 대체 등 실질적인 요구가 발생하는 경우 features/{업무}/apis/ 또는 업무 독립적인 호출 계층을 도입하는 방향을 검토한다.

Renderer의 폼 검증은 사용자 입력 편의를 위한 것으로, Main의 런타임 검증 및 최종 업무 규칙을 대체하지 않는다. 데이터 저장 및 지급·반납 가능 여부 등 권위 있는 업무 판단은 Main에서 담당한다.

### 8.5. 상태 관리 방향

| 상태 분류        | 예시                       | 관리 방향                                         |
| ---------------- | -------------------------- | ------------------------------------------------- |
| 지역 UI 상태     | 다이얼로그 표시, 선택 행   | 컴포넌트 상태(useState 등)                        |
| 폼 상태          | 자산 등록·수정 입력값      | 화면 또는 폼 단위 상태, React Hook Form 도입 검토 |
| 비동기 조회 상태 | 자산 목록, 조회 오류, 로딩 | Hook 중심 관리, TanStack Query 도입 검토          |
| 전역 UI 상태     | 테마, 사이드바 표시        | 필요한 범위만 공유, Zustand 도입 검토             |
| 탐색 상태        | 현재 페이지, 화면 식별자   | Router에서 관리, React Router 도입 검토           |
| 영속 업무 데이터 | 자산, 직원, 지급 이력      | Main Process 및 SQLite를 원본으로 유지            |

상태는 가능한 한 사용 영역 가까이에 두고, 실제로 공유가 필요한 상태만 전역화한다. 비동기 조회 데이터는 별도의 전역 Store에 중복 저장하지 않는 방향을 적용한다. 위 라이브러리는 검토 후보이며 아직 설치·도입을 확정하지 않는다. 라우팅 방식과 상태 관리 도구의 구체적인 선정은 후속 공통 개발환경 구축에서 진행한다.

### 8.6. 의존성 및 명명 원칙

1. Renderer는 Main의 내부 파일과 DB 객체에 직접 접근하거나 Electron IPC API를 직접 import하지 않는다. 데이터 호출은 window.api 경계를 통해 수행한다.
2. 페이지 및 업무 전용 컴포넌트는 Feature의 Hook과 공통 UI를 사용한다. 공통 컴포넌트와 유틸리티는 특정 Feature에 역으로 의존하지 않는다.
3. 업무 Feature 간 임의 내부 파일 접근 및 순환 참조를 피한다. 화면 조합이 필요한 경우 명시적 공개 경계를 검토한다.
4. API 요청·응답 관련 공통 타입은 Shared에 배치하며, 폼이나 화면 표시 전용 타입은 Renderer 내부에서 관리한다.
5. React 화면 및 업무 컴포넌트는 PascalCase, 커스텀 Hook은 use 접두사의 camelCase, 디렉터리는 소문자 또는 kebab-case를 기본으로 한다. 기본 UI 라이브러리에서 생성되는 파일은 해당 도구의 명명 관례를 유지할 수 있다.
6. 기능 사용 시점에 파일을 생성한다. 상태 관리 라이브러리, 라우팅 및 공통 UI 컴포넌트는 실제 개발 단계에서 도입·검증한다.

## 9. Shared 구조 설계

### 9.1. 설계 결정

- Shared 아키텍처: 업무 중심 구조 + 공통 통신 영역(C안).
- 업무 모듈 내부: DTO, 타입, 상수 및 API 계약을 역할별 하위 디렉터리로 분리한다.
- 업무별 데이터 계약은 modules/에 배치한다.
- IPC 채널 목록과 전체 공개 API 계약, 공통 요청·응답 규격은 ipc/에서 중앙 관리한다.
- 특정 업무에 종속되지 않는 타입, 상수, 오류 코드, 검증 규격, 순수 함수는 해당 공통 영역에 배치한다.

역할 중심(A안)은 초기에 단순하지만 동일 업무의 계약이 여러 디렉터리에 분산될 수 있다. 업무 중심(B안)은 관련 코드의 응집도가 높지만 채널 정의가 업무별로 분산될 가능성이 있다. C안은 업무별 데이터 계약을 유지하면서 IPC 채널을 중앙에서 관리한다. 다만 파일 분류 기준과 계약 간 의존성 규칙을 관리해야 한다.

### 9.2. 목표 디렉터리 구조

```text
src/shared/
├── modules/
│   ├── assets/
│   │   ├── dtos/
│   │   │   └── create-asset.dto.ts
│   │   ├── types/
│   │   │   └── asset.types.ts
│   │   ├── constants/
│   │   │   └── asset.constants.ts
│   │   └── contracts/
│   │       └── asset.api.contract.ts
│   ├── departments/
│   ├── employees/
│   ├── assignments/
│   ├── maintenance/
│   └── software/
├── ipc/
│   ├── channels.ts
│   ├── api.contract.ts
│   ├── ipc.types.ts
│   ├── ipc-result.ts
│   └── contracts/
│       └── app.api.contract.ts
├── dtos/
│   └── app-info.dto.ts
├── types/
├── constants/
├── errors/
│   ├── error-codes.ts
│   └── error.types.ts
├── schemas/
└── utils/
```

6개 핵심 업무 모듈은 Main 및 Renderer에 정의한 업무 경계와 동일하게 구성한다. 실제 공유 코드가 필요한 디렉터리와 파일만 생성한다. 검증 스키마를 공통 영역에 둘지 특정 업무 모듈 내부에 둘지는 업무 종속성에 따라 결정하며 추가 검증 도구는 강제하지 않는다.

### 9.3. 디렉터리별 책임

| 경로                      | 책임                                                                 |
| ------------------------- | -------------------------------------------------------------------- |
| modules/{업무}/dtos/      | 업무별 IPC 요청·응답 데이터 구조                                     |
| modules/{업무}/types/     | 해당 업무의 여러 프로세스가 공통으로 사용하는 상태, 식별자 등의 타입 |
| modules/{업무}/constants/ | 업무별 상태 코드 및 공유 상수                                        |
| modules/{업무}/contracts/ | 업무별 공개 API의 메서드 및 입력·출력 타입 선언                      |
| ipc/channels.ts           | 허용된 IPC 채널명 및 그룹의 단일 정의 위치                           |
| ipc/api.contract.ts       | 업무별 계약과 앱 수준 API를 합친 전체 window.api 계약                |
| ipc/ipc.types.ts          | ApiResult<T> 등 공통 응답 규격                                       |
| ipc/ipc-result.ts         | success 및 failure 응답 생성 헬퍼                                    |
| ipc/contracts/            | 앱 수준 API 계약                                                     |
| dtos/                     | 앱 수준 요청·응답 DTO                                                |
| types/                    | 업무에 독립적인 프로세스 간 공통 타입                                |
| constants/                | 여러 업무에서 동일한 의미로 쓰는 공통 상수                           |
| errors/                   | 공통 오류 코드 및 안전한 오류 응답 타입                              |
| schemas/                  | 실행 환경에 독립적인 범용 데이터 검증 규격                           |
| utils/                    | 실행 환경에 독립적이며 실제 공유가 필요한 순수 함수                  |

업무별 계약이 공통 IPC 계약에 포함될 때 같은 API 메서드의 요청·응답 타입을 중복 정의하지 않는다. 앱 버전 등 업무 모듈에 속하지 않는 API는 공통 IPC 영역에서 정의하는 것을 기본 방향으로 한다.

### 9.4. 프로세스 간 계약 구조

```mermaid
flowchart TD
    M["Main<br/>IPC Handler 및 Service"] --> SH
    P["Preload<br/>업무별 API"] --> SH
    R["Renderer<br/>window.api 사용"] --> SH
    subgraph SH["Shared"]
        I["ipc/<br/>중앙 채널·전체 API 계약"]
        A["modules/<br/>업무별 DTO·타입·계약"]
        C["공통 타입·상수·오류 규격"]
        I --> A
        I --> C
        A --> C
    end
```

화살표는 코드 참조 방향이다. 업무별 계약은 필요한 업무 타입과 DTO, 공통 타입을 참조하며 전체 API 계약에 역으로 의존하지 않는다. Shared에는 실제 IPC 등록·호출 코드나 업무 구현을 배치하지 않는다.

### 9.5. 공유 타입과 내부 타입의 경계

| 타입 예시           | 관리 영역                                 | 이유                             |
| ------------------- | ----------------------------------------- | -------------------------------- |
| CreateAssetRequest  | Shared의 assets/dtos/                     | 프로세스 간 요청 계약            |
| CreateAssetResponse | Shared의 assets/dtos/                     | 프로세스 간 응답 계약            |
| AssetStatus         | Shared의 assets/types/ 또는 상수에서 파생 | 여러 프로세스에서 공통 상태 표현 |
| AssetAPI            | Shared의 assets/contracts/                | 업무별 공개 API 규격             |
| AssetDatabaseRow    | Main의 내부 데이터 접근 영역              | DB 스키마에 종속되는 내부 타입   |
| AssetFormState      | Renderer의 assets/types/                  | 화면 전용 입력 상태              |
| AssetTableColumn    | Renderer 내부                             | 화면 표시 전용 타입              |

타입 정의를 공유한다고 해서 자동으로 값의 런타임 검증이 이루어지지는 않는다. Main의 IPC 경계에서는 요청을 별도로 검증하며, 업무 규칙과 데이터 무결성을 최종 판단한다. DTO는 프로세스 간 전송 가능한 데이터 형태를 우선하고 SQL 결과, DB 객체, 시스템 핸들, Electron 이벤트 객체 또는 UI 상태를 직접 노출하지 않는다. 업무별 상세 필드는 후속 설계에서 확정하며 공통 응답·오류 형식은 실습 02-09에서 확정하였다.

### 9.6. IPC 중앙 관리 및 보안 원칙

1. channels.ts는 IPC 채널명 정의의 단일 출처로 유지한다. Main Handler 등록과 Preload 호출은 같은 정의를 참조한다.
2. API 계약은 업무별로 정의하고 api.contract.ts에서 전체 그룹을 집계한다. 호출 가능한 기능의 범위는 Preload에서 명시적으로 노출한 API에 의해 제한된다.
3. Renderer에서 임의 채널로 호출할 수 있는 범용 API를 제공하지 않는다. 채널명을 공유하는 것 자체는 접근 권한 부여가 아니다.
4. 오류 응답에는 UI가 처리할 수 있는 정보만 포함하고 내부 구현 세부 사항, 민감 정보 또는 스택 트레이스의 불필요한 노출을 피한다.
5. Shared와 각 프로세스의 타입을 일관되게 연결하되 IPC 채널의 명명, 타입 매핑 및 공통 오류 규격은 각각 실습 02-07과 02-09에서 정의한다.

### 9.7. 의존성 및 유지보수 원칙

- Main, Preload, Renderer는 Shared를 참조할 수 있으나 Shared는 세 프로세스 내부 모듈에 역으로 의존하지 않는다.
- Electron, Node.js 전용 파일 시스템, TypeORM 및 SQLite, React UI 등 실행 환경 또는 구현에 종속된 코드를 Shared에 배치하지 않는다.
- 공유 검증 코드나 순수 함수 역시 세 프로세스에서 사용할 수 있는 환경 독립성을 유지한다.
- 업무 모듈 간 불필요한 내부 참조와 순환 의존을 피하고, 여러 업무에서 공유할 가치가 실제로 확인된 계약만 공통 영역으로 올린다.
- 같은 의미의 업무 상태 코드와 파생 타입을 서로 독립적으로 중복 정의하지 않는다.
- 디렉터리는 소문자 또는 kebab-case, 업무별 계약 파일은 asset.api.contract.ts 등 역할을 드러내는 이름을 사용한다.
- 모든 코드를 Shared에 배치하지 않으며 단일 프로세스의 업무 구현과 화면 전용 타입은 해당 영역에 유지한다.

## 10. Path Alias 설정

### 10.1. 목적 및 적용 원칙

복잡한 상대 경로 대신 프로세스별 경로 별칭을 사용하여 코드 가독성과 유지보수성을 높인다. 각 프로세스는 자신의 내부 코드와 Shared 영역을 참조하는 것을 원칙으로 한다.

| Alias     | 실제 경로         | Main | Preload | Renderer |
| --------- | ----------------- | :--: | :-----: | :------: |
| @main     | src/main/         |  O   |    X    |    X     |
| @preload  | src/preload/      |  X   |    O    |    X     |
| @renderer | src/renderer/src/ |  X   |    X    |    O     |
| @shared   | src/shared/       |  O   |    O    |    O     |

위 표는 의도된 사용 및 Vite 별칭 적용 범위이다. Main과 Preload는 동일한 tsconfig.node.json을 사용하기 때문에 TypeScript 설정만으로 두 영역의 별칭 사용을 분리할 수 없다. Alias는 보안 경계가 아니며 상대 경로 import를 차단하지 않는다. 엄격한 의존성 검사는 필요 시 ESLint 등의 별도 규칙으로 검토한다.

### 10.2. TypeScript 설정

최상위 tsconfig.json의 프로젝트 참조는 변경하지 않는다. 기존 Node 및 Web 프로젝트 설정을 유지하면서 paths와 include를 확장한다.

| 설정 파일          | paths 매핑                                                                       | include 추가    |
| ------------------ | -------------------------------------------------------------------------------- | --------------- |
| tsconfig.node.json | @main/* → ./src/main/_, @preload/_ → ./src/preload/_, @shared/_ → ./src/shared/* | src/shared/**/* |
| tsconfig.web.json  | @renderer/* → ./src/renderer/src/_, @shared/_ → ./src/shared/*                   | src/shared/**/* |

기존 extends, composite, types, jsx 및 include 항목을 유지한다. 별도의 baseUrl은 추가하지 않는다. 구체적인 설정은 사용자가 제출하고 타입 검사를 통과한 구성과 동일하다.

### 10.3. electron-vite 설정

electron.vite.config.ts의 main, preload, renderer 설정별 resolve.alias에 해당 경로를 등록한다. React 플러그인은 Renderer에서만 사용한다.

```typescript
import { resolve } from 'path'
import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  main: {
    resolve: {
      alias: {
        '@main': resolve('src/main'),
        '@shared': resolve('src/shared')
      }
    }
  },
  preload: {
    resolve: {
      alias: {
        '@preload': resolve('src/preload'),
        '@shared': resolve('src/shared')
      }
    }
  },
  renderer: {
    resolve: {
      alias: {
        '@renderer': resolve('src/renderer/src'),
        '@shared': resolve('src/shared')
      }
    },
    plugins: [react()]
  }
})
```

위 코드는 실습 중 검토하고 수정하도록 안내한 최종 목표 설정이다. TypeScript의 paths는 정적 모듈 해석을 담당하고, Vite의 별칭은 개발 및 빌드 시 모듈 해석에 사용된다. 두 설정의 경로 매핑을 일관되게 유지한다.

### 10.4. 공통 모듈 검증

실습에서는 src/shared/constants/app.constants.ts에 공통 상수 APP_NAME을 정의하고, Main, Preload, Renderer에서 동일한 상수를 @shared 별칭으로 import하여 정상 동작을 확인하였다(사용자 실행 결과 보고 기준).

```typescript
import { APP_NAME } from '@shared/constants/app.constants'
```

| 검증 항목                               | 검증 결과             |
| --------------------------------------- | --------------------- |
| npm run typecheck (Node 및 Web)         | 사용자 정상 완료 보고 |
| npm run dev                             | 사용자 정상 실행 보고 |
| Main에서 APP_NAME 참조 및 터미널 출력   | 사용자 정상 동작 보고 |
| Preload의 window.api.appName 참조       | 사용자 정상 동작 보고 |
| Renderer에서 APP_NAME 참조 및 화면 표시 | 사용자 정상 동작 보고 |

검증 결과는 사용자 로컬 환경의 보고를 바탕으로 기록하였다. 최종 수정 소스 전문과 실행 로그는 직접 확인하지 않았다. @main, @preload, @renderer의 실제 신규 import 동작 및 프로덕션 빌드는 이번 공통 모듈 검증 범위가 아니므로 실습 02-08에서 추가 확인하였다(12절 참조).

## 11. 공통 IPC 채널 및 API 계약

### 11.1. 확정 규칙

- 채널명은 {namespace}:{action} 형식이며 행위는 camelCase로 작성한다.
- IPC_CHANNELS 객체를 업무별로 그룹화하고 as const를 적용하여 중앙 정의를 유지한다.
- 객체형 DTO 및 API Contract는 interface를 기본으로 하고 상태 유니온 타입 등은 type을 사용한다.
- 타입 전용 참조에는 import type을 사용한다.
- 앱 수준 DTO는 shared/dtos/, 앱 수준 계약은 shared/ipc/contracts/에 위치한다. 업무별 데이터 계약은 기존 shared/modules/{업무}/ 구조를 따른다.

### 11.2. 실습 02-07 당시 파일 구조

```text
src/
├── main/
│   └── index.ts
├── preload/
│   ├── index.ts
│   ├── index.d.ts
│   └── apis/
│       └── app.api.ts
├── renderer/
│   └── src/
│       └── App.tsx
└── shared/
    ├── constants/
    │   └── app.constants.ts
    ├── dtos/
    │   └── app-info.dto.ts
    └── ipc/
        ├── channels.ts
        ├── api.contract.ts
        └── contracts/
            └── app.api.contract.ts
```

### 11.3. 구현된 계약

| 채널                | 공개 API                                | 반환 타입                           |
| ------------------- | --------------------------------------- | ----------------------------------- |
| app:getVersion      | window.api.app.getVersion()             | Promise<ApiResult<string>>          |
| app:getInfo         | window.api.app.getInfo()                | Promise<ApiResult<AppInfoResponse>> |
| logging:reportError | window.api.logging.reportError(request) | Promise<ApiResult<void>>            |

AppInfoResponse는 name과 version 문자열 필드를 가지며, AppAPI는 두 조회 메서드를 정의한다. 최상위 API 인터페이스의 app 속성은 AppAPI 타입이며, Stage 04-01에서 logging 속성(LoggingAPI)을 추가하였다.

```mermaid
flowchart LR
    R["Renderer · Window.api : API"] --> P["Preload · api : API"]
    P --> AP["appApi : AppAPI"]
    AP --> M["Main IPC Handler"]
    AP -.-> S["Shared · IPC_CHANNELS"]
    M -.-> S
```

실제 노출 객체는 { app: appApi, logging: loggingApi } 형태로 구성하고, 전역 타입 선언과 구현체가 동일한 API 계약을 사용하도록 한다. 전역 타입 선언 자체는 런타임 객체를 생성하지 않는다. app 네임스페이스 누락 문제는 객체 구조를 수정하여 해결하였다.

### 11.4. 검증 결과 및 제한 사항

사용자 보고 기준으로 기본 IPC 호출 두 개, 존재하지 않는 메서드 접근, 부정확한 반환 타입 사용, DTO에 없는 속성 접근의 타입 오류 확인, 임시 코드 제거 및 최종 타입 검사·앱 실행이 완료되었다.

정적 계약은 런타임 IPC 응답 자체를 검증하지 않으므로 Main 경계의 데이터 검증이 필요하다. 공통 오류 처리 전략은 실습 02-09에서 구현하였다. 전체 업무 채널 계약 및 런타임 데이터 검증은 후속 단계에 해당한다. 프로덕션 번들 검증은 실습 02-08에서 수행하였다.

상세 채널 명세, DTO 필드, 계약 코드 및 검증 결과는 [IPC 인터페이스 명세서](../05-interface/ipc-specification.md)를 참조한다.

## 12. 초기 코드 리팩토링 및 구현 검증

### 12.1. Stage 02 당시 구현된 소스 구조

실습 02-08~10에서는 설계한 구조 중 기존 기능, 공통 오류 처리 및 보안에 필요한 파일만 구현하였다. 아래는 실습에서 확인한 핵심 파일 기준이며 모든 보조 파일과 자산을 포함하는 전체 파일 목록은 아니다.

```text
src/
├── main/
│   ├── index.ts
│   ├── bootstrap/
│   │   └── bootstrap.ts
│   ├── windows/
│   │   └── main-window.ts
│   ├── config/
│   │   └── security.config.ts
│   ├── common/
│   │   ├── errors/
│   │   │   ├── app.error.ts
│   │   │   └── error-handler.ts
│   │   └── security/
│   │       ├── external-url.validator.ts
│   │       └── ipc-sender.validator.ts
│   └── ipc/
│       ├── register-handlers.ts
│       ├── handlers/
│       │   └── app.handler.ts
│       └── wrappers/
│           └── ipc-handler.wrapper.ts
├── preload/
│   ├── index.ts
│   ├── index.d.ts
│   └── apis/
│       └── app.api.ts
├── renderer/
│   ├── index.html
│   └── src/
│       ├── main.tsx
│       ├── env.d.ts
│       ├── App.tsx
│       └── hooks/
│           └── useAppInfo.ts
└── shared/
    ├── constants/
    │   └── app.constants.ts
    ├── dtos/
    │   └── app-info.dto.ts
    ├── errors/
    │   ├── error-codes.ts
    │   └── error.types.ts
    └── ipc/
        ├── channels.ts
        ├── api.contract.ts
        ├── ipc.types.ts
        ├── ipc-result.ts
        └── contracts/
            └── app.api.contract.ts
```

위 목록은 Stage 02 시점의 기록이다. Stage 03 DB 인프라 및 엔티티는 데이터베이스 설계서, 공통 로깅 확장은 12.5절을 참조한다. 공통 UI 및 라우터는 후속 구현 범위이다.

### 12.2. Main Process 책임 분리

| 파일                                           | 구현 책임                                                                                   |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------- |
| main/index.ts                                  | app.whenReady(), activate, window-all-closed 및 초기화 호출                                 |
| main/bootstrap/bootstrap.ts                    | App User Model ID 설정, IPC 중앙 등록, browser-window-created 이벤트 등록, 최초 윈도우 생성 |
| main/windows/main-window.ts                    | BrowserWindow 설정, 화면 표시, 외부 링크 처리, 개발·프로덕션 화면 로딩                      |
| main/ipc/register-handlers.ts                  | 개별 Handler 등록 함수 중앙 연결                                                            |
| main/ipc/handlers/app.handler.ts               | app:getVersion 및 app:getInfo 등록, wrapper 적용                                            |
| main/ipc/wrappers/ipc-handler.wrapper.ts       | 발신자 검증 및 처리 결과·예외를 ApiResult로 통합                                            |
| main/config/security.config.ts                 | HTTPS Origin 허용 목록                                                                      |
| main/common/security/external-url.validator.ts | 외부 URL 허용 여부 검증                                                                     |
| main/common/security/ipc-sender.validator.ts   | 신뢰 대상 등록, URL·Frame·Origin 검증                                                       |
| main/common/errors/                            | AppError 및 handleError 구현                                                                |

```mermaid
flowchart TD
    I["index.ts · 생명주기"] --> B["bootstrap()"]
    B --> R["registerIpcHandlers()"]
    R --> A["registerAppHandlers()"]
    B --> W["윈도우 이벤트 등록 및 createWindow()"]
    I -->|"activate · 필요 시"| C["createWindow()"]
```

최초 실행 시 bootstrap을 한 번 수행하고, 윈도우 재생성 시 createWindow만 호출하여 IPC 등록을 반복하지 않는다. 기존 초기화 순서는 유지하며, 데이터베이스 및 마이그레이션 초기화는 이후 단계에서 추가한다. 일부 초기 생명주기 로그는 사용자가 제출한 리팩토링 코드에서 제거되었다. 로그 전략은 후속 공통 기능 설계에서 정리한다.

실습 02-10에서 BrowserWindow sandbox 활성화, contextIsolation·nodeIntegration·webSecurity 명시, 외부 URL Allowlist, 페이지 이동 제한 및 화면 로딩 전 신뢰 대상 등록을 적용하였다. 구체적 정책은 [ADR-0003](adr/0003-electron-security-strategy.md)에 기록한다.

### 12.3. Renderer 및 IPC 호출 흐름

```mermaid
flowchart LR
    A["App.tsx<br/>UI 표시"] --> H["useAppInfo.ts<br/>조회 및 상태"]
    H --> P["window.api.app.getInfo()"]
    P --> PA["Preload · appApi"]
    PA -->|"app:getInfo"| M["Main · app.handler.ts"]
    M -.->|"ApiResult<AppInfoResponse>"| PA
    PA -.-> H
    H -.-> A
```

useAppInfo는 data (AppInfoResponse 또는 null), isLoading (boolean), error (string 또는 null)를 반환한다. 최초 조회에서 성공이면 data를 설정하고, 실패 객체이면 error.message를 저장한다. IPC reject는 catch에서 통신 오류 메시지로 처리하고 finally에서 로딩 상태를 해제한다. App.tsx는 로딩·오류·정상 상태에 따라 표시한다. 컴포넌트 해제 후 응답 처리 및 재시도 정책은 후속 설계에서 보완한다.

### 12.3.1. 공통 응답 및 예외 처리

ADR-0002에서 Main 내부 예외 + IPC 경계 Result 변환(C안)을 채택하였다. Handler의 업무 콜백은 데이터 반환 또는 AppError/기타 예외를 발생시킨다. withIpcHandler는 성공 시 success(), 예외 시 handleError()를 호출한다. 예상하지 못한 예외는 Main에서 기록하고 일반화한 메시지를 전달한다. Preload는 결과를 그대로 반환하고 Renderer는 success 분기와 Promise reject 처리를 분리한다. Stage 02 wrapper는 IpcMainInvokeEvent를 검증하고 성공 시 인자 없는 콜백을 실행했다. Stage 04-01에서는 Rest Parameter를 추가해 인자 전달을 지원하고 Logging Handler에 런타임 검증을 적용하였다(12.5절). 업무 공통 Schema 검증 및 업무 트랜잭션 설계는 후속 범위이다.

### 12.4. 검증 결과

| 검증 항목               | 검증 방식                                       | 결과               |
| ----------------------- | ----------------------------------------------- | ------------------ |
| Main 초기화 및 기존 IPC | npm run dev, 공개 API 호출                      | 정상 (사용자 보고) |
| Renderer 이름·버전 표시 | 개발 및 빌드 결과 화면                          | 정상 (사용자 보고) |
| 프로세스별 Alias        | @main, @preload, @renderer, @shared 실제 import | 정상 (사용자 보고) |
| 정적 타입 검사          | npm run typecheck                               | 완료 (사용자 보고) |
| 코드 규칙 검사          | npm run lint                                    | 완료 (사용자 보고) |
| 프로덕션 번들           | npx electron-vite build                         | 완료 (사용자 보고) |
| 빌드 결과 미리보기      | npm run start                                   | 정상 (사용자 보고) |

기존 기능을 유지하면서 책임 분리를 완료하였다. 위 검증은 사용자 로컬 환경의 완료 보고를 근거로 기록하며, 최종 소스 전문이나 실행 로그 및 출력 파일을 별도로 확인한 것은 아니다. Windows 설치 파일 생성·설치·배포 검증은 이번 범위에 포함되지 않는다.

### 12.5. Stage 04-01 공통 로깅 확장

아래는 이번 실습으로 추가 또는 변경된 주요 파일이다. 기존 Stage 03 DB 인프라와 업무 엔티티는 유지한다.

```text
src/
├── main/
│   ├── common/
│   │   └── logging/
│   │       └── logger.ts
│   └── ipc/
│       ├── handlers/
│       │   └── logging.handler.ts
│       ├── register-handlers.ts
│       └── wrappers/
│           └── ipc-handler.wrapper.ts
├── preload/
│   ├── apis/
│   │   └── logging.api.ts
│   └── index.ts
├── renderer/src/
│   ├── common/
│   │   ├── components/
│   │   │   └── ErrorBoundary.tsx
│   │   └── logging/
│   │       ├── renderer-logger.ts
│   │       └── global-error-handler.ts
│   └── main.tsx
└── shared/
    ├── dtos/
    │   └── renderer-error.dto.ts
    └── ipc/
        ├── channels.ts
        ├── api.contract.ts
        └── contracts/
            └── logging.api.contract.ts
```

| 파일                                                  | 책임                                                           |
| ----------------------------------------------------- | -------------------------------------------------------------- |
| `main/common/logging/logger.ts`                       | 공통 electron-log 설정, 레벨, 포맷, 경로, 로테이션             |
| `main/ipc/handlers/logging.handler.ts`                | 오류 보고 등록, unknown 요청 Type Guard 및 Renderer Scope 기록 |
| `main/ipc/wrappers/ipc-handler.wrapper.ts`            | Generic Tuple 인자 전달, Sender 검증, ApiResult 변환           |
| `preload/apis/logging.api.ts`                         | 명시된 REPORT_ERROR 채널 invoke                                |
| `renderer/src/common/logging/renderer-logger.ts`      | 오류 유형 분류, IPC 호출, 로깅 실패 처리                       |
| `renderer/src/common/logging/global-error-handler.ts` | 전역 error·unhandledrejection 이벤트 등록 및 해제              |
| `renderer/src/common/components/ErrorBoundary.tsx`    | React 오류 기록 및 대체 화면                                   |
| `renderer/src/main.tsx`                               | 오류 이벤트 초기화, HMR 해제, App Error Boundary 적용          |
| `shared/dtos/renderer-error.dto.ts`                   | 런타임 허용 값 배열 및 파생 타입, 요청 DTO                     |
| `shared/ipc/contracts/logging.api.contract.ts`        | LoggingAPI 계약                                                |

Main 기존 console 호출을 공통 인스턴스의 Scope 기반 로그로 전환했다. `index.ts`, 공통 오류·보안 검사기, DB 생명주기·마이그레이션, Window 모듈이 해당 인스턴스를 참조한다. `API` 객체는 `app: appApi` 및 `logging: loggingApi`를 노출하며 기존 `index.d.ts`는 동일 통합 계약을 참조한다.

검증: 최종 소스 확인, Node/Web 타입 검사 및 ESLint 종료 코드 0. Renderer 실행 검증은 사용자 보고 기준이다. 운영 레벨·로테이션·최종 빌드·커밋은 미검증이다. 상세 정책은 [ADR-0004](adr/0004-logging-strategy.md)를 참조한다.

## 13. 후속 설계 및 반영 계획

| 단계    | 내용                                     | 상태                                              |
| ------- | ---------------------------------------- | ------------------------------------------------- |
| 02-02-A | 핵심 업무 모듈 및 경계 정의              | 설계 완료                                         |
| 02-02-B | Main Process 구조 및 모듈 내부 계층 정의 | 설계 완료                                         |
| 02-03   | Preload 상세 구조                        | 설계 완료                                         |
| 02-04   | Renderer 상세 구조                       | 설계 완료                                         |
| 02-05   | Shared 상세 구조                         | 설계 완료                                         |
| 02-06   | Path Alias                               | 설정 및 @shared 개발 환경 검증 완료 (사용자 보고) |
| 02-07   | 공통 타입 및 IPC 채널 설계               | 기본 API 계약 구현 및 사용자 검증 완료            |
| 02-08   | 기존 코드 리팩토링 및 구조 반영 검증     | 완료 (사용자 보고)                                |
| 02-09   | 공통 오류 처리 설계                      | 구현·사용자 검증 완료                             |
| 02-10   | 최종 아키텍처 검토, 보안 정책 구현       | 코드 검토·사용자 검증 완료, Git 반영 대기         |

본 문서에서 구체화한 상위 디렉터리 및 예시 파일명은 설계 기준으로 제안한 것이다. 확정된 6개 업무 모듈, 모듈 내부 계층별 구조, bootstrap 분리, infrastructure/database 배치 및 Preload의 업무별 네임스페이스·API 파일 분리, Renderer의 기능 중심 구조·Feature 내부 Pages·Hook 직접 호출·공통 UI 분리, Shared의 업무 중심 구조·중앙 IPC 영역·역할별 하위 디렉터리 및 Path Alias 정책과 구분하여 변경 가능성을 남긴다. Path Alias 설정 및 @shared 검증은 사용자 로컬 환경에서 수행했다고 보고되었다. 기본 IPC 계약 및 타입 검증도 사용자 로컬 환경에서 완료했다고 보고되었다. 초기 구조 리팩토링 및 프로덕션 번들·미리보기 검증은 사용자 로컬 환경에서 완료했다고 보고되었다. 공통 오류 처리의 정상 응답, 업무 예외, 시스템 예외, IPC 통신 오류 및 정상 코드 복구는 사용자 보고 기준으로 확인하였다. 최종 명령별 로그는 직접 확인하지 않았다. 실습 02-10에서 사용자 제출 tree 및 import 목록을 검토하였으며, 이후 보안 관련 파일 추가 구조는 부분 코드와 완료 보고에 근거한다. 최종 전체 파일 및 명령 로그는 직접 점검하지 않았다. 보안 검증은 ADR-0003 참조. 업무별 상세 IPC 계약, Windows 설치 파일 검증 및 이번 문서의 Git 커밋은 아직 확인하지 않았다.

## 14. 변경 이력

| 버전   | 날짜       | 변경 내용                                                                                   |
| ------ | ---------- | ------------------------------------------------------------------------------------------- |
| v0.1.0 | 2026-12-18 | 핵심 업무 모듈 및 Main Process 구조 설계 기록. bootstrap 분리, infrastructure/database 배치 |
| v0.2.0 | 2026-12-18 | Preload의 업무별 API 네임스페이스, 파일 구조, 책임 및 보안 경계 추가                        |
| v0.3.0 | 2026-12-18 | Renderer 기능 중심 구조, 화면 배치, 데이터 접근, 공통 UI 및 상태 관리 방향 추가             |
| v0.4.0 | 2026-12-18 | Shared 업무별 데이터 계약 및 중앙 IPC 통신 영역, 프로세스 간 타입·의존성 원칙 추가          |
| v0.5.0 | 2026-12-18 | 프로세스별 Path Alias 정책, TypeScript·electron-vite 설정 및 @shared 검증 결과 추가         |
| v0.6.0 | 2026-12-18 | 기본 IPC 채널·DTO·API 계약 및 타입 연동 설계, 사용자 검증 결과 추가                         |
| v0.7.0 | 2026-12-21 | 초기 코드 리팩토링 실구조, 책임 분리 및 Alias·정적 검사·프로덕션 번들 검증 결과 추가        |
| v0.8.0 | 2026-12-21 | ADR-0002 공통 응답·예외 처리 결정, 공통 파일 구조, API 반환 타입 및 Renderer 상태 처리 반영 |
| v1.0.0 | 2026-12-22 | Stage 02 기준선, 최종 구조 및 보안 파일·발신자 검증 반영                                    |
| v1.1.0 | 2026-12-31 | Stage 04-01 공통 로깅, Renderer 오류 감지, IPC 계약 및 구조 반영                            |
