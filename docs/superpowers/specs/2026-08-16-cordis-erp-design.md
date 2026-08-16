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
export interface ErpPlugin {
  name: string
  version: string
  
  // 数据库迁移
  migrations: Migration[]
  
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

#### 2.4.2 财务模块示例

```typescript
// packages/finance/src/index.ts
import { Plugin } from 'cordis'
import { ErpPlugin } from '@cordis/erp-kernel'

export class FinancePlugin extends Plugin {
  static inject = ['db', 'auth'] as const
  
  name = 'finance'
  version = '1.0.0'
  
  migrations = [
    {
      name: 'create_accounts_table',
      up: `
        CREATE TABLE accounts (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          code VARCHAR(20) NOT NULL UNIQUE,
          name VARCHAR(100) NOT NULL,
          type VARCHAR(20) NOT NULL,
          parent_id UUID REFERENCES accounts(id),
          created_at TIMESTAMP DEFAULT NOW()
        )
      `,
      down: 'DROP TABLE accounts',
    },
  ]
  
  routes = [
    {
      method: 'GET',
      path: '/api/finance/accounts',
      handler: this.getAccounts.bind(this),
      auth: true,
    },
  ]
  
  events = [
    {
      name: 'inventory:stock-moved',
      handler: this.handleStockMoved.bind(this),
    },
  ]
}
```

### 2.5 应用入口

```typescript
// apps/erp-server/src/index.ts
import { Context } from 'cordis'
import { DatabaseService } from '@cordis/erp-services'
import { AuthService } from '@cordis/erp-services'
import { ErpKernel } from '@cordis/erp-kernel'
import { FinancePlugin } from '@cordis/finance'
import { InventoryPlugin } from '@cordis/inventory'

const ctx = new Context()

// 加载核心服务
ctx.plugin(DatabaseService, {
  databaseUrl: process.env.DATABASE_URL,
})

ctx.plugin(AuthService, {
  sessionSecret: process.env.SESSION_SECRET,
  sessionMaxAge: 7 * 24 * 60 * 60 * 1000,
})

ctx.plugin(ErpKernel, {
  port: parseInt(process.env.PORT || '3000'),
})

ctx.plugin(FinancePlugin, {})
ctx.plugin(InventoryPlugin, {})

await ctx.fiber.await()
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
