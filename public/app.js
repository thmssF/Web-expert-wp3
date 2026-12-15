// ============================================================
// 1. Verbinding met de Feathers-server via socket.io
// ============================================================
const socket = io() // verbindt met dezelfde server waar deze pagina vandaan komt
const client = feathers()
client.configure(feathers.socketio(socket))
// Bewaart de JWT-token in localStorage, zodat je ingelogd blijft na een refresh
client.configure(feathers.authentication({ storage: window.localStorage }))

const trainingService = client.service('trainings')
const registrationService = client.service('registrations')
const userService = client.service('users')

// ============================================================
// 2. Toestand van de pagina
// ============================================================
let currentUser = null
let trainings = [] // alle trainingen
let myRegistrations = {} // trainingId -> registrationId (mijn inschrijvingen)

const $ = (selector) => document.querySelector(selector)

const isTrainer = () => currentUser && currentUser.permissions.includes('trainer')

// ============================================================
// 3. Hulpfuncties
// ============================================================

// Tekst veilig in HTML zetten (geen HTML-injectie via bv. een titel)
const escape = (text) =>
  String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

const formatDate = (iso) =>
  new Date(iso).toLocaleString('nl-BE', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

// Een Feathers-fout omzetten naar een leesbare melding
const errorText = (error) => {
  if (Array.isArray(error.data) && error.data.length > 0) {
    // validatiefout: data bevat de fouten van Ajv
    return error.data.map((e) => `${e.instancePath.replace('/', '') || 'data'}: ${e.message}`).join(', ')
  }
  return error.message
}

const showMessage = (text, ok = false) => {
  const el = $('#message')
  el.textContent = text
  el.className = ok ? 'ok' : ''
  el.hidden = false
  clearTimeout(showMessage.timer)
  showMessage.timer = setTimeout(() => (el.hidden = true), 4000)
}

const addLive = (text) => {
  const li = document.createElement('li')
  li.innerHTML = `<time>${new Date().toLocaleTimeString('nl-BE')}</time>${escape(text)}`
  $('#live').prepend(li)
}

// ============================================================
// 4. Schermen tonen
// ============================================================
const showAuth = () => {
  currentUser = null
  $('#auth').hidden = false
  $('#app').hidden = true
  $('#userbar').hidden = true
}

const showApp = async (user) => {
  currentUser = user
  $('#auth').hidden = true
  $('#app').hidden = false
  $('#userbar').hidden = false
  $('#user-info').textContent = `${user.name} (${isTrainer() ? 'trainer' : 'lid'})`
  $('#training-form').hidden = !isTrainer()
  await loadData()
}

// ============================================================
// 5. Data ophalen en tonen
// ============================================================
const loadData = async () => {
  const [trainingResult, registrationResult] = await Promise.all([
    trainingService.find({ query: { $sort: { date: 1 }, $limit: 50 } }),
    registrationService.find({ query: { $limit: 50 } }) // de server geeft enkel MIJN inschrijvingen
  ])
  trainings = trainingResult.data
  myRegistrations = {}
  registrationResult.data.forEach((r) => (myRegistrations[r.trainingId] = r._id))
  renderTrainings()
}

const renderTrainings = () => {
  const list = $('#trainings')
  if (trainings.length === 0) {
    list.innerHTML = '<li class="card empty">Nog geen trainingen gepland.</li>'
    return
  }

  list.innerHTML = trainings
    .map((t) => {
      const free = t.maxParticipants - t.registeredCount
      const registered = myRegistrations[t._id] !== undefined
      const own = t.trainerId === currentUser._id

      let button
      if (registered) {
        button = `<button class="secondary" data-action="unregister" data-id="${t._id}">Uitschrijven</button>`
      } else if (free <= 0) {
        button = `<button disabled>Volzet</button>`
      } else {
        button = `<button data-action="register" data-id="${t._id}">Inschrijven</button>`
      }
      const deleteButton = own ? `<button class="danger" data-action="delete" data-id="${t._id}">Verwijderen</button>` : ''

      return `
        <li class="card training">
          <div>
            <h3>${escape(t.title)} <span class="badge">${escape(t.level)}</span></h3>
            <div class="meta">${formatDate(t.date)} · trainer: ${escape(t.trainerName)}</div>
            <div class="meta places ${free <= 0 ? 'full' : ''}">${free} van ${t.maxParticipants} plaatsen vrij</div>
          </div>
          <div class="actions">${button}${deleteButton}</div>
        </li>`
    })
    .join('')
}

// Eén training opnieuw ophalen (bv. omdat registeredCount veranderd is)
const refreshTraining = async (trainingId) => {
  try {
    const updated = await trainingService.get(trainingId)
    trainings = trainings.map((t) => (t._id === updated._id ? updated : t))
    renderTrainings()
  } catch (error) {
    // training bestaat niet meer: niets te doen
  }
}

// ============================================================
// 6. Formulieren en knoppen
// ============================================================
$('#login-form').addEventListener('submit', async (event) => {
  event.preventDefault()
  const form = event.target
  try {
    const { user } = await client.authenticate({
      strategy: 'local',
      email: form.email.value,
      password: form.password.value
    })
    form.reset()
    await showApp(user)
  } catch (error) {
    showMessage('Inloggen mislukt: ' + errorText(error))
  }
})

$('#register-form').addEventListener('submit', async (event) => {
  event.preventDefault()
  const form = event.target
  try {
    await userService.create({ name: form.name.value, email: form.email.value, password: form.password.value })
    const { user } = await client.authenticate({ strategy: 'local', email: form.email.value, password: form.password.value })
    form.reset()
    await showApp(user)
    showMessage('Account aangemaakt, welkom!', true)
  } catch (error) {
    showMessage('Registreren mislukt: ' + errorText(error))
  }
})

$('#logout').addEventListener('click', async () => {
  await client.logout()
  $('#live').innerHTML = ''
  showAuth()
})

$('#training-form').addEventListener('submit', async (event) => {
  event.preventDefault()
  const form = event.target
  try {
    await trainingService.create({
      title: form.title.value,
      date: new Date(form.date.value).toISOString(), // datetime-local -> "2027-01-10T18:00:00.000Z"
      maxParticipants: Number(form.maxParticipants.value),
      level: form.level.value
    })
    form.reset()
    showMessage('Training aangemaakt', true)
    // De lijst wordt bijgewerkt door het 'created'-event (zie hieronder)
  } catch (error) {
    showMessage('Aanmaken mislukt: ' + errorText(error))
  }
})

// Eén listener voor alle knoppen in de lijst (event delegation)
$('#trainings').addEventListener('click', async (event) => {
  const button = event.target.closest('button[data-action]')
  if (!button) return
  const trainingId = button.dataset.id

  try {
    if (button.dataset.action === 'register') {
      await registrationService.create({ trainingId })
    }
    if (button.dataset.action === 'unregister') {
      await registrationService.remove(myRegistrations[trainingId])
    }
    if (button.dataset.action === 'delete' && confirm('Deze training verwijderen?')) {
      await trainingService.remove(trainingId)
    }
    // De lijst wordt bijgewerkt door de socket-events (zie hieronder)
  } catch (error) {
    showMessage(errorText(error))
  }
})

// ============================================================
// 7. Real-time: luisteren naar events van de server (sockets)
//    Deze events komen binnen voor ELKE wijziging, ook die van andere gebruikers.
// ============================================================
trainingService.on('created', (training) => {
  trainings.push(training)
  trainings.sort((a, b) => a.date.localeCompare(b.date))
  renderTrainings()
  addLive(`${training.trainerName} plande "${training.title}"`)
})

trainingService.on('patched', (training) => {
  trainings = trainings.map((t) => (t._id === training._id ? training : t))
  renderTrainings()
  addLive(`"${training.title}" werd aangepast`)
})

trainingService.on('removed', (training) => {
  trainings = trainings.filter((t) => t._id !== training._id)
  renderTrainings()
  addLive(`"${training.title}" werd geschrapt`)
})

registrationService.on('created', (registration) => {
  if (currentUser && registration.userId === currentUser._id) {
    myRegistrations[registration.trainingId] = registration._id
  }
  refreshTraining(registration.trainingId) // aantal vrije plaatsen opnieuw ophalen
  addLive(`${registration.userName} schreef zich in voor "${registration.trainingTitle}"`)
})

registrationService.on('removed', (registration) => {
  if (currentUser && registration.userId === currentUser._id) {
    delete myRegistrations[registration.trainingId]
  }
  refreshTraining(registration.trainingId)
  addLive(`${registration.userName} schreef zich uit voor "${registration.trainingTitle}"`)
})

// ============================================================
// 8. Opstarten: ben je nog ingelogd van vorige keer?
// ============================================================
client
  .reAuthenticate()
  .then(({ user }) => showApp(user))
  .catch(() => showAuth())
