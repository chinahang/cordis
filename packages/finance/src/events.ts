import { EventDefinition } from '@cordis/erp-kernel'

export const events: EventDefinition[] = [
  {
    name: 'inventory:stock-moved',
    handler: async (ctx, data) => {
      // ponytail: placeholder event handler, wire up when inventory module exists
      console.log('Stock moved:', data)
    },
  },
]
