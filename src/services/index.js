import { registration } from './registrations/registrations.js'
import { training } from './trainings/trainings.js'
import { user } from './users/users.js'
export const services = app => {
  app.configure(registration)

  app.configure(training)

  app.configure(user)

  // All services will be registered here
}
