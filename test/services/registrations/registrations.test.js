// For more information about this file see https://dove.feathersjs.com/guides/cli/service.test.html
import assert from 'assert'
import { app } from '../../../src/app.js'
import { clearDatabase, createUser, trainingData } from '../../helpers.js'

describe('registrations service', () => {
  const registrations = app.service('registrations')
  const trainings = app.service('trainings')
  let tom, jan, an, training

  beforeEach(async () => {
    await clearDatabase()
    tom = await createUser('tom@test.be', 'Tom Trainer', 'trainer')
    jan = await createUser('jan@test.be', 'Jan Peeters')
    an = await createUser('an@test.be', 'An Claes')
    // een training met maar 1 plaats
    training = await trainings.create(trainingData({ title: 'Kleine groep', maxParticipants: 1 }), tom.params)
  })

  it('registered the service', () => {
    assert.ok(registrations, 'Registered the service')
  })

  it('een lid kan zich inschrijven, met userName en trainingTitle', async () => {
    const registration = await registrations.create({ trainingId: training._id.toString() }, jan.params)

    assert.strictEqual(registration.userId.toString(), jan.user._id.toString())
    assert.strictEqual(registration.userName, 'Jan Peeters')
    assert.strictEqual(registration.trainingTitle, 'Kleine groep')
  })

  it('registeredCount van de training gaat omhoog', async () => {
    await registrations.create({ trainingId: training._id.toString() }, jan.params)

    const updated = await trainings.get(training._id, jan.params)

    assert.strictEqual(updated.registeredCount, 1)
  })

  it('je kan je geen twee keer inschrijven (409)', async () => {
    await registrations.create({ trainingId: training._id.toString() }, jan.params)

    await assert.rejects(() => registrations.create({ trainingId: training._id.toString() }, jan.params), {
      name: 'Conflict'
    })
  })

  it('een volzette training weigert nieuwe inschrijvingen (400)', async () => {
    await registrations.create({ trainingId: training._id.toString() }, jan.params)

    await assert.rejects(() => registrations.create({ trainingId: training._id.toString() }, an.params), {
      name: 'BadRequest',
      message: 'Deze training is volzet'
    })
  })

  it('inschrijven voor een training die niet bestaat geeft 404', async () => {
    await assert.rejects(() => registrations.create({ trainingId: '6b20fe078f30f98601915d5c' }, jan.params), {
      name: 'NotFound'
    })
  })

  it('weigert een ongeldig trainingId', async () => {
    await assert.rejects(() => registrations.create({ trainingId: 'abc' }, jan.params), { name: 'BadRequest' })
  })

  it('je kan niet iemand anders inschrijven (userId meesturen mag niet)', async () => {
    const data = { trainingId: training._id.toString(), userId: an.user._id.toString() }

    await assert.rejects(() => registrations.create(data, jan.params), { name: 'BadRequest' })
  })

  it('je ziet enkel je eigen inschrijvingen', async () => {
    const groot = await trainings.create(trainingData({ maxParticipants: 10 }), tom.params)
    await registrations.create({ trainingId: groot._id.toString() }, jan.params)
    await registrations.create({ trainingId: groot._id.toString() }, an.params)

    const vanJan = await registrations.find(jan.params)

    assert.strictEqual(vanJan.total, 1)
    assert.strictEqual(vanJan.data[0].userName, 'Jan Peeters')
  })

  it('je kan de inschrijving van iemand anders niet verwijderen (404)', async () => {
    const registration = await registrations.create({ trainingId: training._id.toString() }, jan.params)

    await assert.rejects(() => registrations.remove(registration._id, an.params), { name: 'NotFound' })
  })

  it('je kan je uitschrijven, waarna er weer plaats is', async () => {
    const registration = await registrations.create({ trainingId: training._id.toString() }, jan.params)
    await registrations.remove(registration._id, jan.params)

    // nu kan An zich wel inschrijven
    const vanAn = await registrations.create({ trainingId: training._id.toString() }, an.params)

    assert.strictEqual(vanAn.userName, 'An Claes')
  })

  it('toont "Verwijderde training" als de training niet meer bestaat', async () => {
    const registration = await registrations.create({ trainingId: training._id.toString() }, jan.params)
    await trainings.remove(training._id, tom.params)

    const result = await registrations.get(registration._id, jan.params)

    assert.strictEqual(result.trainingTitle, 'Verwijderde training')
  })

  it('zonder token kan je niets met inschrijvingen (401)', async () => {
    await assert.rejects(() => registrations.find({ provider: 'rest' }), { name: 'NotAuthenticated' })
  })
})
