import { Context } from 'cordis'
import { DatabaseService, AuthService } from '@cordis/erp-services'
import { ErpKernelService } from '@cordis/erp-kernel'
import { ApiService, sessionMiddleware } from '@cordis/erp-api'

// 创建 Cordis 上下文
const ctx = new Context()

// 加载核心服务
ctx.plugin(DatabaseService, {
  connectionString: process.env.DATABASE_URL || 'postgresql://localhost:5432/erp',
})

ctx.plugin(AuthService, {
  sessionSecret: process.env.SESSION_SECRET || 'dev-secret',
  sessionMaxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
})

ctx.plugin(ErpKernelService, {
  port: parseInt(process.env.PORT || '3000'),
  host: process.env.HOST || 'localhost',
})

ctx.plugin(ApiService, {
  port: parseInt(process.env.PORT || '3000'),
  host: process.env.HOST || 'localhost',
})

// 注册中间件
const api = ctx.api as ApiService
api.use(sessionMiddleware)

// 初始化 ERP 内核
const erp = ctx.erp as ErpKernelService
await erp.initialize()

// 启动 API 服务器
await api.start()

console.log('ERP Server started successfully')
