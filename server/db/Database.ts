import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { MIGRATIONS } from './migrations.ts';

/** The SQLite connection, migrated to the latest schema with foreign keys enforced. */
export class Database {
  readonly sqlite: DatabaseSync;

  constructor(path: string, migrations: string[] = MIGRATIONS) {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
    this.sqlite = new DatabaseSync(path);
    this.sqlite.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
    this.migrate(migrations);
  }

  get schemaVersion(): number {
    return (this.sqlite.prepare('PRAGMA user_version').get() as { user_version: number }).user_version;
  }

  private migrate(migrations: string[]): void {
    const current = this.schemaVersion;
    if (current > migrations.length) {
      throw new Error(`The database schema (${current}) is newer than this version of printlog (${migrations.length})`);
    }
    for (let version = current; version < migrations.length; version++) {
      this.transaction(() => {
        this.sqlite.exec(migrations[version]!);
        this.sqlite.exec(`PRAGMA user_version = ${version + 1}`);
      });
    }
  }

  /** Runs `fn` inside a transaction, rolling back if it throws. */
  transaction<T>(fn: () => T): T {
    this.sqlite.exec('BEGIN');
    try {
      const result = fn();
      this.sqlite.exec('COMMIT');
      return result;
    } catch (err) {
      this.sqlite.exec('ROLLBACK');
      throw err;
    }
  }

  close(): void {
    this.sqlite.close();
  }
}
