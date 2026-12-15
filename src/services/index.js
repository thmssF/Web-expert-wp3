import { training } from './trainings/trainings.js'
import { user } from './users/users.js'
export const services = app => {
  app.configure(training)

  app.configure(user)

  // All services will be registered here
}
