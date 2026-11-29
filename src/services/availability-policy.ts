import { SERVICE_PERIODS, type ServicePeriod } from '../types/service-request'
import type { WeeklyAvailability } from '../types/professional-availability'

export const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const

export function parseWeeklyAvailability(value: unknown): WeeklyAvailability | null {
  if (!value || typeof value !== 'object' || !('paused' in value) || typeof value.paused !== 'boolean'
    || !('days' in value) || !value.days || typeof value.days !== 'object') return null
  const stored = value.days as Record<string, unknown>
  const days = WEEKDAYS.map((day) => stored[day])
  if (!days.every((day: unknown) => Array.isArray(day)
    && day.every((period) => SERVICE_PERIODS.includes(period))
    && new Set(day).size === day.length)) return null
  return { paused: value.paused, days: days as ServicePeriod[][] }
}

export function routineAllows(routine: WeeklyAvailability | null, serviceDate: string, period: ServicePeriod) {
  // The input is a civil date in São Paulo. UTC here preserves that date when obtaining its weekday.
  const weekday = new Date(`${serviceDate}T12:00:00Z`).getUTCDay()
  return !!routine && !routine.paused && (routine.days[(weekday + 6) % 7]?.includes(period) ?? false)
}

export function isEffectivelyAvailable(reserved: boolean, exception: boolean | null, routineAvailable: boolean) {
  return !reserved && (exception ?? routineAvailable)
}
