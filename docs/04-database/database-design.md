# IT Assets Manager - 물리적 데이터베이스 설계 v1.0

## 설계 원칙

SQLite / better-sqlite3 / TypeORM Data Mapper. Main Process 전용 DB 접근. 정수 자동 생성 PK; 하드웨어 공유 PK. 날짜 TEXT(YYYY-MM-DD), Boolean INTEGER(0/1), Enum TEXT 및 CHECK. 모든 FK 삭제/수정 RESTRICT. 선택값 NULL, 문자열 trim, 날짜 유효성은 Service에서 검증. 운영에서는 migration 사용, synchronize 비활성화. DBML에서 생략된 부분/표현식 인덱스는 SQL 기준.

## 테이블 명세

### departments

| 컬럼 | 타입 | 속성 | DEFAULT |
|---|---|---|---|
| id | INTEGER | PK 자동 생성 | - |
| name | TEXT | NOT NULL | - |
| parent_id | INTEGER | NULL 허용, FK | - |

- FK parent_id → departments.id (RESTRICT)
- CHECK ck_departments_name: `trim(name)<>''`
- CHECK ck_departments_parent_id: `parent_id IS NULL OR parent_id<>id`

### employees

| 컬럼 | 타입 | 속성 | DEFAULT |
|---|---|---|---|
| id | INTEGER | PK 자동 생성 | - |
| name | TEXT | NOT NULL | - |
| department_id | INTEGER | NOT NULL, FK | - |
| position | TEXT | NULL 허용 | - |
| status | TEXT | NOT NULL | 'ACTIVE' |
| hire_date | TEXT | NULL 허용 | - |
| resignation_date | TEXT | NULL 허용 | - |
| note | TEXT | NULL 허용 | - |

- FK department_id → departments.id (RESTRICT)
- CHECK ck_employees_name: `trim(name)<>''`
- CHECK ck_employees_status: `status IN ('ACTIVE','RESIGNED')`
- CHECK ck_employees_dates: `hire_date IS NULL OR resignation_date IS NULL OR resignation_date>=hire_date`
- CHECK ck_employees_resignation: `status<>'ACTIVE' OR resignation_date IS NULL`

### asset_types

| 컬럼 | 타입 | 속성 | DEFAULT |
|---|---|---|---|
| id | INTEGER | PK 자동 생성 | - |
| name | TEXT | NOT NULL | - |
| has_hardware | INTEGER | NOT NULL | - |


- CHECK ck_asset_types_name: `trim(name)<>''`
- CHECK ck_asset_types_has_hardware: `has_hardware IN (0,1)`

### assets

| 컬럼 | 타입 | 속성 | DEFAULT |
|---|---|---|---|
| id | INTEGER | PK 자동 생성 | - |
| asset_no | TEXT | NOT NULL | - |
| asset_type_id | INTEGER | NOT NULL, FK | - |
| manufacturer | TEXT | NULL 허용 | - |
| model | TEXT | NULL 허용 | - |
| serial_no | TEXT | NULL 허용 | - |
| status | TEXT | NOT NULL | 'REGISTERED' |
| purchase_date | TEXT | NULL 허용 | - |
| disposal_date | TEXT | NULL 허용 | - |
| note | TEXT | NULL 허용 | - |

- FK asset_type_id → asset_types.id (RESTRICT)
- CHECK ck_assets_asset_no: `trim(asset_no)<>''`
- CHECK ck_assets_status: `status IN ('REGISTERED','PREPARING','AVAILABLE','IN_USE','RETURNED','UNDER_REPAIR','DISPOSED','LOST')`
- CHECK ck_assets_dates: `purchase_date IS NULL OR disposal_date IS NULL OR disposal_date>=purchase_date`

### asset_hardware

| 컬럼 | 타입 | 속성 | DEFAULT |
|---|---|---|---|
| asset_id | INTEGER | PK/FK | - |
| cpu | TEXT | NULL 허용 | - |
| gpu | TEXT | NULL 허용 | - |
| ram_gb | INTEGER | NULL 허용 | - |
| ram_detail | TEXT | NULL 허용 | - |
| ssd_gb | INTEGER | NULL 허용 | - |
| hdd_gb | INTEGER | NULL 허용 | - |
| storage_detail | TEXT | NULL 허용 | - |
| os | TEXT | NULL 허용 | - |
| ip_address | TEXT | NULL 허용 | - |
| mac_address | TEXT | NULL 허용 | - |

- FK asset_id → assets.id (RESTRICT)
- CHECK ck_asset_hardware_ram_gb: `ram_gb IS NULL OR (typeof(ram_gb)='integer' AND ram_gb>=0)`
- CHECK ck_asset_hardware_ssd_gb: `ssd_gb IS NULL OR (typeof(ssd_gb)='integer' AND ssd_gb>=0)`
- CHECK ck_asset_hardware_hdd_gb: `hdd_gb IS NULL OR (typeof(hdd_gb)='integer' AND hdd_gb>=0)`

### asset_assignments

| 컬럼 | 타입 | 속성 | DEFAULT |
|---|---|---|---|
| id | INTEGER | PK 자동 생성 | - |
| asset_id | INTEGER | NOT NULL, FK | - |
| employee_id | INTEGER | NULL 허용, FK | - |
| department_id | INTEGER | NULL 허용, FK | - |
| assigned_date | TEXT | NOT NULL | - |
| assignment_reason | TEXT | NULL 허용 | - |
| assignment_note | TEXT | NULL 허용 | - |
| returned_date | TEXT | NULL 허용 | - |
| return_reason | TEXT | NULL 허용 | - |
| return_note | TEXT | NULL 허용 | - |
| is_cancelled | INTEGER | NOT NULL | 0 |

- FK asset_id → assets.id (RESTRICT)
- FK employee_id → employees.id (RESTRICT)
- FK department_id → departments.id (RESTRICT)
- CHECK ck_asset_assignments_target: `(employee_id IS NOT NULL)<>(department_id IS NOT NULL)`
- CHECK ck_asset_assignments_dates: `returned_date IS NULL OR returned_date>=assigned_date`
- CHECK ck_asset_assignments_cancelled: `is_cancelled IN (0,1)`

### software_products

| 컬럼 | 타입 | 속성 | DEFAULT |
|---|---|---|---|
| id | INTEGER | PK 자동 생성 | - |
| name | TEXT | NOT NULL | - |
| version | TEXT | NULL 허용 | - |
| manufacturer | TEXT | NULL 허용 | - |


- CHECK ck_software_products_name: `trim(name)<>''`

### software_accounts

| 컬럼 | 타입 | 속성 | DEFAULT |
|---|---|---|---|
| id | INTEGER | PK 자동 생성 | - |
| provider | TEXT | NOT NULL | - |
| email | TEXT | NOT NULL | - |
| purpose | TEXT | NULL 허용 | - |
| note | TEXT | NULL 허용 | - |


- CHECK ck_software_accounts_provider: `trim(provider)<>''`
- CHECK ck_software_accounts_email: `trim(email)<>''`

### software_licenses

| 컬럼 | 타입 | 속성 | DEFAULT |
|---|---|---|---|
| id | INTEGER | PK 자동 생성 | - |
| product_id | INTEGER | NOT NULL, FK | - |
| account_id | INTEGER | NULL 허용, FK | - |
| license_type | TEXT | NOT NULL | - |
| key_suffix | TEXT | NULL 허용 | - |
| expiry_date | TEXT | NULL 허용 | - |
| note | TEXT | NULL 허용 | - |

- FK product_id → software_products.id (RESTRICT)
- FK account_id → software_accounts.id (RESTRICT)
- CHECK ck_software_licenses_type: `license_type IN ('RETAIL','SUBSCRIPTION','OTHER')`
- CHECK ck_software_licenses_key_suffix: `key_suffix IS NULL OR (length(key_suffix)=5 AND key_suffix NOT GLOB '*[^A-Z0-9]*')`

### software_license_assignments

| 컬럼 | 타입 | 속성 | DEFAULT |
|---|---|---|---|
| id | INTEGER | PK 자동 생성 | - |
| license_id | INTEGER | NOT NULL, FK | - |
| asset_id | INTEGER | NULL 허용, FK | - |
| employee_id | INTEGER | NULL 허용, FK | - |
| assigned_date | TEXT | NULL 허용 | - |
| note | TEXT | NULL 허용 | - |

- FK license_id → software_licenses.id (RESTRICT)
- FK asset_id → assets.id (RESTRICT)
- FK employee_id → employees.id (RESTRICT)
- CHECK ck_software_license_assignments_target: `(asset_id IS NOT NULL)<>(employee_id IS NOT NULL)`

### maintenance_logs

| 컬럼 | 타입 | 속성 | DEFAULT |
|---|---|---|---|
| id | INTEGER | PK 자동 생성 | - |
| asset_id | INTEGER | NOT NULL, FK | - |
| maintenance_type | TEXT | NOT NULL | - |
| status | TEXT | NOT NULL | 'REQUESTED' |
| requested_date | TEXT | NOT NULL | - |
| completed_date | TEXT | NULL 허용 | - |
| requester_id | INTEGER | NULL 허용, FK | - |
| assignee_id | INTEGER | NULL 허용, FK | - |
| symptom | TEXT | NULL 허용 | - |
| cause | TEXT | NULL 허용 | - |
| action | TEXT | NULL 허용 | - |
| repair_type | TEXT | NULL 허용 | - |
| vendor_name | TEXT | NULL 허용 | - |
| note | TEXT | NULL 허용 | - |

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

| 컬럼 | 타입 | 속성 | DEFAULT |
|---|---|---|---|
| id | INTEGER | PK 자동 생성 | - |
| maintenance_id | INTEGER | NOT NULL, FK | - |
| component_type | TEXT | NOT NULL | - |
| change_type | TEXT | NOT NULL | - |
| before_detail | TEXT | NULL 허용 | - |
| after_detail | TEXT | NULL 허용 | - |
| note | TEXT | NULL 허용 | - |

- FK maintenance_id → maintenance_logs.id (RESTRICT)
- CHECK ck_maintenance_component_changes_component: `component_type IN ('CPU','RAM','SSD','HDD','GPU','MOTHERBOARD','PSU','OTHER')`
- CHECK ck_maintenance_component_changes_change: `change_type IN ('ADD','REMOVE','REPLACE')`
- CHECK ck_maintenance_component_changes_details: `(change_type='ADD' AND before_detail IS NULL AND after_detail IS NOT NULL AND trim(after_detail)<>'') OR (change_type='REMOVE' AND before_detail IS NOT NULL AND trim(before_detail)<>'' AND after_detail IS NULL) OR (change_type='REPLACE' AND before_detail IS NOT NULL AND trim(before_detail)<>'' AND after_detail IS NOT NULL AND trim(after_detail)<>'')`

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
- 자산: asset_no TEXT 고유, serial_no 선택 및 중복 허용. has_hardware에 따라 하드웨어 상세 등록 제한. 부품별 재고 미관리, 장착 상세는 문자열, IP/MAC 대표값만 관리. 폐기 이력 보존.
- 지급: 직원 또는 부서 한 곳에 지급. 유효 지급은 반환일 NULL 및 미취소, 자산당 하나만 허용. 신규 지급 AVAILABLE만, 퇴사 직원 불가. 직접 인계는 기존 반환일 종료와 반납 사유에 인계 명시 후 새 기록을 한 트랜잭션으로 생성(확정 A안, end_type 없음). 일괄 지급/반납 원자성, 이력 수정 및 취소 시 현재 상태와 기간 중복 검증. 물리 삭제 대신 취소 표시. 폐기/분실 시 활성 지급 기록과 라이선스 처리 확인.
- 소프트웨어: Office Retail은 자산 1대, Microsoft 365는 직원 1명(활성화 기기 추적 없음). 제품별 할당 정책 및 만료일 검증은 Service에서 처리. DB는 동일 라이선스-대상 중복을 제한. 계정 비밀번호/전체 키 저장 금지. 키 끝 5자리 선택, 중복 허용. 과거 라이선스 할당 미관리; 회수 시 현재 할당 삭제. 만료일 경과 후 EXPIRED, 할당 존재 IN_USE, 그 외 AVAILABLE. 구독 제품의 만료일 및 계정 여부를 제품 정책으로 검증. 만료일까지 유효. 제품명, 버전, 제조사 조합의 중복 방지. 계정 제공자/메일 ASCII 대소문자 무시. 자산번호/부서명 기본 대소문자 구분.
- 유지보수: 요청/진행/완료/취소 상태, 완료일은 완료 상태에서만 필수. 자체/외부(INTERNAL/EXTERNAL), 업체명은 외부만 입력 가능하며 선택. 작업 중에도 자산 지급 기록 유지 가능. 작업 완료 및 하드웨어 정보 갱신, 부품 변경 이력 등록을 원자적으로 처리. 완료/취소 이력 보존. 정기점검, 첨부파일, 수리비용 미관리.

## 구현 시 확인할 사항

- SQL은 빈 테스트 DB에 적용할 참조 스키마이며 기존 운영 DB에 즉시 실행하지 않는다. TypeORM 매핑 및 마이그레이션/빌드 검증은 후속 실습에서 수행한다.
- 기술적 선택: AUTOINCREMENT, 공유 PK의 WITHOUT ROWID, 자산 REGISTERED 및 유지보수 REQUESTED 기본값, 제품 복합 고유성, 완료일 조건, FK 인덱스. 금번 DBML 파서 및 TypeORM 런타임 검증은 수행하지 않는다.
