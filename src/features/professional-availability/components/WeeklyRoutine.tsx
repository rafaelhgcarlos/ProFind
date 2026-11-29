import { useEffect, useState } from 'react'
import { Button } from '../../../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card'
import { professionalAvailabilityService } from '../../../services/professional-availability.service'
import { SERVICE_PERIOD_DEFINITIONS } from '../../../services/service-period-policy'
import { SERVICE_PERIODS, type ServicePeriod } from '../../../types/service-request'
import type { WeeklyAvailability } from '../../../types/professional-availability'

const dayNames = ['Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado', 'Domingo']
const blank = (): WeeklyAvailability => ({ paused: false, days: dayNames.map(() => []) })

export function WeeklyRoutine({ onSaved }: { onSaved(routine: WeeklyAvailability): void }) {
  const [routine, setRoutine] = useState(blank)
  const [saved, setSaved] = useState<WeeklyAvailability | null>(null)
  const [sourceDay, setSourceDay] = useState(0)
  const [destinationDay, setDestinationDay] = useState(1)
  const [loading, setLoading] = useState(true)
  const [loadFailed, setLoadFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [saveFailed, setSaveFailed] = useState(false)

  useEffect(() => {
    let active = true
    void Promise.resolve().then(() => professionalAvailabilityService.loadRoutine()).then((result) => {
      if (!active) return
      setSaved(result)
      setRoutine(result ?? blank())
    }).catch(() => { if (active) setLoadFailed(true) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [attempt])

  function toggle(day: number, period: ServicePeriod) {
    setRoutine((current) => ({
      ...current,
      days: current.days.map((periods, index) => index !== day ? periods
        : periods.includes(period) ? periods.filter((item) => item !== period) : [...periods, period]),
    }))
  }

  async function save() {
    setSaving(true)
    setMessage('')
    setSaveFailed(false)
    try {
      await professionalAvailabilityService.saveRoutine(routine)
      setSaved(routine)
      setMessage('Rotina salva.')
      onSaved(routine)
    } catch {
      setSaveFailed(true)
      setMessage('Não foi possível salvar a rotina. Sua seleção foi mantida. Tente novamente.')
    } finally {
      setSaving(false)
    }
  }

  return <Card id="agenda-rotina">
    <CardHeader>
      <CardTitle>Minha rotina semanal</CardTitle>
      <p className="text-sm text-muted-foreground">Escolha os períodos em que pode atender em cada dia. Datas já cadastradas continuam como exceções, inclusive períodos bloqueados. Consulte e remova essas exceções no calendário.</p>
    </CardHeader>
    <CardContent className="space-y-4">
      {loading ? <p role="status">Carregando rotina…</p> : loadFailed ? <div role="alert">
        <p>Não foi possível carregar a rotina.</p>
        <Button type="button" variant="outline" onClick={() => { setLoadFailed(false); setLoading(true); setAttempt((value) => value + 1) }}>Tentar carregar rotina novamente</Button>
      </div> : <>
        <p className="text-sm"><strong>Rotina salva</strong> · {saved
          ? saved.paused ? 'Pausada' : saved.days.some((day) => day.length)
            ? saved.days.map((periods, index) => periods.length ? `${dayNames[index]}: ${periods.map((period) => SERVICE_PERIOD_DEFINITIONS[period].label).join(', ')}` : '').filter(Boolean).join(' · ')
            : 'Sem períodos disponíveis'
          : 'Ainda não configurada'}</p>
        <fieldset disabled={saving} className="grid gap-3">
          <legend className="sr-only">Períodos da semana</legend>
          <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={routine.paused} onChange={(event) => setRoutine((current) => ({ ...current, paused: event.target.checked }))} /> Pausar rotina semanal</label>
          <div className="grid gap-2 sm:grid-cols-2">
            {routine.days.map((periods, day) => <fieldset key={dayNames[day]} className="rounded-md border px-3">
              <legend className="px-1 text-sm font-semibold">{dayNames[day]}</legend>
              <div className="flex flex-wrap gap-x-3">
                {SERVICE_PERIODS.map((period) => <label key={period} className="flex min-h-11 items-center gap-1.5 text-sm">
                  <input type="checkbox" checked={periods.includes(period)} onChange={() => toggle(day, period)} />
                  {SERVICE_PERIOD_DEFINITIONS[period].label}
                </label>)}
              </div>
            </fieldset>)}
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <label className="grid gap-1 text-sm">Copiar de<select className="min-h-11 rounded-md border bg-field px-2" value={sourceDay} onChange={(event) => setSourceDay(Number(event.target.value))}>
              {dayNames.map((name, index) => <option value={index} key={name}>{name}</option>)}
            </select></label>
            <label className="grid gap-1 text-sm">Copiar para<select className="min-h-11 rounded-md border bg-field px-2" value={destinationDay} onChange={(event) => setDestinationDay(Number(event.target.value))}>
              {dayNames.map((name, index) => <option value={index} key={name}>{name}</option>)}
            </select></label>
            <Button type="button" variant="outline" onClick={() => setRoutine((current) => ({
              ...current, days: current.days.map((periods, index) => index === destinationDay ? [...current.days[sourceDay]] : periods),
            }))}>Copiar horários</Button>
            <Button type="button" variant="outline" onClick={() => setRoutine((current) => ({
              ...current, days: current.days.map((periods, index) => index < 5 ? ['MORNING', 'AFTERNOON'] : periods),
            }))}>Manhã e tarde nos dias úteis</Button>
          </div>
          <Button type="button" className="w-fit" onClick={() => void save()} loading={saving}>Salvar rotina</Button>
        </fieldset>
        {message ? <p role={saveFailed ? 'alert' : 'status'}>{message}</p> : null}
      </>}
    </CardContent>
  </Card>
}
