import { RouteDefinition } from '@cordis/erp-kernel'

export const routes: RouteDefinition[] = [
  {
    method: 'GET',
    path: '/api/finance/info',
    handler: async (ctx) => {
      return {
        module: 'finance',
        version: '1.0.0',
        tables: ['finance_accounts', 'finance_journal_entries', 'finance_journal_lines'],
      }
    },
  },
  {
    method: 'GET',
    path: '/api/finance/accounts',
    handler: async (ctx) => {
      const db = ctx['db'] as any
      const accounts = await db.instance
        .selectFrom('finance_accounts')
        .selectAll()
        .execute()
      return accounts
    },
    auth: true,
  },
  {
    method: 'POST',
    path: '/api/finance/accounts',
    handler: async (ctx) => {
      const db = ctx['db'] as any
      const { code, name, type } = ctx['request']?.body || {}
      const account = await db.instance
        .insertInto('finance_accounts')
        .values({ code, name, type })
        .returningAll()
        .executeTakeFirst()
      return account
    },
    auth: true,
    permissions: ['finance:write'],
  },
  {
    method: 'GET',
    path: '/api/finance/journal-entries',
    handler: async (ctx) => {
      const db = ctx['db'] as any
      const entries = await db.instance
        .selectFrom('finance_journal_entries')
        .selectAll()
        .execute()
      return entries
    },
    auth: true,
  },
]
