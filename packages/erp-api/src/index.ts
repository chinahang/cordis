import { Context, Service } from 'cordis'
import { IncomingMessage, ServerResponse, createServer } from 'http'
import { ErpKernelService, RouteDefinition } from '@cordis/erp-kernel'
import { sessionMiddleware } from './middleware'

export { sessionMiddleware }

declare module 'cordis' {
  interface Context {
    api: ApiService
  }
}

export interface Request extends IncomingMessage {
  body?: any
  params?: Record<string, string>
  query?: Record<string, string>
  user?: any
}

export interface Response extends ServerResponse {
  json: (data: any) => void
  status: (code: number) => Response
}

export interface Middleware {
  (ctx: Context, req: Request, res: Response, next: () => Promise<void>): Promise<void>
}

export class ApiService extends Service {
  static provide = 'api'
  
  private server: any
  private middlewares: Middleware[] = []
  
  constructor(ctx: Context, private config: { port: number; host?: string }) {
    super(ctx, 'api')
  }
  
  use(middleware: Middleware) {
    this.middlewares.push(middleware)
  }
  
  async start() {
    const erp = this.ctx['erp'] as ErpKernelService
    if (!erp) {
      throw new Error('ERP kernel not initialized')
    }
    
    this.server = createServer(async (req: IncomingMessage, res: ServerResponse) => {
      const request = req as Request
      const response = res as Response
      
      // 添加辅助方法
      response.json = (data: any) => {
        res.setHeader('Content-Type', 'application/json')
        res.end(JSON.stringify(data))
      }
      
      response.status = (code: number) => {
        res.statusCode = code
        return response
      }
      
      // 解析请求体
      await this.parseBody(request)
      
      // 解析查询参数
      this.parseQuery(request)
      
      // 执行中间件
      await this.executeMiddlewares(request, response)
      
      // 匹配路由
      const route = this.matchRoute(erp.getRoutes(), request)
      if (route) {
        try {
          // 检查认证
          if (route.auth && !request.user) {
            response.status(401).json({ error: 'Unauthorized' })
            return
          }
          
          // 检查权限
          if (route.permissions && request.user) {
            const hasPermission = route.permissions.every(p => 
              request.user.roles.includes(p)
            )
            if (!hasPermission) {
              response.status(403).json({ error: 'Forbidden' })
              return
            }
          }
          
          const result = await route.handler(this.ctx)
          response.json(result)
        } catch (error) {
          this.ctx.logger.error(error)
          response.status(500).json({ error: 'Internal Server Error' })
        }
      } else {
        response.status(404).json({ error: 'Not Found' })
      }
    })
    
    return new Promise<void>((resolve) => {
      this.server.listen(this.config.port, this.config.host, () => {
        this.ctx.logger.info(`ERP API server listening on ${this.config.host || 'localhost'}:${this.config.port}`)
        resolve()
      })
    })
  }
  
  async stop() {
    if (this.server) {
      return new Promise<void>((resolve) => {
        this.server.close(() => resolve())
      })
    }
  }
  
  private async parseBody(req: Request) {
    return new Promise<void>((resolve) => {
      let body = ''
      req.on('data', (chunk) => {
        body += chunk.toString()
      })
      req.on('end', () => {
        try {
          req.body = body ? JSON.parse(body) : {}
        } catch {
          req.body = {}
        }
        resolve()
      })
    })
  }
  
  private parseQuery(req: Request) {
    const url = new URL(req.url || '/', `http://${req.headers.host}`)
    req.query = Object.fromEntries(url.searchParams)
  }
  
  private matchRoute(routes: RouteDefinition[], req: Request): RouteDefinition | null {
    const url = new URL(req.url || '/', `http://${req.headers.host}`)
    
    for (const route of routes) {
      if (route.method !== req.method) continue
      
      const routeParts = route.path.split('/')
      const urlParts = url.pathname.split('/')
      
      if (routeParts.length !== urlParts.length) continue
      
      const params: Record<string, string> = {}
      let match = true
      
      for (let i = 0; i < routeParts.length; i++) {
        if (routeParts[i].startsWith(':')) {
          params[routeParts[i].slice(1)] = urlParts[i]
        } else if (routeParts[i] !== urlParts[i]) {
          match = false
          break
        }
      }
      
      if (match) {
        req.params = params
        return route
      }
    }
    
    return null
  }
  
  private async executeMiddlewares(req: Request, res: Response) {
    let index = 0
    
    const next = async () => {
      if (index < this.middlewares.length) {
        const middleware = this.middlewares[index++]
        await middleware(this.ctx, req, res, next)
      }
    }
    
    await next()
  }
}
