import { Conflict } from '@feathersjs/errors'

// Error hook: MongoDB geeft code 11000 (de Feathers-adapter zet die in error.data) als de unique index op email geschonden wordt.
// Zonder deze hook krijgt de client een 500, nu een duidelijke 409 Conflict.
export const uniqueEmail = async (context) => {
  if (context.error?.data?.code === 11000) {
    context.error = new Conflict('Dit e-mailadres is al in gebruik')
  }
}
