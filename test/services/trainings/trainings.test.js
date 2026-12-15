// For more information about this file see https://dove.feathersjs.com/guides/cli/service.test.html
import assert from 'assert'
import { ObjectId } from 'mongodb'
import { app } from '../../../src/app.js'
import { clearDatabase, createUser, trainingData } from '../../helpers.js'

describe('trainings service', () => {
  const trainings = app.service('trainings')
  let tom, sara, jan // trainer, andere trainer, lid

  beforeEach(async () => {
    await clearDatabase()
    tom = await createUser('tom@test.be', 'Tom Trainer', 'trainer')
    sara = await createUser('sara@test.be', 'Sara Coach', 'trainer')
    jan = await createUser('jan@test.be', 'Jan Lid')
  })

  it('registered the service', () => {
    assert.ok(trainings, 'Registered the service')
  })

  describe('aanmaken', () => {
    it('een trainer kan een training aanmaken', async () => {
      const training = await trainings.create(trainingData(), tom.params)

      assert.strictEqual(training.title, 'Conditietraining')
      assert.strictEqual(training.trainerId.toString(), tom.user._id.toString())
    })

    it('vult de virtual fields trainerName en registeredCount in', async () => {
      const training = await trainings.create(trainingData(), tom.params)

      assert.strictEqual(training.trainerName, 'Tom Trainer')
      assert.strictEqual(training.registeredCount, 0)
    })

    it('een lid mag geen training aanmaken (403)', async () => {
      await assert.rejects(() => trainings.create(trainingData(), jan.params), { name: 'Forbidden' })
    })

    it('zonder token kan niemand een training aanmaken (401)', async () => {
      await assert.rejects(() => trainings.create(trainingData(), { provider: 'rest' }), { name: 'NotAuthenticated' })
    })

    it('weigert een te korte titel', async () => {
      await assert.rejects(() => trainings.create(trainingData({ title: 'Yo' }), tom.params), { name: 'BadRequest' })
    })

    it('weigert een ongeldige datum', async () => {
      await assert.rejects(() => trainings.create(trainingData({ date: 'morgen' }), tom.params), { name: 'BadRequest' })
    })

    it('weigert meer dan 30 deelnemers', async () => {
      await assert.rejects(() => trainings.create(trainingData({ maxParticipants: 31 }), tom.params), {
        name: 'BadRequest'
      })
    })

    it('weigert een onbekend niveau', async () => {
      await assert.rejects(() => trainings.create(trainingData({ level: 'pro' }), tom.params), { name: 'BadRequest' })
    })

    it('weigert een zelf meegestuurde trainerId', async () => {
      const data = trainingData({ trainerId: sara.user._id.toString() })

      await assert.rejects(() => trainings.create(data, tom.params), { name: 'BadRequest' })
    })
  })

  describe('bekijken', () => {
    it('een lid kan trainingen bekijken en filteren op niveau', async () => {
      await trainings.create(trainingData({ level: 'beginner' }), tom.params)
      await trainings.create(trainingData({ level: 'gevorderd' }), tom.params)

      const alle = await trainings.find(jan.params)
      const beginners = await trainings.find({ ...jan.params, query: { level: 'beginner' } })

      assert.strictEqual(alle.total, 2)
      assert.strictEqual(beginners.total, 1)
    })

    it('toont "Onbekende trainer" als de trainer niet meer bestaat', async () => {
      // rechtstreeks in de databank, met een trainerId die niet bestaat
      const db = await app.get('mongodbClient')
      const { insertedId } = await db.collection('trainings').insertOne({ ...trainingData(), trainerId: new ObjectId() })

      const training = await trainings.get(insertedId, jan.params)

      assert.strictEqual(training.trainerName, 'Onbekende trainer')
    })
  })

  describe('wijzigen en verwijderen', () => {
    let training

    beforeEach(async () => {
      training = await trainings.create(trainingData(), tom.params)
    })

    it('de eigen trainer kan zijn training wijzigen', async () => {
      const updated = await trainings.patch(training._id, { maxParticipants: 5 }, tom.params)

      assert.strictEqual(updated.maxParticipants, 5)
      assert.strictEqual(updated.title, 'Conditietraining')
    })

    it('een andere trainer mag de training niet wijzigen (403)', async () => {
      await assert.rejects(() => trainings.patch(training._id, { maxParticipants: 5 }, sara.params), {
        name: 'Forbidden'
      })
    })

    it('een lid mag de training niet wijzigen (403)', async () => {
      await assert.rejects(() => trainings.patch(training._id, { maxParticipants: 5 }, jan.params), {
        name: 'Forbidden'
      })
    })

    it('ook bij wijzigen geldt de validatie', async () => {
      await assert.rejects(() => trainings.patch(training._id, { maxParticipants: 99 }, tom.params), {
        name: 'BadRequest'
      })
    })

    it('een andere trainer mag de training niet verwijderen (403)', async () => {
      await assert.rejects(() => trainings.remove(training._id, sara.params), { name: 'Forbidden' })
    })

    it('de eigen trainer kan zijn training verwijderen', async () => {
      await trainings.remove(training._id, tom.params)

      await assert.rejects(() => trainings.get(training._id), { name: 'NotFound' })
    })
  })
})
