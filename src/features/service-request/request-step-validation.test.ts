import { describe, expect, it } from 'vitest'

import { schedulingError } from './request-step-validation'

describe('períodos da solicitação', () => {
  it('encerra novos pedidos no corte de São Paulo e permite períodos posteriores', () => {
    const date = '2026-12-01'
    expect(schedulingError(date, 'MORNING', new Date('2026-12-01T10:29:59Z'))).toBeUndefined()
    expect(schedulingError(date, 'MORNING', new Date('2026-12-01T10:30:00Z'))).toMatch(/30 minutos/)
    expect(schedulingError(date, 'AFTERNOON', new Date('2026-12-01T10:30:00Z'))).toBeUndefined()
  })

  it('respeita o horizonte pelo horário de início e exige uma data civil válida', () => {
    const now = new Date('2026-12-01T14:00:00Z')
    expect(schedulingError('2027-03-01', 'MORNING', now)).toBeUndefined()
    expect(schedulingError('2027-03-01', 'AFTERNOON', now)).toMatch(/90 dias/)
    expect(schedulingError('2027-02-30', 'MORNING', now)).toMatch(/data de atendimento inválida/i)
  })
})
