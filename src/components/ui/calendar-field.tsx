import { CalendarDays } from 'lucide-react'
import { lazy, Suspense, useState, type ComponentProps } from 'react'

import { Button } from './button'
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from './dialog'
import { Input } from './input'
import { Skeleton } from './skeleton'

const ServiceCalendar = lazy(() => import('./service-calendar'))

interface CalendarFieldProps extends Omit<ComponentProps<typeof Input>, 'type' | 'onChange' | 'value' | 'min' | 'max'> {
  value: string
  min: string
  max: string
  disabledDay?(date: string): boolean
  onValueChange(value: string): void
}

export function CalendarField({ value, min, max, disabledDay, onValueChange, disabled, ...inputProps }: CalendarFieldProps) {
  const [open, setOpen] = useState(false)
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2">
      <Input {...inputProps} type="date" value={value} min={min} max={max} disabled={disabled} onChange={(event) => onValueChange(event.target.value)} />
      <Dialog open={open && !disabled} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button type="button" variant="outline" size="icon" className="shrink-0" aria-label="Abrir calendário" disabled={disabled}>
            <CalendarDays aria-hidden="true" />
          </Button>
        </DialogTrigger>
        <DialogContent className="max-w-sm gap-2 px-3 sm:px-5">
          <DialogTitle className="pr-12">Escolher data</DialogTitle>
          <DialogDescription>Calendário no horário de São Paulo.</DialogDescription>
          <Suspense fallback={<div role="status" aria-label="Carregando calendário"><Skeleton className="h-64" /></div>}>
            {open ? <ServiceCalendar value={value} min={min} max={max} disabledDay={disabledDay}
              onSelect={(date) => {
                onValueChange(date)
                setOpen(false)
              }} /> : null}
          </Suspense>
        </DialogContent>
      </Dialog>
    </div>
  )
}
