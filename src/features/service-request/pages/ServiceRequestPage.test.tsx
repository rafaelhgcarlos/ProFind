import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Link, MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ServiceRequestPage } from './ServiceRequestPage'
import type { OwnRequestDetailsSubscriptionInput } from '../../../services/service-request.service'
import {
  ServiceRequestError,
  type OwnServiceRequestDetails,
} from '../../../types/service-request'
import { PostalCodeError } from '../../../services/postal-code.service'

const mocks = vi.hoisted(() => ({
  createRequest: vi.fn(),
  updateOwnRequest: vi.fn(),
  cancelOwnRequest: vi.fn(),
  getOwnRequest: vi.fn(),
  getOwnRequestDetails: vi.fn(),
  ownDetailsSubscriptions: [] as OwnRequestDetailsSubscriptionInput[],
  useAuth: vi.fn(),
  useProfile: vi.fn(),
  useCatalog: vi.fn(),
  lookupPostalCode: vi.fn(),
  listMunicipalitiesByState: vi.fn(),
}))

const DAY_IN_MS = 24 * 60 * 60 * 1_000
const futureServiceDate = new Date(Date.now() + 10 * DAY_IN_MS)
  .toISOString()
  .slice(0, 10)
const futurePeriodStartAt = new Date(Date.now() + 10 * DAY_IN_MS)
const futureAcceptUntil = new Date(Date.now() + 5 * DAY_IN_MS)
const expiredAcceptUntil = new Date(Date.now() - DAY_IN_MS)

vi.mock('../../../components/layout/ClientLayout', () => ({
  ClientLayout: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}))

vi.mock('../../service-reports/components/ClientServiceReports', () => ({
  ClientServiceReports: () => null,
}))
vi.mock('../../onboarding/components/ModeSwitcher', () => ({ ModeSwitcher: () => null }))
vi.mock('../../auth/use-auth', () => ({ useAuth: mocks.useAuth }))
vi.mock('../../onboarding/use-profile', () => ({ useProfile: mocks.useProfile }))
vi.mock('../../home/use-catalog', () => ({ useCatalog: mocks.useCatalog }))
vi.mock('../../../services/postal-code.service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../services/postal-code.service')>()),
  lookupPostalCode: mocks.lookupPostalCode,
}))
vi.mock('../../../services/ibge-localities.service', () => ({
  listMunicipalitiesByState: mocks.listMunicipalitiesByState,
}))
vi.mock('../../../services/service-request.service', () => ({
  serviceRequestService: {
    createRequest: mocks.createRequest,
    updateOwnRequest: mocks.updateOwnRequest,
    cancelOwnRequest: mocks.cancelOwnRequest,
    getOwnRequest: mocks.getOwnRequest,
    getOwnRequestDetails: mocks.getOwnRequestDetails,
    subscribeOwnRequestDetails: vi.fn((input) => {
      mocks.ownDetailsSubscriptions.push(input)
      let active = true
      void mocks.getOwnRequestDetails(input.requestId).then(
        (details: OwnServiceRequestDetails) => {
          if (active) input.onDetails({ details, fromCache: false })
        },
        (error: unknown) => {
          if (active) input.onError(error)
        },
      )
      return () => {
        active = false
      }
    }),
  },
}))
vi.mock('../../professional-profile/components/MunicipalityCombobox', () => ({
  MunicipalityCombobox: ({ onSelect }: { onSelect(value: { city: string; stateCode: string; ibgeCode: string }): void }) => (
    <button type="button" onClick={() => onSelect({ city: 'Campinas', stateCode: 'SP', ibgeCode: '3509502' })}>
      Escolher Campinas
    </button>
  ),
}))

const catalog = {
  categories: [{ id: 'maintenance', name: 'Manutenção', active: true, order: 1 }],
  specialties: [{ id: 'electrician', categoryId: 'maintenance', name: 'Eletricista', active: true, order: 1 }],
}

const profileState = {
  profile: {
    userId: 'client-owner',
    name: 'Cliente Exemplo',
    email: 'client@example.com',
    roles: ['client'],
    activeMode: 'client',
    professionalProfileStatus: 'not-started',
  },
  clientProfile: { userId: 'client-owner', phone: '', profileImage: null },
  clientProfileReadiness: { isComplete: true, missingFields: [] },
}

const recoveredDetails: OwnServiceRequestDetails = {
  request: {
    requestId: 'request-operation-key-000001',
    operationKey: 'request-operation-key-000001',
    clientId: 'client-owner',
    categoryId: 'maintenance',
    specialtyId: 'electrician',
    cityIbgeCode: '3509502',
    serviceDate: futureServiceDate,
    period: 'MORNING',
    periodStartAt: futurePeriodStartAt,
    acceptUntil: futureAcceptUntil,
    status: 'OPEN',
    round: 1,
    currentRoundId: 'round-1',
    assignedProfessionalId: null,
    currentAssignmentId: null,
    reopenReason: null,
    excludedProfessionalIds: [],
  },
  privateData: {
    requestId: 'request-operation-key-000001',
    operationKey: 'request-operation-key-000001',
    clientId: 'client-owner',
    contactName: 'Cliente Exemplo',
    contactPhone: '',
    notes: 'Duas tomadas pararam de funcionar.',
    address: {
      street: 'Rua das Flores',
      number: '100',
      complement: '',
      neighborhood: 'Centro',
      city: 'Campinas',
      stateCode: 'SP',
      postalCode: '13000000',
      ibgeCode: '3509502',
    },
  },
}

function renderPage(path = '/cliente/solicitar?specialty=electrician') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Link to="/cliente/solicitar">Abrir nova solicitação</Link>
      <ServiceRequestPage />
    </MemoryRouter>,
  )
}

async function advance(user: ReturnType<typeof userEvent.setup>, times = 1) {
  for (let index = 0; index < times; index++) {
    await user.click(screen.getByRole('button', { name: 'Continuar' }))
  }
}

async function reachAddress(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Descreva o que precisa *'), 'Duas tomadas pararam de funcionar.')
  await advance(user)
  expect(screen.getByRole('heading', { name: 'Onde será o atendimento?' })).toBeInTheDocument()
}

async function fillForm() {
  const user = userEvent.setup()
  await waitFor(() => expect(screen.getByLabelText('Especialidade *')).toHaveValue('electrician'))
  await reachAddress(user)
  await user.selectOptions(screen.getByLabelText('UF *'), 'SP')
  await user.click(screen.getByRole('button', { name: 'Escolher Campinas' }))
  await user.type(screen.getByLabelText('Logradouro *'), 'Rua das Flores')
  await user.type(screen.getByLabelText('Número *'), '100')
  await user.type(screen.getByLabelText('Bairro *'), 'Centro')
  await user.type(screen.getByLabelText('CEP *'), '13000000')
  await advance(user)
  await user.type(screen.getByLabelText('Data *'), futureServiceDate)
  await user.click(screen.getByLabelText(/Manhã/))
  await advance(user)
  return user
}

describe('ServiceRequestPage', { timeout: 10_000 }, () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.ownDetailsSubscriptions.length = 0
    localStorage.clear()
    mocks.useAuth.mockReturnValue({ status: 'authenticated', user: { uid: 'client-owner' } })
    mocks.useProfile.mockReturnValue(profileState)
    mocks.useCatalog.mockReturnValue({ status: 'ready', catalog, error: null, retry: vi.fn() })
    mocks.lookupPostalCode.mockResolvedValue({
      baseLocation: { city: 'Campinas', stateCode: 'SP', ibgeCode: '3509502' },
      privateLocation: {
        postalCode: '13083852',
        street: 'Rua Doutor Quirino',
        neighborhood: 'Centro',
      },
    })
    mocks.listMunicipalitiesByState.mockResolvedValue([
      { city: 'Campinas', stateCode: 'SP', ibgeCode: '3509502' },
    ])
    mocks.createRequest.mockResolvedValue({
      idempotent: false,
      request: {
        requestId: 'request-operation-key-000001',
        operationKey: 'request-operation-key-000001',
        clientId: 'client-owner',
        categoryId: 'maintenance',
        specialtyId: 'electrician',
        cityIbgeCode: '3509502',
        serviceDate: futureServiceDate,
        period: 'MORNING',
        periodStartAt: futurePeriodStartAt,
        acceptUntil: futureAcceptUntil,
        status: 'OPEN',
        round: 1,
        currentRoundId: 'round-1',
        assignedProfessionalId: null,
        currentAssignmentId: null,
        reopenReason: null,
        excludedProfessionalIds: [],
      },
    })
    mocks.getOwnRequestDetails.mockResolvedValue(recoveredDetails)
    mocks.updateOwnRequest.mockResolvedValue({
      idempotent: false,
      request: { ...recoveredDetails.request, round: 2, currentRoundId: 'round-2' },
    })
    mocks.cancelOwnRequest.mockResolvedValue({
      idempotent: false,
      request: {
        requestId: 'request-operation-key-000001',
        serviceDate: futureServiceDate,
        period: 'MORNING',
        status: 'CANCELLED',
      },
    })
  })

  it('valida a especialidade da query pelo catálogo e envia um período', async () => {
    renderPage()
    const user = await fillForm()
    await user.click(screen.getByRole('button', { name: 'Enviar solicitação' }))

    await waitFor(() => expect(mocks.createRequest).toHaveBeenCalledOnce())
    expect(mocks.createRequest).toHaveBeenCalledWith(expect.objectContaining({
      specialtyId: 'electrician',
      cityIbgeCode: '3509502',
      period: 'MORNING',
      contactPhone: '',
    }))
    expect(await screen.findByRole('heading', { name: 'Procurando profissional' })).toBeInTheDocument()
  })

  it('valida a etapa atual, foca o campo inválido e mantém os dados ao voltar', async () => {
    const user = userEvent.setup()
    renderPage()
    const description = screen.getByLabelText('Descreva o que precisa *')
    await advance(user)
    expect(description).toHaveAccessibleDescription(/10 a 1.000 caracteres/)
    await waitFor(() => expect(description).toHaveFocus())
    expect(screen.queryByLabelText('CEP *')).not.toBeInTheDocument()

    await reachAddress(user)
    expect(screen.getByRole('heading', { name: 'Onde será o atendimento?' })).toBeVisible()
    await advance(user)
    expect(screen.getByLabelText('CEP *')).toHaveAccessibleDescription(/oito dígitos/)
    await user.type(screen.getByLabelText('Número *'), '45')
    await user.click(screen.getByRole('button', { name: 'Voltar' }))
    expect(screen.getByLabelText('Descreva o que precisa *')).toHaveValue('Duas tomadas pararam de funcionar.')
    await advance(user)
    expect(screen.getByLabelText('Número *')).toHaveValue('45')
    expect(mocks.createRequest).not.toHaveBeenCalled()
  })

  it('permite editar o serviço na revisão com os demais dados preservados', async () => {
    renderPage()
    const user = await fillForm()
    await user.click(screen.getByRole('button', { name: 'Editar serviço' }))
    expect(screen.getByLabelText('Descreva o que precisa *')).toHaveValue('Duas tomadas pararam de funcionar.')
    await user.click(screen.getByRole('button', { name: 'Atualizar revisão' }))
    expect(screen.getByRole('heading', { name: 'Revise sua solicitação' })).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Editar data e período' }))
    expect(screen.getByLabelText('Data *')).toHaveValue(futureServiceDate)
    expect(screen.getByLabelText(/Manhã/)).toBeChecked()
  })

  it('preserva os campos em falha e permite nova tentativa com a mesma chave', async () => {
    const successfulResult = {
      idempotent: true,
      request: {
        requestId: 'request-operation-key-000001', operationKey: 'request-operation-key-000001',
        clientId: 'client-owner', categoryId: 'maintenance', specialtyId: 'electrician', cityIbgeCode: '3509502',
        serviceDate: futureServiceDate, period: 'MORNING', periodStartAt: futurePeriodStartAt, acceptUntil: futureAcceptUntil, status: 'OPEN',
        round: 1, currentRoundId: 'round-1', assignedProfessionalId: null, currentAssignmentId: null,
        reopenReason: null, excludedProfessionalIds: [],
      },
    }
    mocks.createRequest.mockRejectedValueOnce(new Error('Conexão interrompida.')).mockResolvedValueOnce(successfulResult)
    renderPage()
    const user = await fillForm()

    await user.click(screen.getByRole('button', { name: 'Enviar solicitação' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Conexão interrompida.')
    expect(screen.getByText('Duas tomadas pararam de funcionar.')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Enviar solicitação' }))

    await screen.findByRole('heading', { name: 'Procurando profissional' })
    const firstKey = mocks.createRequest.mock.calls[0][0].operationKey
    expect(mocks.createRequest.mock.calls[1][0].operationKey).toBe(firstKey)
    expect(localStorage.getItem('profind:service-request-draft:client-owner')).toBeNull()

    await user.click(screen.getByRole('link', { name: 'Abrir nova solicitação' }))
    expect(screen.getByRole('heading', { name: 'Qual serviço você precisa?' })).toBeVisible()
    expect(screen.getByLabelText('Descreva o que precisa *')).toHaveValue('')
    expect(screen.getByLabelText('Categoria *')).toHaveValue('')
  })

  it('recupera uma solicitação confirmada pela URL após recarga', async () => {
    renderPage('/cliente/solicitar?pedido=request-operation-key-000001')

    expect(await screen.findByRole('heading', { name: 'Procurando profissional' })).toBeInTheDocument()
    expect(mocks.getOwnRequestDetails).toHaveBeenCalledWith('request-operation-key-000001')
  })

  it('permite repetir a consulta quando um pedido direto falha ao carregar', async () => {
    mocks.getOwnRequestDetails.mockRejectedValueOnce(new Error('A conexão caiu.'))
    const user = userEvent.setup()
    renderPage('/cliente/solicitar?pedido=request-operation-key-000001')
    expect(await screen.findByRole('alert')).toHaveTextContent('A conexão caiu.')
    expect(screen.queryByRole('button', { name: 'Continuar' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    expect(await screen.findByRole('heading', { name: 'Procurando profissional' })).toBeVisible()
  })

  it('reflete o início do atendimento recebido pelo listener em tempo real', async () => {
    renderPage('/cliente/solicitar?pedido=request-operation-key-000001')
    await screen.findByRole('heading', { name: 'Procurando profissional' })

    act(() => {
      mocks.ownDetailsSubscriptions[0].onDetails({
        details: {
          ...recoveredDetails,
          request: { ...recoveredDetails.request, status: 'IN_PROGRESS' },
        },
        fromCache: false,
      })
    })

    expect(
      screen.getByRole('heading', { name: 'Atendimento iniciado' }),
    ).toBeVisible()
  })

  it('exibe a conclusão persistida sem tratá-la como confirmação do cliente', async () => {
    renderPage('/cliente/solicitar?pedido=request-operation-key-000001')
    await screen.findByRole('heading', { name: 'Procurando profissional' })

    act(() => {
      mocks.ownDetailsSubscriptions[0].onDetails({
        details: {
          ...recoveredDetails,
          request: { ...recoveredDetails.request, status: 'COMPLETED' },
        },
        fromCache: false,
      })
    })

    expect(screen.getByRole('heading', {
      name: 'Conclusão informada pelo profissional',
    })).toBeVisible()
    expect(screen.getByText(/não representa confirmação do cliente/i)).toBeVisible()
  })

  it('cancela somente após confirmação explícita e mostra o estado persistido', async () => {
    const user = userEvent.setup()
    renderPage('/cliente/solicitar?pedido=request-operation-key-000001')

    const trigger = await screen.findByRole('button', { name: 'Cancelar solicitação' })
    await user.click(trigger)
    expect(screen.getByRole('dialog', { name: 'Cancelar esta solicitação?' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Manter solicitação' })).toHaveFocus()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(trigger).toHaveFocus())
    await user.click(trigger)
    expect(mocks.cancelOwnRequest).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Cancelar pedido' }))

    expect(await screen.findByRole('heading', { name: 'Solicitação cancelada' })).toBeInTheDocument()
    expect(mocks.cancelOwnRequest).toHaveBeenCalledWith(expect.objectContaining({
      requestId: 'request-operation-key-000001',
      expectedRound: 1,
      expectedAssignmentId: null,
    }))
  })

  it('reutiliza o formulário para editar e inicia a nova rodada somente após o commit', async () => {
    const user = userEvent.setup()
    renderPage('/cliente/solicitar?pedido=request-operation-key-000001')

    await user.click(await screen.findByRole('button', { name: 'Editar solicitação' }))
    expect(screen.getByLabelText('Descreva o que precisa *')).toHaveValue(
      'Duas tomadas pararam de funcionar.',
    )
    await user.clear(screen.getByLabelText('Descreva o que precisa *'))
    await user.type(
      screen.getByLabelText('Descreva o que precisa *'),
      'Agora são três tomadas sem energia.',
    )
    await advance(user, 3)
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }))

    await waitFor(() => expect(mocks.updateOwnRequest).toHaveBeenCalledOnce())
    expect(mocks.updateOwnRequest).toHaveBeenCalledWith(expect.objectContaining({
      requestId: 'request-operation-key-000001',
      expectedRound: 1,
      description: 'Agora são três tomadas sem energia.',
    }))
    expect(await screen.findByRole('heading', { name: 'Procurando profissional' })).toBeInTheDocument()
  })

  it('preserva o rascunho e relê o pedido quando um aceite vence a edição', async () => {
    mocks.updateOwnRequest.mockRejectedValueOnce(
      new ServiceRequestError('round-changed', 'A solicitação mudou.'),
    )
    mocks.getOwnRequestDetails
      .mockResolvedValueOnce(recoveredDetails)
      .mockResolvedValueOnce({
        ...recoveredDetails,
        request: {
          ...recoveredDetails.request,
          status: 'ASSIGNED',
          assignedProfessionalId: 'professional-a',
          currentAssignmentId: 'round-1',
        },
      })
    const user = userEvent.setup()
    renderPage('/cliente/solicitar?pedido=request-operation-key-000001')
    await user.click(await screen.findByRole('button', { name: 'Editar solicitação' }))
    await user.clear(screen.getByLabelText('Descreva o que precisa *'))
    await user.type(
      screen.getByLabelText('Descreva o que precisa *'),
      'Alteração que não pode ser perdida no conflito.',
    )
    await advance(user, 3)
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }))

    expect(await screen.findByText('O pedido mudou enquanto você editava')).toBeInTheDocument()
    expect(screen.getByText('Alteração que não pode ser perdida no conflito.')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Salvar alterações' })).toBeDisabled()
  })

  it('permite confirmar o cancelamento de um pedido atribuído sem oferecer edição', async () => {
    mocks.getOwnRequestDetails.mockResolvedValueOnce({
      ...recoveredDetails,
      request: {
        ...recoveredDetails.request,
        status: 'ASSIGNED',
        assignedProfessionalId: 'professional-a',
        currentAssignmentId: 'round-1',
      },
    })
    const user = userEvent.setup()
    renderPage('/cliente/solicitar?pedido=request-operation-key-000001')

    expect(await screen.findByRole('heading', { name: 'Profissional confirmado' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Editar solicitação' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancelar solicitação' }))
    await user.click(screen.getByRole('button', { name: 'Cancelar atendimento' }))

    expect(mocks.cancelOwnRequest).toHaveBeenCalledWith(expect.objectContaining({
      expectedRound: 1,
      expectedAssignmentId: 'round-1',
    }))
  })

  it('mantém pedido vencido visível como pendência sem criar estado EXPIRED', async () => {
    mocks.getOwnRequestDetails.mockResolvedValueOnce({
      ...recoveredDetails,
      request: {
        ...recoveredDetails.request,
        acceptUntil: expiredAcceptUntil,
      },
    })
    renderPage('/cliente/solicitar?pedido=request-operation-key-000001')

    expect(await screen.findByRole('heading', { name: 'Pedido pendente' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Editar solicitação' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancelar solicitação' })).toBeInTheDocument()
  })

  it('mostra procura de substituto somente enquanto novos aceites são permitidos', async () => {
    mocks.getOwnRequestDetails.mockResolvedValueOnce({
      ...recoveredDetails,
      request: {
        ...recoveredDetails.request,
        reopenReason: 'PROFESSIONAL_CANCELLATION',
        round: 2,
        currentRoundId: 'round-2',
      },
    })
    renderPage('/cliente/solicitar?pedido=request-operation-key-000001')

    expect(await screen.findByRole('heading', { name: 'Procurando substituto' })).toBeInTheDocument()
    expect(screen.getByText(/depende de um novo aceite válido/i)).toBeInTheDocument()
  })

  it('sinaliza intervenção quando o cancelamento profissional ocorre após o corte de aceite', async () => {
    mocks.getOwnRequestDetails.mockResolvedValueOnce({
      ...recoveredDetails,
      request: {
        ...recoveredDetails.request,
        reopenReason: 'PROFESSIONAL_CANCELLATION',
        round: 2,
        currentRoundId: 'round-2',
        acceptUntil: expiredAcceptUntil,
      },
    })
    renderPage('/cliente/solicitar?pedido=request-operation-key-000001')

    expect(await screen.findByRole('heading', { name: 'Substituição pendente' })).toBeInTheDocument()
    expect(screen.getByText(/intervenção ou reagendamento/i)).toBeInTheDocument()
  })

  it('recusa uma especialidade inexistente sem perder o formulário', async () => {
    renderPage('/cliente/solicitar?specialty=removed')
    expect(await screen.findByText(/não está mais disponível/i)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Qual serviço você precisa?' })).toBeInTheDocument()
  })

  it('preenche endereço e município pelo CEP validado no IBGE', async () => {
    const user = userEvent.setup()
    renderPage()
    await reachAddress(user)
    await user.type(screen.getByLabelText('CEP *'), '13083852')

    expect(await screen.findByText(/endereço preenchido pelo CEP/i)).toBeInTheDocument()
    expect(screen.getByLabelText('Logradouro *')).toHaveValue('Rua Doutor Quirino')
    expect(screen.getByLabelText('Bairro *')).toHaveValue('Centro')
    expect(screen.getByLabelText('UF *')).toHaveValue('SP')
    expect(mocks.listMunicipalitiesByState).toHaveBeenCalledWith('SP')
  })

  it('mantém correções manuais e permite preencher CEP genérico', async () => {
    mocks.lookupPostalCode.mockResolvedValueOnce({
      baseLocation: { city: 'Campinas', stateCode: 'SP', ibgeCode: '3509502' },
      privateLocation: { postalCode: '13000000' },
    })
    const user = userEvent.setup()
    renderPage()
    await reachAddress(user)
    await user.type(screen.getByLabelText('Logradouro *'), 'Estrada informada pelo cliente')
    await user.type(screen.getByLabelText('Bairro *'), 'Bairro corrigido')
    await user.type(screen.getByLabelText('CEP *'), '13000000')

    expect(await screen.findByText(/complete os campos que não vieram/i)).toBeInTheDocument()
    expect(screen.getByLabelText('Logradouro *')).toHaveValue('Estrada informada pelo cliente')
    expect(screen.getByLabelText('Bairro *')).toHaveValue('Bairro corrigido')
    expect(screen.getByLabelText('UF *')).toHaveValue('SP')
  })

  it('ignora resposta atrasada de um CEP anterior', async () => {
    let resolveFirst: ((value: unknown) => void) | undefined
    const first = new Promise((resolve) => {
      resolveFirst = resolve
    })
    mocks.lookupPostalCode
      .mockReturnValueOnce(first)
      .mockResolvedValueOnce({
        baseLocation: { city: 'Campinas', stateCode: 'SP', ibgeCode: '3509502' },
        privateLocation: { postalCode: '13083852', street: 'Rua Nova', neighborhood: 'Centro' },
      })
    mocks.listMunicipalitiesByState.mockResolvedValue([
      { city: 'São Paulo', stateCode: 'SP', ibgeCode: '3550308' },
      { city: 'Campinas', stateCode: 'SP', ibgeCode: '3509502' },
    ])
    const user = userEvent.setup()
    renderPage()
    await reachAddress(user)
    const postalCode = screen.getByLabelText('CEP *')
    await user.type(postalCode, '01001000')
    await user.clear(postalCode)
    await user.type(postalCode, '13083852')
    expect(await screen.findByText(/endereço preenchido pelo CEP/i)).toBeInTheDocument()

    resolveFirst?.({
      baseLocation: { city: 'São Paulo', stateCode: 'SP', ibgeCode: '3550308' },
      privateLocation: { postalCode: '01001000', street: 'Praça da Sé', neighborhood: 'Sé' },
    })
    await act(async () => undefined)
    expect(screen.getByLabelText('CEP *')).toHaveValue('13083-852')
    expect(screen.getByLabelText('Logradouro *')).toHaveValue('Rua Nova')
  })

  it('mostra CEP inexistente e preserva o preenchimento manual', async () => {
    mocks.lookupPostalCode.mockRejectedValueOnce(
      new PostalCodeError('not-found', 'CEP não encontrado. Preencha manualmente.'),
    )
    const user = userEvent.setup()
    renderPage()
    await reachAddress(user)
    await user.type(screen.getByLabelText('Logradouro *'), 'Rua Manual')
    await user.type(screen.getByLabelText('CEP *'), '99999999')

    expect(await screen.findByText(/CEP não encontrado/i)).toBeInTheDocument()
    expect(screen.getByLabelText('Logradouro *')).toHaveValue('Rua Manual')
    expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeEnabled()
  })

  it('mantém o endereço editável quando o provedor de CEP está indisponível', async () => {
    mocks.lookupPostalCode.mockRejectedValueOnce(
      new PostalCodeError(
        'provider-unavailable',
        'O serviço de CEP está indisponível. Preencha manualmente.',
      ),
    )
    const user = userEvent.setup()
    renderPage()
    await reachAddress(user)
    await user.type(screen.getByLabelText('CEP *'), '13083852')

    expect(await screen.findByText(/serviço de CEP está indisponível/i)).toBeInTheDocument()
    await user.type(screen.getByLabelText('Logradouro *'), 'Rua informada manualmente')
    expect(screen.getByLabelText('Logradouro *')).toHaveValue('Rua informada manualmente')
  })

  it('recupera rascunho com endereço sem disparar nova consulta de CEP', async () => {
    const user = userEvent.setup()
    localStorage.setItem('profind:service-request-draft:client-owner', JSON.stringify({
      operationKey: 'draft-operation-key-000001',
      categoryId: 'maintenance',
      specialtyId: 'electrician',
      description: 'Descrição preservada no rascunho.',
      street: 'Rua corrigida no rascunho',
      number: '45',
      complement: 'Fundos',
      neighborhood: 'Centro',
      postalCode: '13083-852',
      stateCode: 'SP',
      municipality: { city: 'Campinas', stateCode: 'SP', ibgeCode: '3509502' },
    }))
    renderPage('/cliente/solicitar')
    expect(screen.getByLabelText('Descreva o que precisa *')).toHaveValue('Descrição preservada no rascunho.')
    await advance(user)

    expect(screen.getByLabelText('Logradouro *')).toHaveValue('Rua corrigida no rascunho')
    expect(screen.getByLabelText('Número *')).toHaveValue('45')
    expect(screen.getByLabelText('Complemento (opcional)')).toHaveValue('Fundos')
    expect(mocks.lookupPostalCode).not.toHaveBeenCalled()
  })
})
