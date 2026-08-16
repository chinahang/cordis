import { Context, Service } from 'cordis'

export class FinanceService extends Service {
  static provide = 'finance'

  constructor(ctx: Context) {
    super(ctx, 'finance')
  }

  async getAccounts() {
    const db = this.ctx['db'] as any
    return db.instance
      .selectFrom('finance_accounts')
      .selectAll()
      .execute()
  }

  async createAccount(data: { code: string; name: string; type: string }) {
    const db = this.ctx['db'] as any
    return db.instance
      .insertInto('finance_accounts')
      .values(data)
      .returningAll()
      .executeTakeFirst()
  }

  async getJournalEntries() {
    const db = this.ctx['db'] as any
    return db.instance
      .selectFrom('finance_journal_entries')
      .selectAll()
      .execute()
  }
}
