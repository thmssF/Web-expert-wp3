// Hulpfuncties die door alle testbestanden gebruikt worden
import { app } from '../src/app.js'

export const PASSWORD = 'wachtwoord123'

// Testdatabank leegmaken voor elke test, zodat tests elkaar niet beïnvloeden.
// (De tests gebruiken een aparte databank: zie config/test.json)
export const clearDatabase = async () => {
  const db = await app.get('mongodbClient')
  await db.collection('users').deleteMany({})
  await db.collection('trainings').deleteMany({})
  await db.collection('registrations').deleteMany({})
  // Zelfde unique index als in de echte databank (in mongosh aangemaakt)
  await db.collection('users').createIndex({ email: 1 }, { unique: true })
}

// Maakt een gebruiker, logt in en geeft params terug waarmee je
// "van buitenaf" (zoals via REST met een token) een service kan oproepen.
export const createUser = async (email, name, role = 'lid') => {
  const user = await app.service('users').create({ email, name, password: PASSWORD })

  if (role === 'trainer') {
    // Een trainer maak je in mongosh; hier rechtstreeks in de databank
    const db = await app.get('mongodbClient')
    await db.collection('users').updateOne({ _id: user._id }, { $set: { permissions: ['trainer'] } })
  }

  const { accessToken } = await app.service('authentication').create({ strategy: 'local', email, password: PASSWORD })

  return {
    user,
    params: { provider: 'rest', authentication: { strategy: 'jwt', accessToken } }
  }
}

// Een geldige training om mee te testen
export const trainingData = (overrides = {}) => ({
  title: 'Conditietraining',
  date: '2027-01-10T19:00:00.000Z',
  maxParticipants: 12,
  level: 'beginner',
  ...overrides
})
