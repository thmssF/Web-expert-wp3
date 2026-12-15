// For more information about this file see https://dove.feathersjs.com/guides/cli/service.html
import { authenticate } from '@feathersjs/authentication'

import { hooks as schemaHooks } from '@feathersjs/schema'
import {
  trainingDataValidator,
  trainingPatchValidator,
  trainingQueryValidator,
  trainingResolver,
  trainingExternalResolver,
  trainingDataResolver,
  trainingPatchResolver,
  trainingQueryResolver
} from './trainings.schema.js'
import { TrainingService, getOptions } from './trainings.class.js'

export const trainingPath = 'trainings'
export const trainingMethods = ['find', 'get', 'create', 'patch', 'remove']

export * from './trainings.class.js'
export * from './trainings.schema.js'

// A configure function that registers the service and its hooks via `app.configure`
export const training = app => {
  // Register our service on the Feathers application
  app.use(trainingPath, new TrainingService(getOptions(app)), {
    // A list of all methods this service exposes externally
    methods: trainingMethods,
    // You can add additional custom events to be sent to clients here
    events: []
  })
  // Initialize hooks
  app.service(trainingPath).hooks({
    around: {
      all: [
        authenticate('jwt'),
        schemaHooks.resolveExternal(trainingExternalResolver),
        schemaHooks.resolveResult(trainingResolver)
      ]
    },
    before: {
      all: [
        schemaHooks.validateQuery(trainingQueryValidator),
        schemaHooks.resolveQuery(trainingQueryResolver)
      ],
      find: [],
      get: [],
      create: [
        schemaHooks.validateData(trainingDataValidator),
        schemaHooks.resolveData(trainingDataResolver)
      ],
      patch: [
        schemaHooks.validateData(trainingPatchValidator),
        schemaHooks.resolveData(trainingPatchResolver)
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
