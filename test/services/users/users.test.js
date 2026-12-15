// For more information about this file see https://dove.feathersjs.com/guides/cli/service.test.html
import assert from 'assert'
import { app } from '../../../src/app.js'
import { clearDatabase, createUser, PASSWORD } from '../../helpers.js'
import { userExternalResolver } from '../../../src/services/users/users.schema.js'

describe('users service', () => {
  const users = app.service('users')
  const extern = { provider: 'rest' } // zoals een request van buitenaf, zonder token

  beforeEach(clearDatabase)

  it('registered the service', () => {
    assert.ok(users, 'Registered the service')
  })

  it('registreert een nieuwe gebruiker als lid', async () => {
    const user = await users.create({ email: 'jan@test.be', name: 'Jan', password: PASSWORD }, extern)

    assert.strictEqual(user.email, 'jan@test.be')
    assert.deepStrictEqual(user.permissions, ['lid'])
  })

  it('de external resolver verbergt het wachtwoord voor de buitenwereld', async () => {
    // resolveExternal past niet het resultaat aan, maar wat naar buiten gestuurd wordt (context.dispatch).
    // Daarom testen we de resolver zelf.
    const user = await users.create({ email: 'jan@test.be', name: 'Jan', password: PASSWORD })
    const extern = await userExternalResolver.resolve(user, {})

    assert.strictEqual(extern.password, undefined)
    assert.strictEqual(extern.email, 'jan@test.be')
  })

  it('slaat het wachtwoord gehasht op', async () => {
    const user = await users.create({ email: 'jan@test.be', name: 'Jan', password: PASSWORD })

    assert.notStrictEqual(user.password, PASSWORD)
    assert.ok(user.password.startsWith('$2'), 'bcrypt-hash')
  })

  it('weigert een ongeldig e-mailadres', async () => {
    await assert.rejects(() => users.create({ email: 'geen-email', name: 'Jan', password: PASSWORD }, extern), {
      name: 'BadRequest'
    })
  })

  it('weigert een te kort wachtwoord', async () => {
    await assert.rejects(() => users.create({ email: 'jan@test.be', name: 'Jan', password: 'kort' }, extern), {
      name: 'BadRequest'
    })
  })

  it('weigert een te korte naam', async () => {
    await assert.rejects(() => users.create({ email: 'jan@test.be', name: 'J', password: PASSWORD }, extern), {
      name: 'BadRequest'
    })
  })

  it('laat niet toe dat je jezelf trainer maakt bij registratie', async () => {
    const data = { email: 'jan@test.be', name: 'Jan', password: PASSWORD, permissions: ['trainer'] }

    await assert.rejects(() => users.create(data, extern), { name: 'BadRequest' })
  })

  it('geeft 409 Conflict bij een dubbel e-mailadres', async () => {
    await users.create({ email: 'jan@test.be', name: 'Jan', password: PASSWORD })

    await assert.rejects(() => users.create({ email: 'jan@test.be', name: 'Jan 2', password: PASSWORD }, extern), {
      name: 'Conflict',
      code: 409
    })
  })

  it('laat niet toe dat je jezelf trainer maakt via patch', async () => {
    const jan = await createUser('jan@test.be', 'Jan')

    await assert.rejects(() => users.patch(jan.user._id, { permissions: ['trainer'] }, jan.params), {
      name: 'BadRequest'
    })
  })

  it('toont bij find enkel je eigen gegevens', async () => {
    const jan = await createUser('jan@test.be', 'Jan')
    await createUser('an@test.be', 'An')

    const result = await users.find(jan.params)

    assert.strictEqual(result.total, 1)
    assert.strictEqual(result.data[0].email, 'jan@test.be')
  })

  it('weigert find zonder token', async () => {
    await assert.rejects(() => users.find(extern), { name: 'NotAuthenticated' })
  })
})
