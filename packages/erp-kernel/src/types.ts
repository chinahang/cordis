import { Context } from 'cordis'

export interface Migration {
  name: string
  up: string
  down: string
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
  migrations: Migration[]
  routes: RouteDefinition[]
  events: EventDefinition[]
  onInit?: (ctx: Context) => Promise<void>
  onDestroy?: (ctx: Context) => Promise<void>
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
