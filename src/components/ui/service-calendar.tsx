import { DayPicker, TZDate } from '@daypicker/react'
import { ptBR } from '@daypicker/react/locale/pt-BR'
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react'
import '@daypicker/react/style.css'

import { SERVICE_TIME_ZONE, serviceDateInTimeZone } from '../../services/service-period-policy'
import './service-calendar.css'

function calendarDate(value: string) {
  const [year, month, day] = value.split('-').map(Number)
  return new TZDate(year, month - 1, day, 12, SERVICE_TIME_ZONE)
}

export default function ServiceCalendar({ value, min, max, disabledDay, onSelect }: {
  value: string
  min: string
  max: string
  disabledDay?(date: string): boolean
  onSelect(date: string): void
}) {
  const first = calendarDate(min)
  const last = calendarDate(max)
  const selected = value >= min && value <= max ? calendarDate(value) : undefined

  return <DayPicker
    className="service-calendar"
    locale={ptBR}
    timeZone={SERVICE_TIME_ZONE}
    mode="single"
    autoFocus
    required
    selected={selected}
    defaultMonth={selected ?? first}
    startMonth={first}
    endMonth={last}
    disabled={[{ before: first, after: last }, ...(disabledDay ? [(date: Date) => disabledDay(serviceDateInTimeZone(date))] : [])]}
    onSelect={(date) => onSelect(serviceDateInTimeZone(date))}
    components={{
      Chevron: ({ orientation, className }) => {
        const Icon = orientation === 'left' ? ChevronLeft : orientation === 'right' ? ChevronRight : orientation === 'up' ? ChevronUp : ChevronDown
        return <Icon aria-hidden="true" className={className} size={20} />
      },
    }}
  />
}
