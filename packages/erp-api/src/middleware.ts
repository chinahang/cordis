import { Context } from 'cordis'
import { Request, Response } from './index'
import { AuthService } from '@cordis/erp-services'

export async function sessionMiddleware(ctx: Context, req: Request, res: Response, next: () => Promise<void>) {
  const sessionId = req.headers.cookie?.split(';')
    .find(c => c.trim().startsWith('session_id='))
    ?.split('=')[1]
  
  if (sessionId) {
    const auth = ctx.auth as AuthService
    const user = await auth.validateSession(sessionId)
    if (user) {
      req.user = user
    }
  }
  
  await next()
}
