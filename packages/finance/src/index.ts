import { ErpPlugin } from '@cordis/erp-kernel'
import { tables } from './tables'
import { routes } from './routes'
import { events } from './events'
import { FinanceService } from './service'

export const financePlugin: ErpPlugin = {
  name: 'finance',
  version: '1.0.0',
  tables,
  routes,
  events,

  onInit: async (ctx) => {
    ctx.plugin(FinanceService)
  },

  onUninstall: async (ctx) => {
    // ponytail: custom cleanup logic here when needed
  },
}

export * from './types'
export { FinanceService } from './service'
