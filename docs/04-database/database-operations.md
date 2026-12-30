# IT Assets Manager - 데이터베이스 운영 및 검증 v1.0

## 1. 목적 및 적용 범위

Stage 03에서 구현한 Electron Main Process의 SQLite 연결 관리, 마이그레이션 및 운영 설정을 정의한다. 본 문서는 실제 프로젝트 소스와 실습에서 확인된 결과를 기준으로 정리한다. 아직 구현하지 않은 업무 기능 및 백업·복원은 별도로 표시한다.

관련 문서: [database-design.md](database-design.md), [database-schema.dbml](database-schema.dbml), [database-schema.sql](database-schema.sql).

## 2. 기술 구성

| 항목            | 구성                                                                              |
| --------------- | --------------------------------------------------------------------------------- |
| 실행 환경       | Electron + TypeScript, Windows 로컬 애플리케이션                                  |
| RDBMS           | SQLite (실습에서 확인한 런타임 버전 3.54.1)                                       |
| 드라이버        | better-sqlite3                                                                    |
| ORM             | TypeORM Data Mapper                                                               |
| 연결 위치       | Electron Main Process                                                             |
| 스키마 관리     | 명시적 Migration, synchronize 비활성화                                            |
| 데코레이터 지원 | reflect-metadata, experimentalDecorators, emitDecoratorMetadata, Main Process SWC |

프로젝트 패키지의 선언 버전은 package.json을, 정확한 설치 버전은 package-lock.json 및 npm ls 결과를 기준으로 한다.

## 3. 파일별 역할

| 경로 (src/main 기준)                 | 역할                                                    |
| ------------------------------------ | ------------------------------------------------------- |
| infra/database/database.config.ts    | 데이터베이스 디렉터리와 파일 경로 결정                  |
| infra/database/data-source.ts        | 드라이버, Entity 12개, Migration 2개 등록               |
| infra/database/database.lifecycle.ts | 연결 초기화, 참조 조회, 종료, 실패 시 연결 정리         |
| infra/database/database.pragmas.ts   | SQLite 운영 PRAGMA 적용                                 |
| infra/database/database.migration.ts | 미적용 Migration 실행 및 결과 로그                      |
| infra/database/migrations/           | 버전별 스키마 변경 코드                                 |
| modules/*/entities/                  | 12개 업무 Entity 및 관계 정의                           |
| bootstrap/bootstrap.ts               | DB 초기화, Migration, IPC 등록 및 윈도우 생성 순서 제어 |
| index.ts                             | Electron 생명주기, 초기화 실패 처리, 종료 시 DB 정리    |

## 4. 데이터베이스 파일 위치

database.config.ts는 Electron app.getPath('userData') 아래 database 디렉터리를 사용한다. 개발·배포 파일은 app.isPackaged 값으로 구분하며 NODE_ENV로 구분하지 않는다.

| 조건                   | 파일명                   |
| ---------------------- | ------------------------ |
| app.isPackaged = false | it-assets-manager-dev.db |
| app.isPackaged = true  | it-assets-manager.db     |

현재 실습 환경의 개발 경로 예시: %APPDATA%\it-assets-manager\database\it-assets-manager-dev.db. 실제 상위 경로는 Electron의 userData 설정을 따른다. 개발·배포 간 데이터베이스 파일을 혼용하지 않는다.

## 5. 시작 및 종료 흐름

```mermaid
flowchart TD
    A["app.whenReady()"] --> B["bootstrap()"]
    B --> C["initializeDatabase()"]
    C --> D["mkdir recursive"]
    D --> E["createDataSource()"]
    E --> F["source.initialize()"]
    F --> G["applyDatabasePragmas(source)"]
    G --> H["전역 DataSource 할당"]
    H --> I["runDatabaseMigrations()"]
    I --> J["registerIpcHandlers()"]
    J --> K["createWindow()"]
    F -->|실패| X["초기화 실패 처리"]
    G -->|실패| X
    I -->|실패| X
    X --> Y["연결 정리 및 app.quit()"]
```

초기화 혹은 PRAGMA 설정 실패 시 초기화된 로컬 DataSource를 정리하고 최초 예외를 전파한다. Migration 실패 시 Bootstrap의 이후 IPC 등록 및 윈도우 생성은 진행하지 않는다. index.ts의 초기화 예외 처리에서 앱 종료를 요청한다.

will-quit 이벤트에서는 canQuit 및 isClosingDatabase 플래그로 종료 재진입을 제어하고 closeDatabase() 완료 후 앱 종료를 진행한다. 종료 오류가 발생하면 로그를 기록하고 종료를 계속한다.

## 6. 운영 설정

| 설정                      | 값          | 목적                           |
| ------------------------- | ----------- | ------------------------------ |
| PRAGMA busy_timeout       | 5000ms      | 일시적인 잠금 대기             |
| PRAGMA journal_mode       | WAL         | 읽기·쓰기 동시성 개선          |
| PRAGMA synchronous        | FULL (2)    | 커밋 데이터 내구성 우선        |
| PRAGMA foreign_keys       | ON (1)      | 참조 무결성 활성화             |
| PRAGMA wal_autocheckpoint | 1000 페이지 | 기본값 사용, 명시적 변경 없음  |
| synchronize               | false       | ORM 자동 스키마 변경 방지      |
| migrationsRun             | false       | 명시적 실행 순서 유지          |
| logging                   | false       | 일반 TypeORM SQL 로그 비활성화 |

적용 SQL은 연결 초기화 직후, Migration 실행 전 순서대로 수행한다.

```sql
PRAGMA busy_timeout = 5000;
PRAGMA journal_mode = WAL;
PRAGMA synchronous = FULL;
PRAGMA foreign_keys = ON;
```

설정 확인은 Migration 완료 이후 아래의 조회 SQL을 사용한다. busy_timeout의 SQLite 결과 컬럼명은 timeout이다.

| 조회 SQL                   | 반환 컬럼          | 기대값 |
| -------------------------- | ------------------ | ------ |
| PRAGMA journal_mode;       | journal_mode       | wal    |
| PRAGMA synchronous;        | synchronous        | 2      |
| PRAGMA busy_timeout;       | timeout            | 5000   |
| PRAGMA foreign_keys;       | foreign_keys       | 1      |
| PRAGMA wal_autocheckpoint; | wal_autocheckpoint | 1000   |

WAL은 동시에 여러 쓰기 트랜잭션을 실행하는 방식이 아니다. DB가 위치한 로컬 파일시스템을 사용하고, 트랜잭션을 짧게 유지한다. better-sqlite3는 동기식 드라이버이므로 긴 잠금 대기 및 대량 작업은 Main Process 응답성에도 영향을 줄 수 있다.

## 7. Migration 실행 정책

| 순서 | 클래스                                 | 변경 내용                                                             |
| ---: | -------------------------------------- | --------------------------------------------------------------------- |
|    1 | InitialSchema1798505962798             | 최초 업무 테이블 12개, 인덱스 24개, CHECK 32개 생성                   |
|    2 | ConvertDetailFieldsToJson1798589639801 | 하드웨어 및 유지보수 상세정보 JSON 형식 검증 추가 (CHECK 36개로 증가) |

runDatabaseMigrations()에서 dataSource.runMigrations({ transaction: 'all' })를 호출한다. TypeORM의 migrations 테이블로 실행 이력을 관리하며, 이미 적용한 Migration은 수정하지 않고 후속 Migration을 추가한다.

- 신규 설치: 두 Migration을 순차 적용한다.
- 기존 설치: 미적용 Migration만 실행된다.
- 적용 전 백업 및 개발 DB 검증을 우선한다.
- reference SQL은 빈 DB에 대한 최종 스키마 정의로, 운영 DB에 직접 실행하는 Migration이 아니다.
- down() 구현은 이전 스키마를 복원하는 용도이며 최초 스키마 down()은 업무 테이블을 삭제할 수 있다. 실데이터 DB에서 임의로 실행하지 않는다. 실제 down() 실행 검증은 아직 하지 않았다.

Migration 이력 조회:

```sql
SELECT id, timestamp, name
FROM migrations
ORDER BY id;
```

## 8. 초기 데이터 정책

업무 테이블은 최초 설치 시 비어 있는 상태가 정상이다. Seed Migration 및 Seeder는 사용하지 않는다.

| 기능          | 필요한 선행 기준정보     |
| ------------- | ------------------------ |
| 직원 등록     | 부서                     |
| 자산 등록     | 자산 유형                |
| 자산 지급     | 자산, 직원 또는 부서     |
| 라이선스 등록 | 소프트웨어 제품          |
| 라이선스 할당 | 라이선스, 직원 또는 자산 |
| 유지보수 등록 | 자산                     |

선행 데이터가 없을 때의 화면 안내 및 Service 검증은 해당 업무 기능 구현 Stage에서 추가한다. 개별 업무 기준정보는 사용자 직접 등록으로 관리한다.

## 9. 검증 기록 및 재검증 절차

| 검증 항목                            | 결과 및 근거                                                                  |
| ------------------------------------ | ----------------------------------------------------------------------------- |
| TypeScript 검사 및 앱 실행           | 사용자가 실습에서 정상 실행 확인                                              |
| 최초 Migration                       | 사용자 실행 로그에서 1개 적용 확인                                            |
| 초기 Migration 재실행                | 사용자 로그에서 0개 확인                                                      |
| JSON 변경 Migration                  | 사용자 정상 적용 확인                                                         |
| 실제 최초 스키마 수량                | 사용자 로그로 업무 테이블 12, 컬럼 89, FK 16, 명시적 인덱스 24, CHECK 32 확인 |
| 최종 스키마 수량                     | 최종 reference SQL을 별도 인메모리 SQLite에 실행: 12/89/16/24/36              |
| Foreign key                          | 사용자 초기 검사 시 활성화 1, 위반 행 0 확인                                  |
| 데이터베이스 무결성                  | 사용자 초기 검사 및 최종 reference SQL 인메모리 검사: ok                      |
| 운영 PRAGMA                          | 사용자 최종 확인: 5개 정상                                                    |
| 연결 종료 / Bootstrap 정리           | 사용자 정상 실행 확인, 현재 소스에서 임시 검증 코드 제거 확인                 |
| 제약조건 위반 동작 테스트            | 사용자 결정에 따라 실습 08-08 생략; 업무 기능 테스트 시 검증 예정             |
| Migration down() 및 신규 패키지 설치 | 실제 환경 별도 검증 예정                                                      |
| 최종 lint / Git Commit               | 사용자 최종 수행 및 결과 확인 필요                                            |

최종 reference SQL 검증은 실제 개발 DB를 변경하지 않고 수행했다. 사용자 개발 DB의 최종 제약조건 수와 무결성을 다시 직접 검사한 결과로 해석하지 않는다.

### 읽기 전용 조회 SQL

```sql
SELECT name, sql
FROM sqlite_master
WHERE type = 'table'
  AND name NOT LIKE 'sqlite_%'
  AND name <> 'migrations'
ORDER BY name;

PRAGMA foreign_keys;
PRAGMA foreign_key_check;
PRAGMA integrity_check;
```

업무 테이블별 PRAGMA table_info, foreign_key_list, index_list 결과를 확인하고 명시적 인덱스는 index_list의 origin='c'만 집계한다. CHECK 제약조건은 현재 DDL의 CHECK 구문 개수로 집계할 수 있으나 일반 SQL 파서 대용으로 사용하지 않는다.

## 10. 장애 대응 및 백업 원칙

- 초기화 실패 시 [Bootstrap] Initialization failed 로그에서 원인을 파악한다. DB 파일을 임의 삭제하거나 적용된 Migration을 수정하지 않는다.
- [Database] Failed to close connection 로그가 발생하면 실제 연결 및 파일 상태를 확인한다.
- 실행 중 WAL/SHM 보조 파일이 존재할 수 있고 정상 종료 시 제거될 수 있다. 파일 존재 여부가 WAL 설정 검증의 기준은 아니다.
- 실행 중 원본 DB 파일만 단순 복사하지 않는다. SQLite Backup API 등 일관된 스냅샷 방식 또는 모든 연결이 안전하게 종료된 상태에서의 백업을 고려한다.
- 백업/복원 구현, 검증된 복구 절차 및 배포 업데이트 테스트는 Stage 12~14의 범위로 남긴다.

## 11. Stage 03 종료 체크리스트

- [x] 요구사항, 논리 모델 및 물리 스키마 설계
- [x] 12개 Entity 및 관계 구현
- [x] DataSource, 생명주기, Migration 실행 구조 구현
- [x] JSON 상세정보 설계 및 변경 Migration 구현
- [x] 초기 데이터 미등록 정책 확정
- [x] SQLite 운영 PRAGMA 적용 및 사용자 실행 검증
- [x] Bootstrap 임시 검증 코드 제거
- [x] 최종 설계 및 운영 문서 작성
- [ ] 프로젝트 docs/04-database에 최종 문서 반영
- [ ] npm run typecheck / npm run lint / npm run dev 최종 검증
- [ ] Git 변경사항 검토 후 Stage 03 Commit

Stage 04에서는 Repository/Service 패턴, 트랜잭션 경계, DTO 유효성 검증, DB 오류 변환과 Renderer 공통 개발 기반을 구축한다. JSON 내부 필드와 용량 합계의 정합성 및 다중 테이블 업무 규칙은 해당 Service 구현 시 적용한다.

## 참고 자료

- [SQLite WAL](https://www.sqlite.org/wal.html)
- [SQLite PRAGMA](https://www.sqlite.org/pragma.html)
