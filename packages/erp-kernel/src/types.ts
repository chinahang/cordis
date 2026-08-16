import { Context } from 'cordis'
import { Kysely } from 'kysely'

export interface ColumnDefinition {
  name: string
  type: string
  primary?: boolean
  unique?: boolean
  notNull?: boolean
  default?: string
  references?: string  // 格式: 'table_name(column_name)'
}

export interface TableDefinition {
  name: string
  columns: ColumnDefinition[]
}

export interface RouteDefinition {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH'
  path: string
  handler: (ctx: Context) => Promise<any>
  auth?: boolean
  permissions?: string[]
}

export interface EventDefinition {
  name: string
  handler: (ctx: Context, data: any) => Promise<void>
}

export interface ErpPlugin {
  name: string
  version: string
  tables?: TableDefinition[]
  routes: RouteDefinition[]
  events: EventDefinition[]
  
  // 迁移脚本
  migrations?: {
    up: (db: Kysely<any>) => Promise<void>
    down: (db: Kysely<any>) => Promise<void>
  }
  
  // 生命周期钩子
  onInit?: (ctx: Context) => Promise<void>
  onDestroy?: (ctx: Context) => Promise<void>
  onUninstall?: (ctx: Context) => Promise<void>  // 插件卸载钩子
}

export interface ErpKernelConfig {
  port: number
  host?: string
}

export interface DatabaseConfig {
  connectionString: string
}

export interface AuthConfig {
  sessionSecret: string
  sessionMaxAge: number
}
