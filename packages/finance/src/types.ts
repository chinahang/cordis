export type AccountType = 'asset' | 'liability' | 'equity' | 'revenue' | 'expense'

export interface Account {
  id: string
  code: string
  name: string
  type: AccountType
  parentId: string | null
  createdAt: Date
}

export interface JournalEntry {
  id: string
  date: string
  reference: string
  description: string
  createdBy: string
  createdAt: Date
}

export interface JournalLine {
  id: string
  entryId: string
  accountId: string
  debit: number
  credit: number
}
