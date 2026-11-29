import {
  doc,
  getDoc,
  serverTimestamp,
  runTransaction,
  type Firestore,
} from 'firebase/firestore'

import { getFirebaseFirestore } from '../lib/firebase'
import { serviceSlotId } from '../services/service-period-policy'
import { isEffectivelyAvailable, parseWeeklyAvailability, routineAllows, WEEKDAYS } from '../services/availability-policy'
import {
  SERVICE_PERIODS,
  type ServicePeriod,
} from '../types/service-request'
import type {
  ProfessionalAvailabilityDay,
  ProfessionalAvailabilitySelection,
  AvailabilityExceptions,
  WeeklyAvailability,
} from '../types/professional-availability'

export interface ProfessionalAvailabilityRepository {
  loadRoutine(professionalId: string): Promise<WeeklyAvailability | null>
  saveRoutine(professionalId: string, routine: WeeklyAvailability): Promise<void>
  loadDay(
    professionalId: string,
    serviceDate: string,
  ): Promise<ProfessionalAvailabilityDay>
  saveDay(
    professionalId: string,
    serviceDate: string,
    selection: AvailabilityExceptions,
  ): Promise<void>
}

export function createProfessionalAvailabilityRepository(
  firestore: Firestore,
): ProfessionalAvailabilityRepository {
  return {
    async loadRoutine(professionalId) {
      return parseWeeklyAvailability((await getDoc(doc(firestore, 'professionalAvailability', professionalId))).data())
    },
    saveRoutine(professionalId, routine) {
      return runTransaction(firestore, async (transaction) => {
        transaction.set(doc(firestore, 'professionalAvailability', professionalId), {
          professionalId,
          paused: routine.paused,
          days: Object.fromEntries(WEEKDAYS.map((day, index) => [day, routine.days[index]])),
          updatedAt: serverTimestamp(),
        })
      })
    },
    async loadDay(professionalId, serviceDate) {
      const [routineSnapshot, ...snapshots] = await Promise.all([
        getDoc(doc(firestore, 'professionalAvailability', professionalId)),
        ...SERVICE_PERIODS.flatMap((period) => {
          const slotId = serviceSlotId(serviceDate, period)
          return [
            getDoc(
              doc(
                firestore,
                'professionalAvailability',
                professionalId,
                'slots',
                slotId,
              ),
            ),
            getDoc(
              doc(
                firestore,
                'professionalReservations',
                professionalId,
                'slots',
                slotId,
              ),
            ),
          ]
        }),
      ])
      const routine = parseWeeklyAvailability(routineSnapshot.data())

      return {
        serviceDate,
        periods: SERVICE_PERIODS.map((period, index) => {
          const slot = snapshots[index * 2]
          const exception = slot.exists() ? slot.data().available === true : null
          const reserved = snapshots[index * 2 + 1].exists()
          const routineAvailable = routineAllows(routine, serviceDate, period)
          return { period, available: isEffectivelyAvailable(reserved, exception, routineAvailable), reserved, exception, routineAvailable }
        }),
      }
    },

    async saveDay(professionalId, serviceDate, selection) {
      await runTransaction(firestore, async (transaction) => {
        const slots = await Promise.all(SERVICE_PERIODS.map(async (period) => {
          const slotId = serviceSlotId(serviceDate, period)
          const reserved = await transaction.get(doc(firestore, 'professionalReservations', professionalId, 'slots', slotId))
          return { period, slotId, reserved: reserved.exists() }
        }))
        for (const { period, slotId, reserved } of slots) {
          if (reserved) continue
          const reference = doc(firestore, 'professionalAvailability', professionalId, 'slots', slotId)
          const available = selection[period]
          if (available === null) transaction.delete(reference)
          else transaction.set(reference, {
            professionalId,
            serviceDate,
            period,
            available,
            updatedAt: serverTimestamp(),
          })
        }
      })
    },
  }
}

let defaultRepository: ProfessionalAvailabilityRepository | undefined

export function getProfessionalAvailabilityRepository() {
  defaultRepository ??= createProfessionalAvailabilityRepository(
    getFirebaseFirestore(),
  )
  return defaultRepository
}

export function availabilitySelectionFromDay(
  day: ProfessionalAvailabilityDay,
): ProfessionalAvailabilitySelection {
  return Object.fromEntries(
    day.periods.map((period) => [period.period, period.available]),
  ) as Record<ServicePeriod, boolean>
}
