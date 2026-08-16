# Cordis ERP 内核设计文档

## 1. 项目概述

**目标：** 基于 Cordis 构建通用 ERP 内核，模块化插件架构，支持财务、库存、销售、采购、HR 等模块。

**技术栈：**
- 运行时：Node.js + TypeScript
- 数据库：PostgreSQL + Kysely
- API：REST
- 认证：Session
- 架构：Cordis 插件系统

**部署模式：** 单租户

**推进方式：** MVP 验证 → 分阶段迭代

---

## 2. 架构设计

### 2.1 系统分层

```
┌─────────────────────────────────────────┐
│           ERP 应用层 (Plugins)           │
│  ┌─────┐ ┌─────┐ ┌─────┐ ┌─────┐      │
│  │财务 │ │库存 │ │销售 │ │采购 │ ...   │
│  └──┬──┘ └──┬──┘ └──┬──┘ └──┬──┘      │
├─────┼───────┼───────┼───────┼──────────┤
│           核心服务层 (Services)           │
│  ┌─────┐ ┌─────┐ ┌─────┐ ┌─────┐      │
│  │认证 │ │数据 │ │工作流│ │审计 │      │
│  └──┬──┘ └──┬──┘ └──┬──┘ └──┬──┘      │
├─────┼───────┼───────┼───────┼──────────┤
│           Cordis 内核 (Kernel)           │
│  ┌─────────────────────────────────┐   │
│  │ Context / Service / Plugin / Fiber│  │
│  └─────────────────────────────────┘   │
├─────────────────────────────────────────┤
│           基础设施层 (Infrastructure)    │
│  ┌─────┐ ┌─────┐ ┌─────┐ ┌─────┐      │
│  │Kysely│ │Redis │ │文件 │ │日志 │      │
│  └─────┘ └─────┘ └─────┘ └─────┘      │
└─────────────────────────────────────────┘
```

### 2.2 目录结构

```
cordis/
├── packages/
│   ├── core/                    # Cordis 内核（已有）
│   ├── erp-kernel/              # ERP 内核
│   │   ├── src/
│   │   │   ├── index.ts
│   │   │   ├── types.ts         # ERP 类型定义
│   │   │   └── utils.ts
│   │   └── package.json
│   ├── erp-services/            # 核心服务
│   │   ├── src/
│   │   │   ├── auth.ts          # 认证服务
│   │   │   ├── database.ts      # 数据库服务
│   │   │   ├── session.ts       # Session 管理
│   │   │   └── index.ts
│   │   └── package.json
│   ├── erp-api/                 # REST API 框架
│   │   ├── src/
│   │   │   ├── router.ts
│   │   │   ├── middleware.ts
│   │   │   └── index.ts
│   │   └── package.json
│   ├── finance/                 # 财务模块
│   │   ├── src/
│   │   │   ├── index.ts         # 插件入口
│   │   │   ├── accounts.ts      # 科目管理
│   │   │   ├── journal.ts       # 凭证
│   │   │   └── reports.ts       # 报表
│   │   ├── tests/
│   │   └── package.json
│   ├── inventory/               # 库存模块
│   │   ├── src/
│   │   │   ├── index.ts
│   │   │   ├── products.ts      # 商品
│   │   │   └── stock.ts         # 出入库
│   │   ├── tests/
│   │   └── package.json
│   └── ...
├── apps/
│   └── erp-server/              # 应用入口
│       ├── src/
│       │   └── index.ts
│       └── package.json
└── package.json
```

### 2.3 核心服务设计

#### 2.3.1 数据库服务

```typescript
// packages/erp-services/src/database.ts
import { Service } from 'cordis'
import { Kysely, PostgresDialect } from 'kysely'
import { Pool } from 'pg'

export class DatabaseService extends Service {
  static provide = 'db'
  
  private db: Kysely<Database>
  
  constructor(ctx: Context) {
    super(ctx)
    const pool = new Pool({ connectionString: ctx.config.databaseUrl })
    this.db = new Kysely<Database>({
      dialect: new PostgresDialect({ pool }),
    })
  }
  
  get instance() { return this.db }
  
  async destroy() {
    await this.db.destroy()
  }
}
```

#### 2.3.2 认证服务

```typescript
// packages/erp-services/src/auth.ts
import { Service } from 'cordis'

export interface User {
  id: string
  username: string
  email: string
  roles: string[]
}

export interface Session {
  id: string
  userId: string
  expiresAt: Date
}

export class AuthService extends Service {
  static provide = 'auth'
  
  async login(username: string, password: string): Promise<Session> {
    // 验证用户名密码
    // 创建 session
    // 返回 session
  }
  
  async validateSession(sessionId: string): Promise<User | null> {
    // 查找 session
    // 验证是否过期
    // 返回用户信息
  }
  
  async logout(sessionId: string): Promise<void> {
    // 删除 session
  }
}
```

#### 2.3.3 Session 中间件

```typescript
// packages/erp-api/src/middleware.ts
export async function sessionMiddleware(ctx: Context, next: () => Promise<void>) {
  const sessionId = ctx.request.cookies['session_id']
  
  if (sessionId) {
    const user = await ctx.auth.validateSession(sessionId)
    ctx.state.user = user
  }
  
  await next()
}
```

### 2.4 ERP 模块作为 Cordis 插件

#### 2.4.1 插件接口规范

```typescript
// packages/erp-kernel/src/types.ts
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

export interface ErpPlugin {
  name: string
  version: string
  
  // 数据库表定义（Schema-first）
  tables?: TableDefinition[]
  
  // 路由注册
  routes: RouteDefinition[]
  
  // 事件监听
  events: EventDefinition[]
  
  // 初始化钩子
  onInit?: (ctx: Context) => Promise<void>
  
  // 清理钩子
  onDestroy?: (ctx: Context) => Promise<void>
}

export interface RouteDefinition {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE'
  path: string
  handler: (ctx: Context) => Promise<any>
  auth?: boolean
  permissions?: string[]
}

export interface EventDefinition {
  name: string
  handler: (ctx: Context, data: any) => Promise<void>
}
```

#### 2.4.2 表命名规范

- 插件表名前缀：`{plugin_name}_{table_name}`
- 例如：`finance_accounts`, `inventory_products`, `sales_orders`
- 避免表名冲突，清晰标识归属

#### 2.4.3 统一插件模板结构（多文件）

每个 ERP 模块采用统一的多文件结构，职责清晰：

```
packages/finance/
├── src/
│   ├── index.ts         # 插件入口（ErpPlugin 对象）
│   ├── types.ts         # TypeScript 类型定义
│   ├── tables.ts        # 数据库表定义
│   ├── routes.ts        # API 路由
│   ├── events.ts        # 事件处理
│   └── service.ts       # 业务逻辑服务（可选）
├── package.json
└── tsconfig.json
```

**index.ts（插件入口）**

```typescript
import { ErpPlugin } from '@cordis/erp-kernel'
import { tables } from './tables'
import { routes } from './routes'
import { events } from './events'
import { FinanceService } from './service'

export const financePlugin: ErpPlugin = {
  name: 'finance',
  version: '1.0.0',
  tables,
  routes,
  events,

  onInit: async (ctx) => {
    ctx.plugin(FinanceService)
  },

  onUninstall: async (ctx) => {
    // 自定义卸载逻辑
  },
}

export * from './types'
export { FinanceService } from './service'
```

**types.ts（类型定义）**

```typescript
export type AccountType = 'asset' | 'liability' | 'equity' | 'revenue' | 'expense'

export interface Account {
  id: string
  code: string
  name: string
  type: AccountType
  parentId: string | null
  createdAt: Date
}

export interface JournalEntry {
  id: string
  date: string
  reference: string
  description: string
  createdBy: string
  createdAt: Date
}

export interface JournalLine {
  id: string
  entryId: string
  accountId: string
  debit: number
  credit: number
}
```

**tables.ts（表定义）**

```typescript
import { TableDefinition } from '@cordis/erp-kernel'

export const tables: TableDefinition[] = [
  {
    name: 'finance_accounts',
    columns: [
      { name: 'id', type: 'UUID', primary: true, default: 'gen_random_uuid()' },
      { name: 'code', type: 'VARCHAR(20)', unique: true, notNull: true },
      { name: 'name', type: 'VARCHAR(100)', notNull: true },
      { name: 'type', type: 'VARCHAR(20)', notNull: true },
      { name: 'parent_id', type: 'UUID', references: 'finance_accounts(id)' },
      { name: 'created_at', type: 'TIMESTAMP', default: 'NOW()' },
    ],
  },
  {
    name: 'finance_journal_entries',
    columns: [
      { name: 'id', type: 'UUID', primary: true, default: 'gen_random_uuid()' },
      { name: 'date', type: 'DATE', notNull: true },
      { name: 'reference', type: 'VARCHAR(50)' },
      { name: 'description', type: 'TEXT' },
      { name: 'created_by', type: 'UUID' },
      { name: 'created_at', type: 'TIMESTAMP', default: 'NOW()' },
    ],
  },
  {
    name: 'finance_journal_lines',
    columns: [
      { name: 'id', type: 'UUID', primary: true, default: 'gen_random_uuid()' },
      { name: 'entry_id', type: 'UUID', notNull: true, references: 'finance_journal_entries(id)' },
      { name: 'account_id', type: 'UUID', notNull: true, references: 'finance_accounts(id)' },
      { name: 'debit', type: 'DECIMAL(15,2)', notNull: true, default: '0' },
      { name: 'credit', type: 'DECIMAL(15,2)', notNull: true, default: '0' },
    ],
  },
]
```

**routes.ts（路由定义）**

```typescript
import { RouteDefinition } from '@cordis/erp-kernel'

export const routes: RouteDefinition[] = [
  {
    method: 'GET',
    path: '/api/finance/info',
    handler: async (ctx) => ({
      module: 'finance',
      version: '1.0.0',
      tables: ['finance_accounts', 'finance_journal_entries', 'finance_journal_lines'],
    }),
  },
  {
    method: 'GET',
    path: '/api/finance/accounts',
    handler: async (ctx) => {
      const db = ctx['db'] as any
      return db.instance.selectFrom('finance_accounts').selectAll().execute()
    },
    auth: true,
  },
  {
    method: 'POST',
    path: '/api/finance/accounts',
    handler: async (ctx) => {
      const db = ctx['db'] as any
      const { code, name, type } = ctx['request']?.body || {}
      return db.instance.insertInto('finance_accounts').values({ code, name, type }).returningAll().executeTakeFirst()
    },
    auth: true,
    permissions: ['finance:write'],
  },
]
```

**events.ts（事件定义）**

```typescript
import { EventDefinition } from '@cordis/erp-kernel'

export const events: EventDefinition[] = [
  {
    name: 'inventory:stock-moved',
    handler: async (ctx, data) => {
      console.log('Stock moved:', data)
    },
  },
]
```

**service.ts（业务逻辑服务）**

```typescript
import { Context, Service } from 'cordis'

export class FinanceService extends Service {
  static provide = 'finance'

  constructor(ctx: Context) {
    super(ctx, 'finance')
  }

  async getAccounts() {
    const db = this.ctx['db'] as any
    return db.instance.selectFrom('finance_accounts').selectAll().execute()
  }

  async createAccount(data: { code: string; name: string; type: string }) {
    const db = this.ctx['db'] as any
    return db.instance.insertInto('finance_accounts').values(data).returningAll().executeTakeFirst()
  }
}
```

#### 2.4.4 erp-kernel 自动迁移机制

```typescript
// packages/erp-kernel/src/index.ts
export class ErpKernelService extends Service {
  private plugins: ErpPlugin[] = []
  private tableDefinitions: TableDefinition[] = []
  
  registerPlugin(plugin: ErpPlugin) {
    this.plugins.push(plugin)
    
    // 收集所有插件的表定义
    if (plugin.tables) {
      this.tableDefinitions.push(...plugin.tables)
    }
    
    // 注册路由和事件
    this.routes.push(...plugin.routes)
    this.events.push(...plugin.events)
  }
  
  // 生成并执行迁移
  async initialize() {
    // 1. 检查哪些表不存在
    // 2. 生成 CREATE TABLE SQL
    // 3. 执行迁移
    // 4. 记录已执行的迁移
    
    for (const table of this.tableDefinitions) {
      await this.createTableIfNotExists(table)
    }
  }
  
  private async createTableIfNotExists(table: TableDefinition) {
    const sql = this.generateCreateTableSQL(table)
    await this.ctx.db.instance.executeQuery(sql)
  }
  
  private generateCreateTableSQL(table: TableDefinition): string {
    const columns = table.columns.map(col => {
      let definition = `${col.name} ${col.type}`
      if (col.primary) definition += ' PRIMARY KEY'
      if (col.unique) definition += ' UNIQUE'
      if (col.notNull) definition += ' NOT NULL'
      if (col.default) definition += ` DEFAULT ${col.default}`
      return definition
    }).join(', ')
    
    const foreignKeys = table.columns
      .filter(col => col.references)
      .map(col => `FOREIGN KEY (${col.name}) REFERENCES ${col.references}`)
      .join(', ')
    
    const allColumns = foreignKeys ? `${columns}, ${foreignKeys}` : columns
    
    return `CREATE TABLE IF NOT EXISTS ${table.name} (${allColumns})`
  }
}
```

#### 2.4.5 插件移除迁移脚本控制

当插件被移除时，通过迁移脚本控制数据库表的处理：

```typescript
// packages/erp-kernel/src/types.ts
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
  onUninstall?: (ctx: Context) => Promise<void>  // 新增：插件卸载钩子
}
```

```typescript
// packages/erp-kernel/src/index.ts
export class ErpKernelService extends Service {
  async uninstallPlugin(pluginName: string) {
    const plugin = this.plugins.find(p => p.name === pluginName)
    if (!plugin) throw new Error(`Plugin ${pluginName} not found`)
    
    // 1. 调用插件的 onUninstall 钩子（可选：备份数据、记录日志）
    if (plugin.onUninstall) {
      await plugin.onUninstall(this.ctx)
    }
    
    // 2. 执行 down 迁移（删除表）
    if (plugin.migrations?.down) {
      await plugin.migrations.down(this.ctx.db.instance)
    }
    
    // 3. 从注册列表移除
    this.plugins = this.plugins.filter(p => p.name !== pluginName)
    
    // 4. 清理路由和事件
    this.routes = this.routes.filter(r => !plugin.routes.includes(r))
    this.events = this.events.filter(e => !plugin.events.includes(e))
    
    // 5. 清理表定义
    if (plugin.tables) {
      this.tableDefinitions = this.tableDefinitions.filter(t => 
        !plugin.tables!.some(pt => pt.name === t.name)
      )
    }
    
    this.ctx.logger.info(`Plugin ${pluginName} uninstalled`)
  }
}
```

**使用示例：财务模块自定义移除行为**

```typescript
// packages/finance/src/index.ts
export const financePlugin: ErpPlugin = {
  name: 'finance',
  version: '1.0.0',
  tables,
  routes,
  events,

  onInit: async (ctx) => {
    ctx.plugin(FinanceService)
  },

  // 自定义卸载行为：先备份再删除
  onUninstall: async (ctx) => {
    const db = ctx['db'] as any
    // 1. 备份数据到归档表
    await db.instance
      .insertInto('finance_archive')
      .expression(db.instance.selectFrom('finance_accounts').selectAll())
      .execute()

    // 2. 记录卸载日志
    await db.instance
      .insertInto('system_audit_log')
      .values({ action: 'plugin_uninstalled', plugin: 'finance', timestamp: new Date() })
      .execute()
  },

  // down 迁移：删除表
  migrations: {
    up: async (db) => { /* 创建表（自动生成） */ },
    down: async (db) => {
      await db.schema.dropTable('finance_journal_lines').execute()
      await db.schema.dropTable('finance_journal_entries').execute()
      await db.schema.dropTable('finance_accounts').execute()
    },
  },
}
```

**安全措施：**
- **确认机制**: 移除前需要用户确认
- **数据备份**: 建议插件先备份再删除
- **审计日志**: 记录所有移除操作
- **级联检查**: 检查是否有其他插件依赖此表

### 2.5 应用入口

```typescript
// apps/erp-server/src/index.ts
import { Context } from 'cordis'
import { ErpKernelService } from '@cordis/erp-kernel'
import { ApiService, sessionMiddleware } from '@cordis/erp-api'
import { financePlugin } from '@cordis/erp-finance'

const ctx = new Context()

// 注册 ERP 内核服务
ctx.plugin(ErpKernelService, {
  port: parseInt(process.env.PORT || '3000'),
  host: process.env.HOST || 'localhost',
})

// 注册 API 服务
ctx.plugin(ApiService, {
  port: parseInt(process.env.PORT || '3000'),
  host: process.env.HOST || 'localhost',
})

// 等待插件初始化
await ctx.fiber.await()

// 注册业务插件
ctx.erp.registerPlugin(financePlugin)

// 注册中间件
ctx.api.use(sessionMiddleware)

// 启动服务器
await ctx.api.start()
```

### 2.6 事件驱动的模块通信

```typescript
// 模块间通过事件通信，不直接依赖

// 销售模块发布事件
await ctx.emit('sales:order-created', {
  orderId: '123',
  items: [{ productId: 'p1', quantity: 10, price: 100 }],
  total: 1000,
})

// 库存模块监听事件
ctx.on('sales:order-created', async (order) => {
  for (const item of order.items) {
    await this.deductStock(item.productId, item.quantity)
  }
})
```

---

## 3. MVP 阶段规划

### 阶段1：核心基础（Week 1-2）

**目标：** 搭建 ERP 内核框架，验证 Cordis 插件架构

**交付物：**
- `@cordis/erp-kernel` - ERP 内核包
- `@cordis/erp-services` - 核心服务（数据库、认证）
- `@cordis/erp-api` - REST API 框架
- `apps/erp-server` - 应用入口

**任务：**
1. 创建包结构和配置
2. 实现数据库服务（Kysely 集成）
3. 实现认证服务（Session 管理）
4. 实现 REST API 框架（路由、中间件）
5. 实现 ERP 内核（插件加载、事件系统）
6. 编写基础测试

### 阶段2：财务模块（Week 3-4）

**目标：** 实现财务模块，验证模块化架构

**交付物：**
- `@cordis/finance` - 财务模块
- 科目管理 CRUD
- 凭证管理
- 简单报表

### 阶段3：库存模块（Week 5-6）

**目标：** 实现库存模块，验证跨模块事件通信

**交付物：**
- `@cordis/inventory` - 库存模块
- 商品管理
- 出入库管理
- 与财务模块集成

---

## 4. 技术决策

| 决策点 | 选择 | 理由 |
|--------|------|------|
| 运行时 | Node.js + TypeScript | 与 Cordis 生态一致，类型安全 |
| 数据库 | PostgreSQL | 企业级，功能丰富 |
| 查询构建器 | Kysely | 轻量，类型安全，SQL 风格 |
| API | REST | 简单直接，易于集成 |
| 认证 | Session | 服务端状态，更安全 |
| 部署 | 单租户 | 简单，无需多租户复杂性 |

---

## 5. 风险与缓解

| 风险 | 影响 | 缓解措施 |
|------|------|----------|
| Cordis API 不稳定 | 高 | 锁定版本，关注 changelog |
| 性能问题 | 中 | 基准测试，优化查询 |
| 模块耦合 | 中 | 严格事件通信，避免直接依赖 |
| 数据一致性 | 高 | 事务管理，数据校验 |

---

## 6. 后续扩展

MVP 验证后，可扩展以下模块：

- **销售模块** - 订单管理、客户管理、报价
- **采购模块** - 采购订单、供应商管理
- **HR 模块** - 员工管理、考勤、薪资
- **CRM 模块** - 客户关系、销售线索
- **报表模块** - 通用报表引擎、数据分析

---

**文档版本：** v1.0
**创建日期：** 2026-08-16
**状态：** 已确认
