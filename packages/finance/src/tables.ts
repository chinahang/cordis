import { TableDefinition } from '@cordis/erp-kernel'

export const tables: TableDefinition[] = [
  {
    name: 'finance_accounts',
    columns: [
      { name: 'id', type: 'UUID', primary: true, default: 'gen_random_uuid()' },
      { name: 'code', type: 'VARCHAR(20)', unique: true, notNull: true },
      { name: 'name', type: 'VARCHAR(100)', notNull: true },
      { name: 'type', type: 'VARCHAR(20)', notNull: true },
      { name: 'parent_id', type: 'UUID', references: 'finance_accounts(id)' },
      { name: 'created_at', type: 'TIMESTAMP', default: 'NOW()' },
    ],
  },
  {
    name: 'finance_journal_entries',
    columns: [
      { name: 'id', type: 'UUID', primary: true, default: 'gen_random_uuid()' },
      { name: 'date', type: 'DATE', notNull: true },
      { name: 'reference', type: 'VARCHAR(50)' },
      { name: 'description', type: 'TEXT' },
      { name: 'created_by', type: 'UUID' },
      { name: 'created_at', type: 'TIMESTAMP', default: 'NOW()' },
    ],
  },
  {
    name: 'finance_journal_lines',
    columns: [
      { name: 'id', type: 'UUID', primary: true, default: 'gen_random_uuid()' },
      { name: 'entry_id', type: 'UUID', notNull: true, references: 'finance_journal_entries(id)' },
      { name: 'account_id', type: 'UUID', notNull: true, references: 'finance_accounts(id)' },
      { name: 'debit', type: 'DECIMAL(15,2)', notNull: true, default: '0' },
      { name: 'credit', type: 'DECIMAL(15,2)', notNull: true, default: '0' },
    ],
  },
]
