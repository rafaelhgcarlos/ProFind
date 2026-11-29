import * as z from 'zod/mini'

import { normalizePostalCode } from '../../services/postal-code.service'
import { availabilityDateBounds, getServiceRequestSchedulingWindow } from '../../services/service-period-policy'
import { normalizeServiceDescription, serviceDescriptionError } from '../../services/service-request-description'
import { SERVICE_PERIODS, type ServicePeriod } from '../../types/service-request'
import { isIbgeMunicipalityCodeForState } from '../../utils/ibge'

const fieldsRequired = (message: string, max: number) =>
  z.string().check(z.trim(), z.minLength(1, { error: message }), z.maxLength(max, { error: `Use até ${max} caracteres.` }))

export const requestStepNames = ['Serviço', 'Endereço', 'Data e período', 'Revisão'] as const
const schemas = [
  z.object({
    category: z.string().check(z.minLength(1, { error: 'Escolha uma categoria.' })),
    specialty: z.string().check(z.minLength(1, { error: 'Escolha uma especialidade desta categoria.' })),
    description: z.string().check((context) => {
      const message = serviceDescriptionError(normalizeServiceDescription(context.value))
      if (message) context.issues.push({ code: 'custom', message, input: context.value })
    }),
  }),
  z.object({
    postal: z.string().check(z.refine((value) => normalizePostalCode(value).length === 8, { error: 'Informe os oito dígitos do CEP.' })),
    state: z.string().check(z.minLength(1, { error: 'Selecione o estado.' })),
    city: z.string().check(z.minLength(1, { error: 'Selecione o município na lista.' })),
    street: fieldsRequired('Informe o logradouro.', 160),
    number: fieldsRequired('Informe o número do local.', 30),
    neighborhood: fieldsRequired('Informe o bairro.', 120),
    complement: z.string().check(z.trim(), z.maxLength(120, { error: 'Use até 120 caracteres.' })),
  }).check(z.refine(({ state, city }) => !city || isIbgeMunicipalityCodeForState(state, city), {
    path: ['city'],
    error: 'Selecione um município válido para o estado.',
  })),
  z.object({
    date: z.iso.date('Escolha uma data válida.').check(z.refine((date) => {
      const bounds = availabilityDateBounds()
      return date >= bounds.min && date <= bounds.max
    }, { error: 'Escolha uma data no intervalo disponível.' })),
    period: z.enum(SERVICE_PERIODS, 'Selecione um período.'),
  }).check(({ value: { date, period }, issues }) => {
    const message = schedulingError(date, period)
    if (message) issues.push({ code: 'custom', path: ['period'], input: period, message })
  }),
] as const

export function schedulingError(date: string, period: ServicePeriod, now = new Date()) {
  try {
    getServiceRequestSchedulingWindow(date, period, now)
  } catch (error) {
    return error instanceof Error ? error.message : 'Escolha outra data ou período.'
  }
}

export function validateRequestStep(step: number, values: Record<string, string>) {
  const result = schemas[step]?.safeParse(values)
  return result?.success === false ? result.error.issues : []
}
