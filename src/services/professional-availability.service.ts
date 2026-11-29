import { getFirebaseAuth } from '../lib/firebase'
import {
  getProfessionalAvailabilityRepository,
  type ProfessionalAvailabilityRepository,
} from '../repositories/professional-availability.repository'
import {
  assertAvailabilityDate,
} from './service-period-policy'
import {
  SERVICE_PERIODS,
  ServiceRequestError,
} from '../types/service-request'
import { WEEKDAYS, parseWeeklyAvailability } from './availability-policy'
import type { AvailabilityExceptions, WeeklyAvailability } from '../types/professional-availability'

export interface ProfessionalAvailabilityServiceDependencies {
  getActorId(): string | null
  repository: ProfessionalAvailabilityRepository
  now?: () => Date
}

export function createProfessionalAvailabilityService(
  dependencies: ProfessionalAvailabilityServiceDependencies,
) {
  function professionalId() {
    const actorId = dependencies.getActorId()
    if (!actorId) {
      throw new ServiceRequestError(
        'unauthenticated',
        'Entre na sua conta para editar sua disponibilidade.',
      )
    }
    return actorId
  }

  function validateDate(serviceDate: string) {
    try {
      assertAvailabilityDate(
        serviceDate,
        dependencies.now?.() ?? new Date(),
      )
    } catch (error) {
      throw new ServiceRequestError(
        'validation',
        error instanceof Error ? error.message : 'Escolha uma data válida.',
        { cause: error },
      )
    }
  }

  return {
    loadRoutine() {
      return dependencies.repository.loadRoutine(professionalId())
    },
    saveRoutine(routine: WeeklyAvailability) {
      const valid = routine.days.length === 7 && parseWeeklyAvailability({
        paused: routine.paused,
        days: Object.fromEntries(WEEKDAYS.map((day, index) => [day, routine.days[index]])),
      })
      if (!valid) throw new ServiceRequestError('validation', 'Revise os dias e períodos da rotina.')
      return dependencies.repository.saveRoutine(professionalId(), valid)
    },
    loadDay(serviceDate: string) {
      validateDate(serviceDate)
      return dependencies.repository.loadDay(professionalId(), serviceDate)
    },

    async saveDay(
      serviceDate: string,
      selection: AvailabilityExceptions,
    ) {
      validateDate(serviceDate)
      if (
        SERVICE_PERIODS.some(
          (period) => selection[period] !== null && typeof selection[period] !== 'boolean',
        )
      ) {
        throw new ServiceRequestError(
          'validation',
          'Informe a disponibilidade de todos os períodos.',
        )
      }
      const actorId = professionalId()
      await dependencies.repository.saveDay(actorId, serviceDate, selection)
      return dependencies.repository.loadDay(actorId, serviceDate)
    },
  }
}

let defaultService:
  | ReturnType<typeof createProfessionalAvailabilityService>
  | undefined

function getDefaultService() {
  defaultService ??= createProfessionalAvailabilityService({
    getActorId: () => getFirebaseAuth().currentUser?.uid ?? null,
    repository: getProfessionalAvailabilityRepository(),
  })
  return defaultService
}

export const professionalAvailabilityService = {
  loadRoutine: () => getDefaultService().loadRoutine(),
  saveRoutine: (routine: WeeklyAvailability) => getDefaultService().saveRoutine(routine),
  loadDay(serviceDate: string) {
    return getDefaultService().loadDay(serviceDate)
  },
  saveDay(
    serviceDate: string,
    selection: AvailabilityExceptions,
  ) {
    return getDefaultService().saveDay(serviceDate, selection)
  },
}
