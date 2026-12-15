// // For more information about this file see https://dove.feathersjs.com/guides/cli/service.schemas.html
import { resolve, virtual } from '@feathersjs/schema'
import { Type, getValidator, querySyntax } from '@feathersjs/typebox'
import { ObjectIdSchema } from '@feathersjs/typebox'
import { dataValidator, queryValidator } from '../../validators.js'

// Main data model schema
export const registrationSchema = Type.Object(
  {
    _id: ObjectIdSchema(),
    trainingId: Type.String({ objectid: true }),
    userId: Type.String({ objectid: true }),
    trainingTitle: Type.String(),
    userName: Type.String()
  },
  { $id: 'Registration', additionalProperties: false }
)
export const registrationValidator = getValidator(registrationSchema, dataValidator)
export const registrationResolver = resolve({
  // Virtual fields: niet in de databank, opgehaald uit de andere services
  trainingTitle: virtual(async (registration, context) => {
    try {
      const training = await context.app.service('trainings').get(registration.trainingId)
      return training.title
    } catch (error) {
      return 'Verwijderde training'
    }
  }),
  userName: virtual(async (registration, context) => {
    try {
      const user = await context.app.service('users').get(registration.userId)
      return user.name
    } catch (error) {
      return 'Onbekende gebruiker'
    }
  })
})

export const registrationExternalResolver = resolve({})

// Schema for creating new entries
export const registrationDataSchema = Type.Pick(registrationSchema, ['trainingId'], {
  $id: 'RegistrationData'
})
export const registrationDataValidator = getValidator(registrationDataSchema, dataValidator)
export const registrationDataResolver = resolve({
  // Je schrijft altijd jezelf in, nooit iemand anders
  userId: async (value, registration, context) => {
    return context.params.user._id
  }
})

// Schema for allowed query properties
export const registrationQueryProperties = Type.Pick(registrationSchema, ['_id', 'trainingId', 'userId'])
export const registrationQuerySchema = Type.Intersect(
  [
    querySyntax(registrationQueryProperties),
    // Add additional query properties here
    Type.Object({}, { additionalProperties: false })
  ],
  { additionalProperties: false }
)
export const registrationQueryValidator = getValidator(registrationQuerySchema, queryValidator)
export const registrationQueryResolver = resolve({
  // Een ingelogde gebruiker ziet (en verwijdert) alleen zijn eigen inschrijvingen.
  // Bij interne calls (zonder params.user) wordt er niet gefilterd.
  userId: async (value, query, context) => {
    if (context.params.user) {
      return context.params.user._id
    }
    return value
  }
})
