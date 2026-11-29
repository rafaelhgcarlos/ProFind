import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { professionalAvailabilityService } from '../../../services/professional-availability.service'
import { ProfessionalAvailabilityPage } from './ProfessionalAvailabilityPage'

vi.mock('../../../services/professional-availability.service', () => ({
  professionalAvailabilityService: {
    loadRoutine: vi.fn(),
    saveRoutine: vi.fn(),
    loadDay: vi.fn(),
    saveDay: vi.fn(),
  },
}))

vi.mock('../../../components/layout/ProfessionalLayout', () => ({
  ProfessionalLayout: ({ children }: { children: React.ReactNode }) => (
    <main>{children}</main>
  ),
}))

vi.mock('../../onboarding/components/ModeSwitcher', () => ({
  ModeSwitcher: () => null,
}))

const availabilityMock = vi.mocked(professionalAvailabilityService)

describe('ProfessionalAvailabilityPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    availabilityMock.loadRoutine.mockResolvedValue(null)
    availabilityMock.saveRoutine.mockResolvedValue(undefined)
    availabilityMock.loadDay.mockResolvedValue({
      serviceDate: '2026-11-03',
      periods: [
        { period: 'MORNING', available: false, reserved: true, exception: true },
        { period: 'AFTERNOON', available: false, reserved: false },
        { period: 'EVENING', available: false, reserved: false },
      ],
    })
    availabilityMock.saveDay.mockResolvedValue({
      serviceDate: '2026-11-03',
      periods: [
        { period: 'MORNING', available: false, reserved: true, exception: true },
        { period: 'AFTERNOON', available: true, reserved: false },
        { period: 'EVENING', available: false, reserved: false },
      ],
    })
  })

  it('aplica o atalho só aos dias úteis e salva a seleção explicitamente', async () => {
    const user = userEvent.setup()
    render(<MemoryRouter><ProfessionalAvailabilityPage /></MemoryRouter>)
    await user.click(await screen.findByRole('button', { name: 'Manhã e tarde nos dias úteis' }))
    expect(availabilityMock.saveRoutine).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Salvar rotina' }))
    expect(availabilityMock.saveRoutine).toHaveBeenCalledWith({
      paused: false,
      days: [...Array.from({ length: 5 }, () => ['MORNING', 'AFTERNOON']), [], []],
    })
    expect(await screen.findByText('Rotina salva.')).toBeVisible()
  })

  it('preserva período reservado e salva a seleção editável da data', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/profissional/disponibilidade']}>
        <ProfessionalAvailabilityPage />
      </MemoryRouter>,
    )

    expect(
      await screen.findByText('Atendimento confirmado preservado'),
    ).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Manhã: exceção' })).toBeDisabled()

    await user.selectOptions(screen.getByRole('combobox', { name: 'Tarde: exceção' }), 'available')
    await user.click(
      screen.getByRole('button', { name: 'Salvar exceções' }),
    )

    await waitFor(() =>
      expect(availabilityMock.saveDay).toHaveBeenCalledWith(
        expect.any(String),
        { MORNING: true, AFTERNOON: true, EVENING: null },
      ),
    )
    expect(await screen.findByText('Disponibilidade salva')).toBeInTheDocument()
  })

  it('mantém a edição em caso de falha até o salvamento confirmado', async () => {
    const user = userEvent.setup()
    availabilityMock.saveDay.mockRejectedValueOnce(new Error('Conexão indisponível.'))
    render(<MemoryRouter><ProfessionalAvailabilityPage /></MemoryRouter>)
    const afternoon = await screen.findByRole('combobox', { name: 'Tarde: exceção' })
    await user.selectOptions(afternoon, 'available')
    await user.click(screen.getByRole('button', { name: 'Salvar exceções' }))
    expect(await screen.findByText('Conexão indisponível.')).toBeInTheDocument()
    expect(afternoon).toHaveValue('available')
    expect(screen.queryByText('Disponibilidade salva')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Salvar exceções' }))
    expect(await screen.findByText('Disponibilidade salva')).toBeInTheDocument()
  })
})
