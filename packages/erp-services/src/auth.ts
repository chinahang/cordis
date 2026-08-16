import { Context, Service } from 'cordis'
import { AuthConfig } from '@cordis/erp-kernel'
import { DatabaseService } from './database'

declare module 'cordis' {
  interface Context {
    auth: AuthService
  }
}

export interface User {
  id: string
  username: string
  email: string
  roles: string[]
  passwordHash: string
}

export interface Session {
  id: string
  userId: string
  expiresAt: Date
  createdAt: Date
}

export class AuthService extends Service {
  static provide = 'auth'
  
  constructor(ctx: Context, private config: AuthConfig) {
    super(ctx, 'auth')
  }
  
  private get db(): DatabaseService {
    return this.ctx.db
  }
  
  async login(username: string, password: string): Promise<Session> {
    // 查找用户
    const user = await this.db.instance
      .selectFrom('users')
      .where('username', '=', username)
      .selectAll()
      .executeTakeFirst()
    
    if (!user) {
      throw new Error('Invalid username or password')
    }
    
    // 验证密码 (简化版本，实际应使用 bcrypt)
    if (user.passwordHash !== password) {
      throw new Error('Invalid username or password')
    }
    
    // 创建 session
    const sessionId = this.generateSessionId()
    const expiresAt = new Date(Date.now() + this.config.sessionMaxAge)
    
    await this.db.instance
      .insertInto('sessions')
      .values({
        id: sessionId,
        userId: user.id,
        expiresAt,
        createdAt: new Date(),
      })
      .execute()
    
    return {
      id: sessionId,
      userId: user.id,
      expiresAt,
      createdAt: new Date(),
    }
  }
  
  async validateSession(sessionId: string): Promise<User | null> {
    const session = await this.db.instance
      .selectFrom('sessions')
      .where('id', '=', sessionId)
      .where('expiresAt', '>', new Date())
      .selectAll()
      .executeTakeFirst()
    
    if (!session) {
      return null
    }
    
    const user = await this.db.instance
      .selectFrom('users')
      .where('id', '=', session.userId)
      .selectAll()
      .executeTakeFirst()
    
    if (!user) {
      return null
    }
    
    return {
      id: user.id,
      username: user.username,
      email: user.email,
      roles: user.roles,
      passwordHash: user.passwordHash,
    }
  }
  
  async logout(sessionId: string): Promise<void> {
    await this.db.instance
      .deleteFrom('sessions')
      .where('id', '=', sessionId)
      .execute()
  }
  
  async createUser(username: string, email: string, password: string, roles: string[] = []): Promise<User> {
    const passwordHash = password // 简化版本，实际应使用 bcrypt
    
    const user = await this.db.instance
      .insertInto('users')
      .values({
        id: this.generateSessionId(),
        username,
        email,
        roles,
        passwordHash,
      })
      .returningAll()
      .executeTakeFirst()
    
    return user! as User
  }
  
  private generateSessionId(): string {
    return Math.random().toString(36).substring(2) + Date.now().toString(36)
  }
}
