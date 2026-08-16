import { Context, Service } from 'cordis'
import { ErpKernelConfig, ErpPlugin, RouteDefinition, EventDefinition, TableDefinition } from './types'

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
  private tableDefinitions: TableDefinition[] = []
  
  constructor(ctx: Context, private config: ErpKernelConfig) {
    super(ctx, 'erp')
  }
  
  registerPlugin(plugin: ErpPlugin) {
    this.plugins.push(plugin)
    this.routes.push(...plugin.routes)
    this.events.push(...plugin.events)
    
    // 收集插件的表定义
    if (plugin.tables) {
      this.tableDefinitions.push(...plugin.tables)
    }
    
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
  
  getTableDefinitions(): TableDefinition[] {
    return this.tableDefinitions
  }
  
  async initialize() {
    // 创建数据库表
    for (const table of this.tableDefinitions) {
      await this.createTableIfNotExists(table)
    }
    
    // 调用插件初始化钩子
    for (const plugin of this.plugins) {
      if (plugin.onInit) {
        await plugin.onInit(this.ctx)
      }
    }
    
    this.ctx.logger.info(`ERP kernel initialized with ${this.plugins.length} plugins, ${this.tableDefinitions.length} tables`)
  }
  
  async uninstallPlugin(pluginName: string) {
    const plugin = this.plugins.find(p => p.name === pluginName)
    if (!plugin) throw new Error(`Plugin ${pluginName} not found`)
    
    // 1. 调用插件的 onUninstall 钩子（可选：备份数据、记录日志）
    if (plugin.onUninstall) {
      await plugin.onUninstall(this.ctx)
    }
    
    // 2. 执行 down 迁移（删除表）
    if (plugin.migrations?.down) {
      await plugin.migrations.down((this.ctx as any).db.instance)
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
  
  private async createTableIfNotExists(table: TableDefinition) {
    const sql = this.generateCreateTableSQL(table)
    await (this.ctx as any).db.instance.executeQuery(sql)
    this.ctx.logger.info(`Table ${table.name} created or already exists`)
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
  
  async destroy() {
    for (const plugin of this.plugins) {
      if (plugin.onDestroy) {
        await plugin.onDestroy(this.ctx)
      }
    }
  }
}

export * from './types'
