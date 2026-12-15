// For more information about this file see https://dove.feathersjs.com/guides/cli/service.html
import { authenticate } from '@feathersjs/authentication'

import { hooks as schemaHooks } from '@feathersjs/schema'
import {
  registrationDataValidator,
  registrationQueryValidator,
  registrationResolver,
  registrationExternalResolver,
  registrationDataResolver,
  registrationQueryResolver
} from './registrations.schema.js'
import { RegistrationService, getOptions } from './registrations.class.js'
import { checkCapacity } from '../../hooks/check-capacity.js'

export const registrationPath = 'registrations'
// Geen patch: een inschrijving wijzig je niet, je maakt ze aan of verwijdert ze
export const registrationMethods = ['find', 'get', 'create', 'remove']

export * from './registrations.class.js'
export * from './registrations.schema.js'

// A configure function that registers the service and its hooks via `app.configure`
export const registration = app => {
  // Register our service on the Feathers application
  app.use(registrationPath, new RegistrationService(getOptions(app)), {
    // A list of all methods this service exposes externally
    methods: registrationMethods,
    // You can add additional custom events to be sent to clients here
    events: []
  })
  // Initialize hooks
  app.service(registrationPath).hooks({
    around: {
      all: [
        authenticate('jwt'),
        schemaHooks.resolveExternal(registrationExternalResolver),
        schemaHooks.resolveResult(registrationResolver)
      ]
    },
    before: {
      all: [
        schemaHooks.validateQuery(registrationQueryValidator),
        schemaHooks.resolveQuery(registrationQueryResolver)
      ],
      find: [],
      get: [],
      create: [
        schemaHooks.validateData(registrationDataValidator),
        checkCapacity,
        schemaHooks.resolveData(registrationDataResolver)
      ],
      remove: []
    },
    after: {
      all: []
    },
    error: {
      all: []
    }
  })
}
