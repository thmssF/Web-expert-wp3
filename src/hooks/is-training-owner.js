import { Forbidden } from '@feathersjs/errors'

// Before hook op trainings.patch en trainings.remove
// Een trainer mag enkel zijn EIGEN trainingen wijzigen of verwijderen.
export const isTrainingOwner = async (context) => {
  const { app, id, params } = context

  // Interne calls (zonder ingelogde gebruiker) niet tegenhouden
  if (!params.user) {
    return context
  }

  // De training ophalen die gewijzigd/verwijderd wordt (geeft zelf 404 als ze niet bestaat)
  const training = await app.service('trainings').get(id)

  // ObjectId's vergelijk je niet met ===, daarom eerst naar tekst
  if (training.trainerId.toString() !== params.user._id.toString()) {
    throw new Forbidden('Je mag enkel je eigen trainingen wijzigen of verwijderen')
  }

  return context
}
