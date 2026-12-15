import { BadRequest, Conflict } from '@feathersjs/errors'

// Before hook op registrations.create
// Controleert of je je mag inschrijven voor een training, VOOR er iets opgeslagen wordt.
export const checkCapacity = async (context) => {
  const { app, data, params } = context

  // validateData heeft trainingId al omgezet naar een ObjectId; voor de queries gebruiken we de tekst-versie
  const trainingId = data.trainingId.toString()
  const userId = params.user._id.toString()

  // 1. Bestaat de training? get() gooit zelf een NotFound (404) als ze niet bestaat
  const training = await app.service('trainings').get(trainingId)

  // 2. Ben je al ingeschreven? ($limit: 0 = geen data ophalen, enkel het aantal (total))
  const mijnInschrijvingen = await app.service('registrations').find({
    query: { trainingId, userId, $limit: 0 }
  })
  if (mijnInschrijvingen.total > 0) {
    throw new Conflict('Je bent al ingeschreven voor deze training')
  }

  // 3. Is de training volzet?
  const alleInschrijvingen = await app.service('registrations').find({
    query: { trainingId, $limit: 0 }
  })
  if (alleInschrijvingen.total >= training.maxParticipants) {
    throw new BadRequest('Deze training is volzet')
  }
}
