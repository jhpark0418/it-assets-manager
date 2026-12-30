import { MigrationInterface, QueryRunner } from 'typeorm'

export class ConvertDetailFieldsToJson1798589639801 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await this.rebuildAssetHardware(queryRunner, true)
    await this.rebuildMaintenanceComponentChanges(queryRunner, true)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await this.rebuildMaintenanceComponentChanges(queryRunner, false)
    await this.rebuildAssetHardware(queryRunner, false)
  }

  private async rebuildAssetHardware(queryRunner: QueryRunner, useJson: boolean): Promise<void> {
    const jsonConstraints = useJson
      ? `,
        CONSTRAINT ck_asset_hardware_ram_detail CHECK (
          CASE
            WHEN ram_detail IS NULL THEN 1
            WHEN json_valid(ram_detail)
              THEN json_type(ram_detail) = 'array'
            ELSE 0
          END
        ),
        CONSTRAINT ck_asset_hardware_storage_detail CHECK (
          CASE
            WHEN storage_detail IS NULL THEN 1
            WHEN json_valid(storage_detail)
              THEN json_type(storage_detail) = 'array'
            ELSE 0
          END
        )
      `
      : ''

    await queryRunner.query(`
      CREATE TABLE new_asset_hardware (
        asset_id INTEGER NOT NULL
          CONSTRAINT pk_asset_hardware PRIMARY KEY,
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

        CONSTRAINT fk_asset_hardware_asset_id
          FOREIGN KEY (asset_id)
          REFERENCES assets(id)
          ON DELETE RESTRICT
          ON UPDATE RESTRICT,

        CONSTRAINT ck_asset_hardware_ram_gb CHECK (
          ram_gb IS NULL
          OR (typeof(ram_gb) = 'integer' AND ram_gb >= 0)
        ),

        CONSTRAINT ck_asset_hardware_ssd_gb CHECK (
          ssd_gb IS NULL
          OR (typeof(ssd_gb) = 'integer' AND ssd_gb >= 0)
        ),

        CONSTRAINT ck_asset_hardware_hdd_gb CHECK (
          hdd_gb IS NULL
          OR (typeof(hdd_gb) = 'integer' AND hdd_gb >= 0)
        )

        ${jsonConstraints}
      ) WITHOUT ROWID;
    `)

    await queryRunner.query(`
      INSERT INTO new_asset_hardware (
        asset_id,
        cpu,
        gpu,
        ram_gb,
        ram_detail,
        ssd_gb,
        hdd_gb,
        storage_detail,
        os,
        ip_address,
        mac_address
      )
      SELECT
        asset_id,
        cpu,
        gpu,
        ram_gb,
        ram_detail,
        ssd_gb,
        hdd_gb,
        storage_detail,
        os,
        ip_address,
        mac_address
      FROM asset_hardware;
    `)

    await queryRunner.query(`
      DROP TABLE asset_hardware;
    `)

    await queryRunner.query(`
      ALTER TABLE new_asset_hardware
      RENAME TO asset_hardware;
    `)
  }

  private async rebuildMaintenanceComponentChanges(
    queryRunner: QueryRunner,
    useJson: boolean
  ): Promise<void> {
    const detailsConstraint = useJson
      ? `
        (
          change_type = 'ADD'
          AND before_detail IS NULL
          AND after_detail IS NOT NULL
        ) OR (
          change_type = 'REMOVE'
          AND before_detail IS NOT NULL
          AND after_detail IS NULL
        ) OR (
          change_type = 'REPLACE'
          AND before_detail IS NOT NULL
          AND after_detail IS NOT NULL
        )
      `
      : `
        (
          change_type = 'ADD'
          AND before_detail IS NULL
          AND after_detail IS NOT NULL
          AND trim(after_detail) <> ''
        ) OR (
          change_type = 'REMOVE'
          AND before_detail IS NOT NULL
          AND trim(before_detail) <> ''
          AND after_detail IS NULL
        ) OR (
          change_type = 'REPLACE'
          AND before_detail IS NOT NULL
          AND trim(before_detail) <> ''
          AND after_detail IS NOT NULL
          AND trim(after_detail) <> ''
        )
      `

    const jsonConstraints = useJson
      ? `,
        CONSTRAINT ck_maintenance_component_changes_before_detail CHECK (
          CASE
            WHEN before_detail IS NULL THEN 1
            WHEN json_valid(before_detail)
              THEN json_type(before_detail) = 'object'
            ELSE 0
          END
        ),
        CONSTRAINT ck_maintenance_component_changes_after_detail CHECK (
          CASE
            WHEN after_detail IS NULL THEN 1
            WHEN json_valid(after_detail)
              THEN json_type(after_detail) = 'object'
            ELSE 0
          END
        )
      `
      : ''

    await queryRunner.query(`
      CREATE TABLE new_maintenance_component_changes (
        id INTEGER
          CONSTRAINT pk_maintenance_component_changes
          PRIMARY KEY AUTOINCREMENT,

        maintenance_id INTEGER NOT NULL,
        component_type TEXT NOT NULL,
        change_type TEXT NOT NULL,
        before_detail TEXT,
        after_detail TEXT,
        note TEXT,

        CONSTRAINT fk_maintenance_component_changes_maintenance_id
          FOREIGN KEY (maintenance_id)
          REFERENCES maintenance_logs(id)
          ON DELETE RESTRICT
          ON UPDATE RESTRICT,

        CONSTRAINT ck_maintenance_component_changes_component CHECK (
          component_type IN (
            'CPU',
            'RAM',
            'SSD',
            'HDD',
            'GPU',
            'MOTHERBOARD',
            'PSU',
            'OTHER'
          )
        ),

        CONSTRAINT ck_maintenance_component_changes_change CHECK (
          change_type IN ('ADD', 'REMOVE', 'REPLACE')
        ),

        CONSTRAINT ck_maintenance_component_changes_details CHECK (
          ${detailsConstraint}
        )

        ${jsonConstraints}
      );
    `)

    await queryRunner.query(`
      INSERT INTO new_maintenance_component_changes (
        id,
        maintenance_id,
        component_type,
        change_type,
        before_detail,
        after_detail,
        note
      )
      SELECT
        id,
        maintenance_id,
        component_type,
        change_type,
        before_detail,
        after_detail,
        note
      FROM maintenance_component_changes;
    `)

    // 기존 AUTOINCREMENT 값 보존
    await queryRunner.query(`
      INSERT INTO sqlite_sequence (name, seq)
      SELECT
        'new_maintenance_component_changes',
        seq
      FROM sqlite_sequence
      WHERE name = 'maintenance_component_changes'
        AND NOT EXISTS (
          SELECT 1
          FROM sqlite_sequence
          WHERE name = 'new_maintenance_component_changes'
        );
    `)

    await queryRunner.query(`
      UPDATE sqlite_sequence
      SET seq = MAX(
        seq,
        COALESCE(
          (
            SELECT seq
            FROM sqlite_sequence
            WHERE name = 'maintenance_component_changes'
          ),
          0
        )
      )
      WHERE name = 'new_maintenance_component_changes';
    `)

    await queryRunner.query(`
      DROP TABLE maintenance_component_changes;
    `)

    await queryRunner.query(`
      ALTER TABLE new_maintenance_component_changes
      RENAME TO maintenance_component_changes;
    `)

    await queryRunner.query(`
      CREATE INDEX idx_maintenance_component_changes_maintenance_id
      ON maintenance_component_changes (maintenance_id);
    `)
  }
}
