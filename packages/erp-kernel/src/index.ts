import { Context, Service } from 'cordis'
import { ErpKernelConfig, ErpPlugin, RouteDefinition, EventDefinition } from './types'

declare module 'cordis' {
  interface Context {
    erp: ErpKernelService
  }
}

export class ErpKernelService extends Service {
  static provide = 'erp'
  
  private plugins: ErpPlugin[] = []
  private routes: RouteDefinition[] = []
  private events: EventDefinition[] = []
  
  constructor(ctx: Context, private config: ErpKernelConfig) {
    super(ctx, 'erp')
  }
  
  registerPlugin(plugin: ErpPlugin) {
    this.plugins.push(plugin)
    this.routes.push(...plugin.routes)
    this.events.push(...plugin.events)
    
    // 注册事件监听
    for (const event of plugin.events) {
      this.ctx.on(event.name as any, (data) => event.handler(this.ctx, data))
    }
    
    this.ctx.logger.info(`ERP plugin registered: ${plugin.name} v${plugin.version}`)
  }
  
  getRoutes(): RouteDefinition[] {
    return this.routes
  }
  
  getPlugins(): ErpPlugin[] {
    return this.plugins
  }
  
  async initialize() {
    for (const plugin of this.plugins) {
      if (plugin.onInit) {
        await plugin.onInit(this.ctx)
      }
    }
    this.ctx.logger.info(`ERP kernel initialized with ${this.plugins.length} plugins`)
  }
  
  async destroy() {
    for (const plugin of this.plugins) {
      if (plugin.onDestroy) {
        await plugin.onDestroy(this.ctx)
      }
    }
  }
}

export * from './types'
