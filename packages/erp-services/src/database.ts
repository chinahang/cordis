import { Context, Service } from 'cordis'
import { Kysely, PostgresDialect, sql } from 'kysely'
import { Pool } from 'pg'
import { DatabaseConfig } from '@cordis/erp-kernel'

declare module 'cordis' {
  interface Context {
    db: DatabaseService
  }
}

export class DatabaseService extends Service {
  static provide = 'db'
  
  private _db: Kysely<any>
  private _pool: Pool
  
  constructor(ctx: Context, private config: DatabaseConfig) {
    super(ctx, 'db')
    this._pool = new Pool({ connectionString: config.connectionString })
    this._db = new Kysely<any>({
      dialect: new PostgresDialect({ pool: this._pool }),
    })
  }
  
  get instance() { return this._db }
  
  get pool() { return this._pool }
  
  async destroy() {
    await this._db.destroy()
    await this._pool.end()
  }
  
  async execute(query: string, params?: any[]) {
    return this._db.executeQuery(this._db.dynamic.raw(query))
  }
}
