import { MigrationInterface, QueryRunner } from 'typeorm'

export class InitialSchema1798505962798 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    const statements = [
      `
      CREATE TABLE departments (
        id INTEGER CONSTRAINT pk_departments PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        parent_id INTEGER,
        CONSTRAINT fk_departments_parent_id FOREIGN KEY (parent_id) REFERENCES departments(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
        CONSTRAINT ck_departments_name CHECK (trim(name)<>''),
        CONSTRAINT ck_departments_parent_id CHECK (parent_id IS NULL OR parent_id<>id)
      );
      `,
      `
      CREATE TABLE employees (
        id INTEGER CONSTRAINT pk_employees PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        department_id INTEGER NOT NULL,
        position TEXT,
        status TEXT NOT NULL DEFAULT 'ACTIVE',
        hire_date TEXT,
        resignation_date TEXT,
        note TEXT,
        CONSTRAINT fk_employees_department_id FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
        CONSTRAINT ck_employees_name CHECK (trim(name)<>''),
        CONSTRAINT ck_employees_status CHECK (status IN ('ACTIVE','RESIGNED')),
        CONSTRAINT ck_employees_dates CHECK (hire_date IS NULL OR resignation_date IS NULL OR resignation_date>=hire_date),
        CONSTRAINT ck_employees_resignation CHECK (status<>'ACTIVE' OR resignation_date IS NULL)
      );
      `,
      `
      CREATE TABLE asset_types (
        id INTEGER CONSTRAINT pk_asset_types PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        has_hardware INTEGER NOT NULL,
        CONSTRAINT ck_asset_types_name CHECK (trim(name)<>''),
        CONSTRAINT ck_asset_types_has_hardware CHECK (has_hardware IN (0,1))
      );
      `,
      `
      CREATE TABLE assets (
        id INTEGER CONSTRAINT pk_assets PRIMARY KEY AUTOINCREMENT,
        asset_no TEXT NOT NULL,
        asset_type_id INTEGER NOT NULL,
        manufacturer TEXT,
        model TEXT,
        serial_no TEXT,
        status TEXT NOT NULL DEFAULT 'REGISTERED',
        purchase_date TEXT,
        disposal_date TEXT,
        note TEXT,
        CONSTRAINT fk_assets_asset_type_id FOREIGN KEY (asset_type_id) REFERENCES asset_types(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
        CONSTRAINT ck_assets_asset_no CHECK (trim(asset_no)<>''),
        CONSTRAINT ck_assets_status CHECK (status IN ('REGISTERED','PREPARING','AVAILABLE','IN_USE','RETURNED','UNDER_REPAIR','DISPOSED','LOST')),
        CONSTRAINT ck_assets_dates CHECK (purchase_date IS NULL OR disposal_date IS NULL OR disposal_date>=purchase_date)
      );
      `,
      `
      CREATE TABLE asset_hardware (
        asset_id INTEGER NOT NULL CONSTRAINT pk_asset_hardware PRIMARY KEY,
        cpu TEXT,
        gpu TEXT,
        ram_gb INTEGER,
        ram_detail TEXT,
        ssd_gb INTEGER,
        hdd_gb INTEGER,
        storage_detail TEXT,
        os TEXT,
        ip_address TEXT,
        mac_address TEXT,
        CONSTRAINT fk_asset_hardware_asset_id FOREIGN KEY (asset_id) REFERENCES assets(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
        CONSTRAINT ck_asset_hardware_ram_gb CHECK (ram_gb IS NULL OR (typeof(ram_gb)='integer' AND ram_gb>=0)),
        CONSTRAINT ck_asset_hardware_ssd_gb CHECK (ssd_gb IS NULL OR (typeof(ssd_gb)='integer' AND ssd_gb>=0)),
        CONSTRAINT ck_asset_hardware_hdd_gb CHECK (hdd_gb IS NULL OR (typeof(hdd_gb)='integer' AND hdd_gb>=0))
      ) WITHOUT ROWID;
      `,
      `
      CREATE TABLE asset_assignments (
        id INTEGER CONSTRAINT pk_asset_assignments PRIMARY KEY AUTOINCREMENT,
        asset_id INTEGER NOT NULL,
        employee_id INTEGER,
        department_id INTEGER,
        assigned_date TEXT NOT NULL,
        assignment_reason TEXT,
        assignment_note TEXT,
        returned_date TEXT,
        return_reason TEXT,
        return_note TEXT,
        is_cancelled INTEGER NOT NULL DEFAULT 0,
        CONSTRAINT fk_asset_assignments_asset_id FOREIGN KEY (asset_id) REFERENCES assets(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
        CONSTRAINT fk_asset_assignments_employee_id FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
        CONSTRAINT fk_asset_assignments_department_id FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
        CONSTRAINT ck_asset_assignments_target CHECK ((employee_id IS NOT NULL)<>(department_id IS NOT NULL)),
        CONSTRAINT ck_asset_assignments_dates CHECK (returned_date IS NULL OR returned_date>=assigned_date),
        CONSTRAINT ck_asset_assignments_cancelled CHECK (is_cancelled IN (0,1))
      );
      `,
      `
      CREATE TABLE software_products (
        id INTEGER CONSTRAINT pk_software_products PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        version TEXT,
        manufacturer TEXT,
        CONSTRAINT ck_software_products_name CHECK (trim(name)<>'')
      );
      `,
      `
      CREATE TABLE software_accounts (
        id INTEGER CONSTRAINT pk_software_accounts PRIMARY KEY AUTOINCREMENT,
        provider TEXT NOT NULL,
        email TEXT NOT NULL,
        purpose TEXT,
        note TEXT,
        CONSTRAINT ck_software_accounts_provider CHECK (trim(provider)<>''),
        CONSTRAINT ck_software_accounts_email CHECK (trim(email)<>'')
      );
      `,
      `
      CREATE TABLE software_licenses (
        id INTEGER CONSTRAINT pk_software_licenses PRIMARY KEY AUTOINCREMENT,
        product_id INTEGER NOT NULL,
        account_id INTEGER,
        license_type TEXT NOT NULL,
        key_suffix TEXT,
        expiry_date TEXT,
        note TEXT,
        CONSTRAINT fk_software_licenses_product_id FOREIGN KEY (product_id) REFERENCES software_products(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
        CONSTRAINT fk_software_licenses_account_id FOREIGN KEY (account_id) REFERENCES software_accounts(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
        CONSTRAINT ck_software_licenses_type CHECK (license_type IN ('RETAIL','SUBSCRIPTION','OTHER')),
        CONSTRAINT ck_software_licenses_key_suffix CHECK (key_suffix IS NULL OR (length(key_suffix)=5 AND key_suffix NOT GLOB '*[^A-Z0-9]*'))
      );
      `,
      `
      CREATE TABLE software_license_assignments (
        id INTEGER CONSTRAINT pk_software_license_assignments PRIMARY KEY AUTOINCREMENT,
        license_id INTEGER NOT NULL,
        asset_id INTEGER,
        employee_id INTEGER,
        assigned_date TEXT,
        note TEXT,
        CONSTRAINT fk_software_license_assignments_license_id FOREIGN KEY (license_id) REFERENCES software_licenses(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
        CONSTRAINT fk_software_license_assignments_asset_id FOREIGN KEY (asset_id) REFERENCES assets(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
        CONSTRAINT fk_software_license_assignments_employee_id FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
        CONSTRAINT ck_software_license_assignments_target CHECK ((asset_id IS NOT NULL)<>(employee_id IS NOT NULL))
      );
      `,
      `
      CREATE TABLE maintenance_logs (
        id INTEGER CONSTRAINT pk_maintenance_logs PRIMARY KEY AUTOINCREMENT,
        asset_id INTEGER NOT NULL,
        maintenance_type TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'REQUESTED',
        requested_date TEXT NOT NULL,
        completed_date TEXT,
        requester_id INTEGER,
        assignee_id INTEGER,
        symptom TEXT,
        cause TEXT,
        action TEXT,
        repair_type TEXT,
        vendor_name TEXT,
        note TEXT,
        CONSTRAINT fk_maintenance_logs_asset_id FOREIGN KEY (asset_id) REFERENCES assets(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
        CONSTRAINT fk_maintenance_logs_requester_id FOREIGN KEY (requester_id) REFERENCES employees(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
        CONSTRAINT fk_maintenance_logs_assignee_id FOREIGN KEY (assignee_id) REFERENCES employees(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
        CONSTRAINT ck_maintenance_logs_type CHECK (maintenance_type IN ('REPAIR','PREPARATION','COMPONENT_CHANGE','OTHER')),
        CONSTRAINT ck_maintenance_logs_status CHECK (status IN ('REQUESTED','IN_PROGRESS','COMPLETED','CANCELLED')),
        CONSTRAINT ck_maintenance_logs_dates CHECK (completed_date IS NULL OR completed_date>=requested_date),
        CONSTRAINT ck_maintenance_logs_completed CHECK ((status='COMPLETED')=(completed_date IS NOT NULL)),
        CONSTRAINT ck_maintenance_logs_repair_type CHECK (repair_type IS NULL OR repair_type IN ('INTERNAL','EXTERNAL')),
        CONSTRAINT ck_maintenance_logs_vendor CHECK (vendor_name IS NULL OR repair_type IS 'EXTERNAL')
      );
      `,
      `
      CREATE TABLE maintenance_component_changes (
        id INTEGER CONSTRAINT pk_maintenance_component_changes PRIMARY KEY AUTOINCREMENT,
        maintenance_id INTEGER NOT NULL,
        component_type TEXT NOT NULL,
        change_type TEXT NOT NULL,
        before_detail TEXT,
        after_detail TEXT,
        note TEXT,
        CONSTRAINT fk_maintenance_component_changes_maintenance_id FOREIGN KEY (maintenance_id) REFERENCES maintenance_logs(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
        CONSTRAINT ck_maintenance_component_changes_component CHECK (component_type IN ('CPU','RAM','SSD','HDD','GPU','MOTHERBOARD','PSU','OTHER')),
        CONSTRAINT ck_maintenance_component_changes_change CHECK (change_type IN ('ADD','REMOVE','REPLACE')),
        CONSTRAINT ck_maintenance_component_changes_details CHECK ((change_type='ADD' AND before_detail IS NULL AND after_detail IS NOT NULL AND trim(after_detail)<>'') OR (change_type='REMOVE' AND before_detail IS NOT NULL AND trim(before_detail)<>'' AND after_detail IS NULL) OR (change_type='REPLACE' AND before_detail IS NOT NULL AND trim(before_detail)<>'' AND after_detail IS NOT NULL AND trim(after_detail)<>''))
      );
      `,
      `
      CREATE UNIQUE INDEX uq_departments_root_name ON departments (name) WHERE parent_id IS NULL;
      `,
      `
      CREATE UNIQUE INDEX uq_departments_parent_id_name ON departments (parent_id,name) WHERE parent_id IS NOT NULL;
      `,
      `
      CREATE UNIQUE INDEX uq_asset_types_name ON asset_types (name);
      `,
      `
      CREATE UNIQUE INDEX uq_assets_asset_no ON assets (asset_no);
      `,
      `
      CREATE UNIQUE INDEX uq_asset_assignments_active ON asset_assignments (asset_id) WHERE returned_date IS NULL AND is_cancelled=0;
      `,
      `
      CREATE UNIQUE INDEX uq_software_products_identity ON software_products (name,COALESCE(version,''),COALESCE(manufacturer,''));
      `,
      `
      CREATE UNIQUE INDEX uq_software_accounts_identity ON software_accounts (provider COLLATE NOCASE,email COLLATE NOCASE);
      `,
      `
      CREATE UNIQUE INDEX uq_software_license_assignments_asset ON software_license_assignments (license_id,asset_id) WHERE asset_id IS NOT NULL;
      `,
      `
      CREATE UNIQUE INDEX uq_software_license_assignments_employee ON software_license_assignments (license_id,employee_id) WHERE employee_id IS NOT NULL;
      `,
      `
      CREATE INDEX idx_departments_parent_id ON departments (parent_id);
      `,
      `
      CREATE INDEX idx_employees_department_id ON employees (department_id);
      `,
      `
      CREATE INDEX idx_assets_asset_type_id ON assets (asset_type_id);
      `,
      `
      CREATE INDEX idx_asset_assignments_asset_id ON asset_assignments (asset_id);
      `,
      `
      CREATE INDEX idx_asset_assignments_employee_id ON asset_assignments (employee_id);
      `,
      `
      CREATE INDEX idx_asset_assignments_department_id ON asset_assignments (department_id);
      `,
      `
      CREATE INDEX idx_software_licenses_product_id ON software_licenses (product_id);
      `,
      `
      CREATE INDEX idx_software_licenses_account_id ON software_licenses (account_id);
      `,
      `
      CREATE INDEX idx_software_license_assignments_license_id ON software_license_assignments (license_id);
      `,
      `
      CREATE INDEX idx_software_license_assignments_asset_id ON software_license_assignments (asset_id);
      `,
      `
      CREATE INDEX idx_software_license_assignments_employee_id ON software_license_assignments (employee_id);
      `,
      `
      CREATE INDEX idx_maintenance_logs_asset_id ON maintenance_logs (asset_id);
      `,
      `
      CREATE INDEX idx_maintenance_logs_requester_id ON maintenance_logs (requester_id);
      `,
      `
      CREATE INDEX idx_maintenance_logs_assignee_id ON maintenance_logs (assignee_id);
      `,
      `
      CREATE INDEX idx_maintenance_component_changes_maintenance_id ON maintenance_component_changes (maintenance_id);
      `
    ]

    for (const statement of statements) {
      await queryRunner.query(statement)
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE maintenance_component_changes')
    await queryRunner.query('DROP TABLE maintenance_logs')
    await queryRunner.query('DROP TABLE software_license_assignments')
    await queryRunner.query('DROP TABLE software_licenses')
    await queryRunner.query('DROP TABLE software_accounts')
    await queryRunner.query('DROP TABLE software_products')
    await queryRunner.query('DROP TABLE asset_assignments')
    await queryRunner.query('DROP TABLE asset_hardware')
    await queryRunner.query('DROP TABLE assets')
    await queryRunner.query('DROP TABLE asset_types')
    await queryRunner.query('DROP TABLE employees')
    await queryRunner.query('DROP TABLE departments')
  }
}
