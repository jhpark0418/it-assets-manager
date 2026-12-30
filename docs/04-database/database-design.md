# IT Assets Manager - 물리적 데이터베이스 설계 v1.2

## 설계 원칙

SQLite / better-sqlite3 / TypeORM Data Mapper. Main Process 전용 DB 접근. 정수 자동 생성 PK; 하드웨어 공유 PK. 날짜 TEXT(YYYY-MM-DD), Boolean INTEGER(0/1), Enum TEXT 및 CHECK. 모든 FK 삭제/수정 RESTRICT. 선택값 NULL, 문자열 trim, 날짜 유효성은 Service에서 검증. 운영에서는 migration 사용, synchronize 비활성화. DBML에서 생략된 부분/표현식 인덱스는 SQL 기준.

## 테이블 명세

### departments

| 컬럼      | 타입    | 속성          | DEFAULT |
| --------- | ------- | ------------- | ------- |
| id        | INTEGER | PK 자동 생성  | -       |
| name      | TEXT    | NOT NULL      | -       |
| parent_id | INTEGER | NULL 허용, FK | -       |

- FK parent_id → departments.id (RESTRICT)
- CHECK ck_departments_name: `trim(name)<>''`
- CHECK ck_departments_parent_id: `parent_id IS NULL OR parent_id<>id`

### employees

| 컬럼             | 타입    | 속성         | DEFAULT  |
| ---------------- | ------- | ------------ | -------- |
| id               | INTEGER | PK 자동 생성 | -        |
| name             | TEXT    | NOT NULL     | -        |
| department_id    | INTEGER | NOT NULL, FK | -        |
| position         | TEXT    | NULL 허용    | -        |
| status           | TEXT    | NOT NULL     | 'ACTIVE' |
| hire_date        | TEXT    | NULL 허용    | -        |
| resignation_date | TEXT    | NULL 허용    | -        |
| note             | TEXT    | NULL 허용    | -        |

- FK department_id → departments.id (RESTRICT)
- CHECK ck_employees_name: `trim(name)<>''`
- CHECK ck_employees_status: `status IN ('ACTIVE','RESIGNED')`
- CHECK ck_employees_dates: `hire_date IS NULL OR resignation_date IS NULL OR resignation_date>=hire_date`
- CHECK ck_employees_resignation: `status<>'ACTIVE' OR resignation_date IS NULL`

### asset_types

| 컬럼         | 타입    | 속성         | DEFAULT |
| ------------ | ------- | ------------ | ------- |
| id           | INTEGER | PK 자동 생성 | -       |
| name         | TEXT    | NOT NULL     | -       |
| has_hardware | INTEGER | NOT NULL     | -       |

- CHECK ck_asset_types_name: `trim(name)<>''`
- CHECK ck_asset_types_has_hardware: `has_hardware IN (0,1)`

### assets

| 컬럼          | 타입    | 속성         | DEFAULT      |
| ------------- | ------- | ------------ | ------------ |
| id            | INTEGER | PK 자동 생성 | -            |
| asset_no      | TEXT    | NOT NULL     | -            |
| asset_type_id | INTEGER | NOT NULL, FK | -            |
| manufacturer  | TEXT    | NULL 허용    | -            |
| model         | TEXT    | NULL 허용    | -            |
| serial_no     | TEXT    | NULL 허용    | -            |
| status        | TEXT    | NOT NULL     | 'REGISTERED' |
| purchase_date | TEXT    | NULL 허용    | -            |
| disposal_date | TEXT    | NULL 허용    | -            |
| note          | TEXT    | NULL 허용    | -            |

- FK asset_type_id → asset_types.id (RESTRICT)
- CHECK ck_assets_asset_no: `trim(asset_no)<>''`
- CHECK ck_assets_status: `status IN ('REGISTERED','PREPARING','AVAILABLE','IN_USE','RETURNED','UNDER_REPAIR','DISPOSED','LOST')`
- CHECK ck_assets_dates: `purchase_date IS NULL OR disposal_date IS NULL OR disposal_date>=purchase_date`

### asset_hardware

| 컬럼           | 타입    | 속성                               | DEFAULT |
| -------------- | ------- | ---------------------------------- | ------- |
| asset_id       | INTEGER | PK/FK                              | -       |
| cpu            | TEXT    | NULL 허용                          | -       |
| gpu            | TEXT    | NULL 허용                          | -       |
| ram_gb         | INTEGER | NULL 허용                          | -       |
| ram_detail     | TEXT    | NULL 허용, JSON 배열 (simple-json) | -       |
| ssd_gb         | INTEGER | NULL 허용                          | -       |
| hdd_gb         | INTEGER | NULL 허용                          | -       |
| storage_detail | TEXT    | NULL 허용, JSON 배열 (simple-json) | -       |
| os             | TEXT    | NULL 허용                          | -       |
| ip_address     | TEXT    | NULL 허용                          | -       |
| mac_address    | TEXT    | NULL 허용                          | -       |

- FK asset_id → assets.id (RESTRICT)
- CHECK ck_asset_hardware_ram_gb: `ram_gb IS NULL OR (typeof(ram_gb)='integer' AND ram_gb>=0)`
- CHECK ck_asset_hardware_ssd_gb: `ssd_gb IS NULL OR (typeof(ssd_gb)='integer' AND ssd_gb>=0)`
- CHECK ck_asset_hardware_hdd_gb: `hdd_gb IS NULL OR (typeof(hdd_gb)='integer' AND hdd_gb>=0)`
- CHECK ck_asset_hardware_ram_detail: `CASE WHEN ram_detail IS NULL THEN 1 WHEN json_valid(ram_detail) THEN json_type(ram_detail) = 'array' ELSE 0 END`
- CHECK ck_asset_hardware_storage_detail: `CASE WHEN storage_detail IS NULL THEN 1 WHEN json_valid(storage_detail) THEN json_type(storage_detail) = 'array' ELSE 0 END`

### asset_assignments

| 컬럼              | 타입    | 속성          | DEFAULT |
| ----------------- | ------- | ------------- | ------- |
| id                | INTEGER | PK 자동 생성  | -       |
| asset_id          | INTEGER | NOT NULL, FK  | -       |
| employee_id       | INTEGER | NULL 허용, FK | -       |
| department_id     | INTEGER | NULL 허용, FK | -       |
| assigned_date     | TEXT    | NOT NULL      | -       |
| assignment_reason | TEXT    | NULL 허용     | -       |
| assignment_note   | TEXT    | NULL 허용     | -       |
| returned_date     | TEXT    | NULL 허용     | -       |
| return_reason     | TEXT    | NULL 허용     | -       |
| return_note       | TEXT    | NULL 허용     | -       |
| is_cancelled      | INTEGER | NOT NULL      | 0       |

- FK asset_id → assets.id (RESTRICT)
- FK employee_id → employees.id (RESTRICT)
- FK department_id → departments.id (RESTRICT)
- CHECK ck_asset_assignments_target: `(employee_id IS NOT NULL)<>(department_id IS NOT NULL)`
- CHECK ck_asset_assignments_dates: `returned_date IS NULL OR returned_date>=assigned_date`
- CHECK ck_asset_assignments_cancelled: `is_cancelled IN (0,1)`

### software_products

| 컬럼         | 타입    | 속성         | DEFAULT |
| ------------ | ------- | ------------ | ------- |
| id           | INTEGER | PK 자동 생성 | -       |
| name         | TEXT    | NOT NULL     | -       |
| version      | TEXT    | NULL 허용    | -       |
| manufacturer | TEXT    | NULL 허용    | -       |

- CHECK ck_software_products_name: `trim(name)<>''`

### software_accounts

| 컬럼     | 타입    | 속성         | DEFAULT |
| -------- | ------- | ------------ | ------- |
| id       | INTEGER | PK 자동 생성 | -       |
| provider | TEXT    | NOT NULL     | -       |
| email    | TEXT    | NOT NULL     | -       |
| purpose  | TEXT    | NULL 허용    | -       |
| note     | TEXT    | NULL 허용    | -       |

- CHECK ck_software_accounts_provider: `trim(provider)<>''`
- CHECK ck_software_accounts_email: `trim(email)<>''`

### software_licenses

| 컬럼         | 타입    | 속성          | DEFAULT |
| ------------ | ------- | ------------- | ------- |
| id           | INTEGER | PK 자동 생성  | -       |
| product_id   | INTEGER | NOT NULL, FK  | -       |
| account_id   | INTEGER | NULL 허용, FK | -       |
| license_type | TEXT    | NOT NULL      | -       |
| key_suffix   | TEXT    | NULL 허용     | -       |
| expiry_date  | TEXT    | NULL 허용     | -       |
| note         | TEXT    | NULL 허용     | -       |

- FK product_id → software_products.id (RESTRICT)
- FK account_id → software_accounts.id (RESTRICT)
- CHECK ck_software_licenses_type: `license_type IN ('RETAIL','SUBSCRIPTION','OTHER')`
- CHECK ck_software_licenses_key_suffix: `key_suffix IS NULL OR (length(key_suffix)=5 AND key_suffix NOT GLOB '*[^A-Z0-9]*')`

### software_license_assignments

| 컬럼          | 타입    | 속성          | DEFAULT |
| ------------- | ------- | ------------- | ------- |
| id            | INTEGER | PK 자동 생성  | -       |
| license_id    | INTEGER | NOT NULL, FK  | -       |
| asset_id      | INTEGER | NULL 허용, FK | -       |
| employee_id   | INTEGER | NULL 허용, FK | -       |
| assigned_date | TEXT    | NULL 허용     | -       |
| note          | TEXT    | NULL 허용     | -       |

- FK license_id → software_licenses.id (RESTRICT)
- FK asset_id → assets.id (RESTRICT)
- FK employee_id → employees.id (RESTRICT)
- CHECK ck_software_license_assignments_target: `(asset_id IS NOT NULL)<>(employee_id IS NOT NULL)`

### maintenance_logs

| 컬럼             | 타입    | 속성          | DEFAULT     |
| ---------------- | ------- | ------------- | ----------- |
| id               | INTEGER | PK 자동 생성  | -           |
| asset_id         | INTEGER | NOT NULL, FK  | -           |
| maintenance_type | TEXT    | NOT NULL      | -           |
| status           | TEXT    | NOT NULL      | 'REQUESTED' |
| requested_date   | TEXT    | NOT NULL      | -           |
| completed_date   | TEXT    | NULL 허용     | -           |
| requester_id     | INTEGER | NULL 허용, FK | -           |
| assignee_id      | INTEGER | NULL 허용, FK | -           |
| symptom          | TEXT    | NULL 허용     | -           |
| cause            | TEXT    | NULL 허용     | -           |
| action           | TEXT    | NULL 허용     | -           |
| repair_type      | TEXT    | NULL 허용     | -           |
| vendor_name      | TEXT    | NULL 허용     | -           |
| note             | TEXT    | NULL 허용     | -           |

- FK asset_id → assets.id (RESTRICT)
- FK requester_id → employees.id (RESTRICT)
- FK assignee_id → employees.id (RESTRICT)
- CHECK ck_maintenance_logs_type: `maintenance_type IN ('REPAIR','PREPARATION','COMPONENT_CHANGE','OTHER')`
- CHECK ck_maintenance_logs_status: `status IN ('REQUESTED','IN_PROGRESS','COMPLETED','CANCELLED')`
- CHECK ck_maintenance_logs_dates: `completed_date IS NULL OR completed_date>=requested_date`
- CHECK ck_maintenance_logs_completed: `(status='COMPLETED')=(completed_date IS NOT NULL)`
- CHECK ck_maintenance_logs_repair_type: `repair_type IS NULL OR repair_type IN ('INTERNAL','EXTERNAL')`
- CHECK ck_maintenance_logs_vendor: `vendor_name IS NULL OR repair_type IS 'EXTERNAL'`

### maintenance_component_changes

| 컬럼           | 타입    | 속성                               | DEFAULT |
| -------------- | ------- | ---------------------------------- | ------- |
| id             | INTEGER | PK 자동 생성                       | -       |
| maintenance_id | INTEGER | NOT NULL, FK                       | -       |
| component_type | TEXT    | NOT NULL                           | -       |
| change_type    | TEXT    | NOT NULL                           | -       |
| before_detail  | TEXT    | NULL 허용, JSON 객체 (simple-json) | -       |
| after_detail   | TEXT    | NULL 허용, JSON 객체 (simple-json) | -       |
| note           | TEXT    | NULL 허용                          | -       |

- FK maintenance_id → maintenance_logs.id (RESTRICT)
- CHECK ck_maintenance_component_changes_component: `component_type IN ('CPU','RAM','SSD','HDD','GPU','MOTHERBOARD','PSU','OTHER')`
- CHECK ck_maintenance_component_changes_change: `change_type IN ('ADD','REMOVE','REPLACE')`
- CHECK ck_maintenance_component_changes_details: `(change_type='ADD' AND before_detail IS NULL AND after_detail IS NOT NULL) OR (change_type='REMOVE' AND before_detail IS NOT NULL AND after_detail IS NULL) OR (change_type='REPLACE' AND before_detail IS NOT NULL AND after_detail IS NOT NULL)`
- CHECK ck_maintenance_component_changes_before_detail: `CASE WHEN before_detail IS NULL THEN 1 WHEN json_valid(before_detail) THEN json_type(before_detail) = 'object' ELSE 0 END`
- CHECK ck_maintenance_component_changes_after_detail: `CASE WHEN after_detail IS NULL THEN 1 WHEN json_valid(after_detail) THEN json_type(after_detail) = 'object' ELSE 0 END`

## JSON 상세정보 설계 (v1.1)

네 컬럼은 SQLite TEXT에 JSON을 저장하며, TypeORM simple-json으로 직렬화/역직렬화한다. 모든 컬럼은 NULL 허용이다.

| 컬럼                                        | TypeScript 타입                 | JSON 구조 |
| ------------------------------------------- | ------------------------------- | --------- |
| asset_hardware.ram_detail                   | MemoryDetail[] 또는 null        | 배열      |
| asset_hardware.storage_detail               | StorageDetail[] 또는 null       | 배열      |
| maintenance_component_changes.before_detail | ComponentChangeDetail 또는 null | 객체      |
| maintenance_component_changes.after_detail  | ComponentChangeDetail 또는 null | 객체      |

### MemoryDetail

| 속성         | 타입   | 필수 |
| ------------ | ------ | ---- |
| slot         | string | 선택 |
| manufacturer | string | 선택 |
| model        | string | 선택 |
| type         | string | 선택 |
| capacityGb   | number | 필수 |
| speedMhz     | number | 선택 |

예: [{"slot":"DIMM_A1","manufacturer":"Samsung","type":"DDR4","capacityGb":16,"speedMhz":3200}]

### StorageDetail

| 속성         | 타입                            | 필수 |
| ------------ | ------------------------------- | ---- |
| type         | SSD / HDD                       | 필수 |
| manufacturer | string                          | 선택 |
| model        | string                          | 선택 |
| capacityGb   | number                          | 필수 |
| interface    | SATA / NVME / SAS / USB / OTHER | 선택 |
| formFactor   | string                          | 선택 |

예: [{"type":"SSD","manufacturer":"Samsung","capacityGb":512,"interface":"NVME","formFactor":"M.2"}]

### ComponentChangeDetail

ComponentDetail (manufacturer, model, description: 모두 선택 string), MemoryDetail, StorageDetail의 Union Type이다. 부품 종류에 따라 실제 상세 구조를 Service에서 검증한다. 예: RAM 변경 전 {"capacityGb":8}, 변경 후 {"capacityGb":16}.

| change_type | before_detail  | after_detail   |
| ----------- | -------------- | -------------- |
| ADD         | NULL           | JSON 객체 필수 |
| REMOVE      | JSON 객체 필수 | NULL           |
| REPLACE     | JSON 객체 필수 | JSON 객체 필수 |

### 관리 정책

- 상세정보 미확인은 NULL, 장착 부품 없음은 빈 배열([])로 구분한다.
- DB CHECK는 JSON 유효성, 최상위 배열/객체 형식, 변경 유형별 NULL 조건을 검증한다. CASE로 잘못된 JSON에 대한 json_type 호출을 방지한다.
- 내부 필수 속성, 값의 유효성, 부품 종류별 구조, 의미 있는 객체 여부는 향후 Service에서 검증한다.
- 상세정보가 존재하면 ram_gb, ssd_gb, hdd_gb를 개별 용량 합계로 계산하여 동일 트랜잭션에서 저장한다. 상세정보가 NULL이면 총용량만 입력할 수 있다.
- 개별 시리얼 번호 및 부품 재고 관리는 제외하고 IP/MAC은 대표값으로 관리한다.
- 타입 정의 위치: assets/types/asset-hardware.types.ts 및 maintenance/types/maintenance-component-change.types.ts.

### 마이그레이션 및 검증 기준

- InitialSchema1798505962798은 변경하지 않는다.
- ConvertDetailFieldsToJson1798589639801은 두 테이블 재구성으로 CHECK 4개를 추가한다. PK/FK, WITHOUT ROWID, AUTOINCREMENT 및 유지보수 인덱스를 보존한다.
- 기존 일반 문자열을 자동 JSON 변환하지 않는다. 유효하지 않은 기존 데이터가 있다면 마이그레이션에서 실패할 수 있다. 현재 개발 DB는 적용 전 대상 테이블에 데이터가 없음을 확인했다.
- down()은 이전 스키마를 복구하지만 JSON 데이터를 이전 일반 문자열 표현으로 변환하지 않는다.
- 신규 DB에는 두 마이그레이션을 순차 적용한다. reference SQL은 빈 DB용 최종 스키마이며 운영 DB에 직접 실행하지 않는다.

| 검증 대상     | v1.0 | v1.1 |
| ------------- | ---: | ---: |
| 업무 테이블   |   12 |   12 |
| 컬럼          |   89 |   89 |
| 외래 키       |   16 |   16 |
| 명시적 인덱스 |   24 |   24 |
| CHECK         |   32 |   36 |
| 마이그레이션  |    1 |    2 |
| JSON 컬럼     |    0 |    4 |

## 초기 데이터 및 운영 정책 (v1.2)

### 초기 데이터

- 신규 설치 시 업무 테이블은 비어 있는 상태로 시작한다.
- 부서, 직원, 자산 유형, 소프트웨어 제품 및 계정 등 기준정보는 사용자가 직접 등록한다. 기본 자산 유형을 자동 생성하지 않는다.
- 초기 데이터 Migration 및 별도 Seeder는 구현하지 않는다. TypeORM의 migrations 테이블은 실행 이력 관리를 위해 별도로 생성된다.
- DB의 FK 등 제약조건을 유지하며, 선행 기준정보가 없을 때 해당 업무 등록을 제한하고 UI에서 선행 등록을 안내하는 기능은 이후 Stage에서 구현한다.
- 개발용 테스트 데이터는 실제 업무 데이터와 분리하여 필요 시 추후 구성한다.

### SQLite 운영 설정

| 설정               | 확정값      | 적용 방식           |
| ------------------ | ----------- | ------------------- |
| journal_mode       | WAL         | 연결 초기화 시 설정 |
| synchronous        | FULL (2)    | 연결 초기화 시 설정 |
| busy_timeout       | 5000ms      | 연결 초기화 시 설정 |
| foreign_keys       | ON (1)      | 연결 초기화 시 설정 |
| wal_autocheckpoint | 1000 페이지 | SQLite 기본값 유지  |
| synchronize        | false       | DataSource 옵션     |
| migrationsRun      | false       | DataSource 옵션     |
| logging            | false       | DataSource 옵션     |

설정은 DataSource.initialize() 완료 후 database.pragmas.ts의 applyDatabasePragmas()에서 순차적으로 적용하며, 설정이 성공한 DataSource만 전역 참조에 할당한다. 마이그레이션은 Bootstrap에서 명시적으로 실행하며 모든 미적용 Migration을 하나의 트랜잭션 방식(transaction: 'all')으로 처리한다. 초기화 실패 시 연결을 정리하고 원인 예외를 전파한다.

운영 DB는 로컬 디스크에 보관하며, WAL 모드에서 실행 중인 원본 DB 파일만 복사하는 방식으로 백업하지 않는다. 백업·복원 기능은 Stage 12에서 구현한다. 운영 세부 절차와 검증 결과는 [database-operations.md](database-operations.md)를 참조한다.

### 스키마 버전과 문서 버전

- v1.2는 초기 데이터 정책 및 운영 설정을 추가한 설계 문서 개정이다.
- 물리적 스키마는 JSON 상세정보 변경 이후의 v1.1과 동일하다. database-schema.sql 및 database-schema.dbml의 구조는 변경하지 않는다.
- 업무 테이블 12개, 컬럼 89개, 외래 키 16개, 명시적 인덱스 24개, CHECK 36개를 유지한다.

## 인덱스

```sql
CREATE UNIQUE INDEX uq_departments_root_name ON departments (name) WHERE parent_id IS NULL;
CREATE UNIQUE INDEX uq_departments_parent_id_name ON departments (parent_id,name) WHERE parent_id IS NOT NULL;
CREATE UNIQUE INDEX uq_asset_types_name ON asset_types (name);
CREATE UNIQUE INDEX uq_assets_asset_no ON assets (asset_no);
CREATE UNIQUE INDEX uq_asset_assignments_active ON asset_assignments (asset_id) WHERE returned_date IS NULL AND is_cancelled=0;
CREATE UNIQUE INDEX uq_software_products_identity ON software_products (name,COALESCE(version,''),COALESCE(manufacturer,''));
CREATE UNIQUE INDEX uq_software_accounts_identity ON software_accounts (provider COLLATE NOCASE,email COLLATE NOCASE);
CREATE UNIQUE INDEX uq_software_license_assignments_asset ON software_license_assignments (license_id,asset_id) WHERE asset_id IS NOT NULL;
CREATE UNIQUE INDEX uq_software_license_assignments_employee ON software_license_assignments (license_id,employee_id) WHERE employee_id IS NOT NULL;
CREATE INDEX idx_departments_parent_id ON departments (parent_id);
CREATE INDEX idx_employees_department_id ON employees (department_id);
CREATE INDEX idx_assets_asset_type_id ON assets (asset_type_id);
CREATE INDEX idx_asset_assignments_asset_id ON asset_assignments (asset_id);
CREATE INDEX idx_asset_assignments_employee_id ON asset_assignments (employee_id);
CREATE INDEX idx_asset_assignments_department_id ON asset_assignments (department_id);
CREATE INDEX idx_software_licenses_product_id ON software_licenses (product_id);
CREATE INDEX idx_software_licenses_account_id ON software_licenses (account_id);
CREATE INDEX idx_software_license_assignments_license_id ON software_license_assignments (license_id);
CREATE INDEX idx_software_license_assignments_asset_id ON software_license_assignments (asset_id);
CREATE INDEX idx_software_license_assignments_employee_id ON software_license_assignments (employee_id);
CREATE INDEX idx_maintenance_logs_asset_id ON maintenance_logs (asset_id);
CREATE INDEX idx_maintenance_logs_requester_id ON maintenance_logs (requester_id);
CREATE INDEX idx_maintenance_logs_assignee_id ON maintenance_logs (assignee_id);
CREATE INDEX idx_maintenance_component_changes_maintenance_id ON maintenance_component_changes (maintenance_id);
```

## 업무 규칙 및 트랜잭션

- 부서: 재귀 CTE로 depth 계산(루트 0), Service에서 순환 참조 방지, 동일 부모 내 이름 중복 제한. 직원: 동명이인 허용, 퇴사일 선택, 미반납 자산이 있으면 퇴사 차단. 과거 부서 이동 기록 미관리.
- 자산: asset_no TEXT 고유, serial_no 선택 및 중복 허용. has_hardware에 따라 하드웨어 상세 등록 제한. 부품별 재고 미관리, RAM·스토리지 장착 상세는 JSON 배열, IP/MAC 대표값만 관리. 폐기 이력 보존.
- 지급: 직원 또는 부서 한 곳에 지급. 유효 지급은 반환일 NULL 및 미취소, 자산당 하나만 허용. 신규 지급 AVAILABLE만, 퇴사 직원 불가. 직접 인계는 기존 반환일 종료와 반납 사유에 인계 명시 후 새 기록을 한 트랜잭션으로 생성(확정 A안, end_type 없음). 일괄 지급/반납 원자성, 이력 수정 및 취소 시 현재 상태와 기간 중복 검증. 물리 삭제 대신 취소 표시. 폐기/분실 시 활성 지급 기록과 라이선스 처리 확인.
- 소프트웨어: Office Retail은 자산 1대, Microsoft 365는 직원 1명(활성화 기기 추적 없음). 제품별 할당 정책 및 만료일 검증은 Service에서 처리. DB는 동일 라이선스-대상 중복을 제한. 계정 비밀번호/전체 키 저장 금지. 키 끝 5자리 선택, 중복 허용. 과거 라이선스 할당 미관리; 회수 시 현재 할당 삭제. 만료일 경과 후 EXPIRED, 할당 존재 IN_USE, 그 외 AVAILABLE. 구독 제품의 만료일 및 계정 여부를 제품 정책으로 검증. 만료일까지 유효. 제품명, 버전, 제조사 조합의 중복 방지. 계정 제공자/메일 ASCII 대소문자 무시. 자산번호/부서명 기본 대소문자 구분.
- 유지보수: 요청/진행/완료/취소 상태, 완료일은 완료 상태에서만 필수. 자체/외부(INTERNAL/EXTERNAL), 업체명은 외부만 입력 가능하며 선택. 작업 중에도 자산 지급 기록 유지 가능. 작업 완료 및 하드웨어 정보 갱신, 부품 변경 이력 등록을 원자적으로 처리. 완료/취소 이력 보존. 정기점검, 첨부파일, 수리비용 미관리.

## 구현 시 확인할 사항

- SQL은 빈 테스트 DB에 적용할 참조 스키마이며 기존 운영 DB에 즉시 실행하지 않는다. TypeORM 매핑 및 마이그레이션/빌드 검증은 후속 실습에서 수행한다.
- 기술적 선택: AUTOINCREMENT, 공유 PK의 WITHOUT ROWID, 자산 REGISTERED 및 유지보수 REQUESTED 기본값, 제품 복합 고유성, 완료일 조건, FK 인덱스. 금번 DBML 파서 및 TypeORM 런타임 검증은 수행하지 않는다.
