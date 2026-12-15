// // For more information about this file see https://dove.feathersjs.com/guides/cli/service.schemas.html
import { resolve, virtual } from '@feathersjs/schema'
import { Type, getValidator, querySyntax } from '@feathersjs/typebox'
import { ObjectIdSchema } from '@feathersjs/typebox'
import { dataValidator, queryValidator } from '../../validators.js'

// Main data model schema
export const trainingSchema = Type.Object(
  {
    _id: ObjectIdSchema(),
    title: Type.String({ minLength: 3, maxLength: 50 }),
    date: Type.String({ format: 'date-time' }),
    maxParticipants: Type.Integer({ minimum: 1, maximum: 30 }),
    level: Type.Union([Type.Literal('beginner'), Type.Literal('gevorderd')]),
    trainerId: Type.String({ objectid: true }),
    trainerName: Type.String(),
    registeredCount: Type.Integer()
  },
  { $id: 'Training', additionalProperties: false }
)
export const trainingValidator = getValidator(trainingSchema, dataValidator)
export const trainingResolver = resolve({
  // Virtual field: staat niet in de databank, wordt bij elk resultaat opgehaald uit de users-service
  trainerName: virtual(async (training, context) => {
    try {
      const trainer = await context.app.service('users').get(training.trainerId)
      return trainer.name
    } catch (error) {
      // bv. de trainer is ondertussen verwijderd
      return 'Onbekende trainer'
    }
  }),
  // Virtual field: aantal inschrijvingen voor deze training (interne call, dus niet gefilterd op user)
  registeredCount: virtual(async (training, context) => {
    const result = await context.app.service('registrations').find({
      query: { trainingId: training._id.toString(), $limit: 0 }
    })
    return result.total
  })
})

export const trainingExternalResolver = resolve({})

// Schema for creating new entries
export const trainingDataSchema = Type.Pick(trainingSchema, ['title', 'date', 'maxParticipants', 'level'], {
  $id: 'TrainingData'
})
export const trainingDataValidator = getValidator(trainingDataSchema, dataValidator)
export const trainingDataResolver = resolve({
  // De trainer is altijd de ingelogde gebruiker (uit de JWT-token), niet iets wat de client meestuurt
  trainerId: async (value, training, context) => {
    return context.params.user._id
  }
})

// Schema for updating existing entries
export const trainingPatchSchema = Type.Partial(
  Type.Pick(trainingSchema, ['title', 'date', 'maxParticipants', 'level']),
  {
    $id: 'TrainingPatch'
  }
)
export const trainingPatchValidator = getValidator(trainingPatchSchema, dataValidator)
export const trainingPatchResolver = resolve({})

// Schema for allowed query properties
export const trainingQueryProperties = Type.Pick(trainingSchema, ['_id', 'title', 'date', 'level', 'trainerId'])
export const trainingQuerySchema = Type.Intersect(
  [
    querySyntax(trainingQueryProperties),
    // Add additional query properties here
    Type.Object({}, { additionalProperties: false })
  ],
  { additionalProperties: false }
)
export const trainingQueryValidator = getValidator(trainingQuerySchema, queryValidator)
export const trainingQueryResolver = resolve({})
