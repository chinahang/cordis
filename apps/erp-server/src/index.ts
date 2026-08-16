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

// 注册财务插件
ctx.erp.registerPlugin(financePlugin)

// 注册中间件
ctx.api.use(sessionMiddleware)

// 启动服务器
await ctx.api.start()

console.log('ERP Server started on http://localhost:3000')
console.log('Routes:', ctx.erp.getRoutes().length)
console.log('Plugins:', ctx.erp.getPlugins().length)
console.log('Tables:', ctx.erp.getTableDefinitions().length)
console.log('\nTry these endpoints:')
console.log('  GET  http://localhost:3000/api/finance/accounts')
console.log('  POST http://localhost:3000/api/finance/accounts')
console.log('  GET  http://localhost:3000/api/finance/journal-entries')
