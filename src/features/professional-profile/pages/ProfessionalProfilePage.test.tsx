import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { ProfessionalProfile } from '../../../types/professional-profile'
import { ProfessionalProfileError } from '../../../services/professional-profile.service'
import { PostalCodeError } from '../../../services/postal-code.service'
import { ProfessionalProfilePage } from './ProfessionalProfilePage'

const mocks = vi.hoisted(() => ({
  loadProfessionalProfile: vi.fn(),
  saveProfessionalProfile: vi.fn(),
  updateProfessionalAvailability: vi.fn(),
  lookupPostalCode: vi.fn(),
  listAvailableCatalog: vi.fn(),
  listMunicipalitiesByState: vi.fn(),
  syncProfessionalProfileStatus: vi.fn(),
  syncProfessionalProfile: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  imageUpload: vi.fn(),
  imageRetry: vi.fn(),
  imagePrepareRemoval: vi.fn(),
  imageRemove: vi.fn(),
  findProfessionalReview: vi.fn(),
}))

vi.mock('../../../components/layout/ProfessionalLayout', () => ({
  ProfessionalLayout: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}))

vi.mock('../../onboarding/components/ModeSwitcher', () => ({
  ModeSwitcher: () => null,
}))

vi.mock('../../auth/use-auth', () => ({
  useAuth: () => ({ user: { uid: 'user-123' } }),
}))

vi.mock('../../onboarding/use-profile', () => ({
  useProfile: () => ({
    profile: { name: 'Marina Souza' },
    syncProfessionalProfile: mocks.syncProfessionalProfile,
    syncProfessionalProfileStatus: mocks.syncProfessionalProfileStatus,
  }),
}))

vi.mock('../../../services/catalog.service', () => ({
  listAvailableCatalog: mocks.listAvailableCatalog,
}))

vi.mock('../../../services/ibge-localities.service', () => ({
  listMunicipalitiesByState: mocks.listMunicipalitiesByState,
  toProfessionalBaseLocation: (municipality: unknown) => municipality,
}))

vi.mock('../../../services/postal-code.service', async (importOriginal) => {
  const original = await importOriginal<
    typeof import('../../../services/postal-code.service')
  >()
  return {
    ...original,
    lookupPostalCode: mocks.lookupPostalCode,
  }
})

vi.mock('../../../services/professional-profile.service', async (importOriginal) => {
  const original = await importOriginal<
    typeof import('../../../services/professional-profile.service')
  >()
  return {
    ...original,
    loadProfessionalProfile: mocks.loadProfessionalProfile,
    saveProfessionalProfile: mocks.saveProfessionalProfile,
    updateProfessionalAvailability: mocks.updateProfessionalAvailability,
  }
})

vi.mock('sonner', () => ({
  toast: { success: mocks.toastSuccess, error: mocks.toastError },
}))

vi.mock('../../../services/professional-review.service', () => ({
  professionalReviewService: {
    findByProfessionalId: mocks.findProfessionalReview,
  },
}))

vi.mock('../../../providers/image-provider.factory', () => ({
  getImageProvider: () => ({
    name: 'test',
    configured: true,
    upload: mocks.imageUpload,
    retry: mocks.imageRetry,
    prepareRemoval: mocks.imagePrepareRemoval,
    remove: mocks.imageRemove,
  }),
}))

const catalog = {
  categories: [
    { id: 'construction', name: 'Construção Civil', active: true, order: 10 },
  ],
  specialties: [
    { id: 'electrician', categoryId: 'construction', name: 'Eletricista', active: true, order: 10 },
  ],
}

const publishedProfile: ProfessionalProfile = {
  userId: 'user-123',
  publicName: 'Marina Souza',
  headline: 'Eletricista residencial',
  bio: 'Instalações e reparos residenciais.',
  categoryIds: ['construction'],
  specialtyIds: ['electrician'],
  experienceYears: 8,
  baseLocation: {
    city: 'Campinas',
    stateCode: 'SP',
    ibgeCode: '3509502',
  },
  serviceMode: 'RADIUS',
  serviceRadiusKm: 30,
  selectedCities: [],
  availability: 'AVAILABLE',
  phone: '11999998888',
  contactVisibility: 'PRIVATE',
  privateLocation: {
    postalCode: '13083852',
    neighborhood: 'Cidade Universitária',
  },
  profileImage: null,
  portfolioImages: [],
  status: 'PUBLISHED',
}

const persistedProfessionalAvatar = {
  provider: 'IMAGEKIT' as const,
  ownerId: 'user-123',
  purpose: 'PROFESSIONAL_AVATAR' as const,
  url: 'https://images.example/professional-previous.webp',
  providerId: 'professional-avatar-previous',
  createdAt: 100,
  updatedAt: 100,
  order: 0,
  altText: 'Profissional em atendimento',
}

const longAlternativeText =
  'Instalação elétrica residencial completa com revisão do quadro, identificação dos circuitos e acabamento cuidadoso em todos os ambientes'

const persistedPortfolioImages = Array.from({ length: 3 }, (_, index) => ({
  provider: 'IMAGEKIT' as const,
  ownerId: 'user-123',
  purpose: 'PROFESSIONAL_PORTFOLIO' as const,
  url: `https://images.example/portfolio-${index + 1}.webp`,
  providerId: `portfolio-${index + 1}`,
  createdAt: 200 + index,
  updatedAt: 200 + index,
  order: index,
  altText: `${longAlternativeText} ${index + 1}`,
}))

async function renderProfile(openSections = true) {
  const view = render(
    <MemoryRouter>
      <ProfessionalProfilePage />
    </MemoryRouter>,
  )
  await screen.findByRole('button', { name: /Apresentação/ })
  if (openSections) {
    for (const name of [
      /Apresentação/,
      /Foto de perfil/,
      /Serviços/,
      /Contato e privacidade/,
      /Atendimento/,
    ]) {
      const trigger = screen.getByRole('button', { name })
      if (trigger.getAttribute('aria-expanded') === 'false') fireEvent.click(trigger)
    }
  }
  return view
}

describe('ProfessionalProfilePage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.listAvailableCatalog.mockResolvedValue(catalog)
    mocks.loadProfessionalProfile.mockResolvedValue(null)
    mocks.listMunicipalitiesByState.mockResolvedValue([
      { city: 'Campinas', stateCode: 'SP', ibgeCode: '3509502' },
    ])
    mocks.lookupPostalCode.mockResolvedValue({
      baseLocation: {
        city: 'Campinas',
        stateCode: 'SP',
        ibgeCode: '3509502',
      },
      privateLocation: {
        postalCode: '13083852',
        neighborhood: 'Cidade Universitária',
      },
    })
    mocks.imageUpload.mockResolvedValue({
      provider: 'IMAGEKIT',
      url: 'https://images.example/profile.webp',
      providerId: 'profile-123',
    })
    mocks.imageRetry.mockResolvedValue({
      provider: 'IMAGEKIT',
      url: 'https://images.example/profile.webp',
      providerId: 'profile-123',
    })
    mocks.imagePrepareRemoval.mockResolvedValue(undefined)
    mocks.imageRemove.mockResolvedValue(undefined)
    mocks.findProfessionalReview.mockResolvedValue(null)
  })

  it('carrega o catálogo real e permite salvar um perfil incompleto como rascunho', async () => {
    mocks.saveProfessionalProfile.mockResolvedValue({
      ...publishedProfile,
      headline: '',
      bio: '',
      categoryIds: [],
      specialtyIds: [],
      experienceYears: null,
      baseLocation: { city: '', stateCode: '', ibgeCode: '' },
      serviceMode: 'CITY_ONLY',
      serviceRadiusKm: null,
      selectedCities: [],
      status: 'DRAFT',
    })
    const user = userEvent.setup()

    await renderProfile()

    expect(await screen.findByLabelText('Nome público *')).toHaveValue('Marina Souza')
    expect(screen.getByRole('checkbox', { name: 'Construção Civil' })).toBeInTheDocument()
    expect(screen.queryByRole('checkbox', { name: 'Eletricista' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Salvar rascunho' }))

    expect(mocks.saveProfessionalProfile).toHaveBeenCalledWith(
      'user-123',
      expect.objectContaining({ publicName: 'Marina Souza', categoryIds: [] }),
      'DRAFT',
      catalog,
      null,
    )
    expect(await screen.findByText(/rascunho salvo/i)).toBeInTheDocument()
    expect(mocks.syncProfessionalProfileStatus).toHaveBeenCalledWith('incomplete')
  })

  it('exibe o feedback permitido e reenvia correções sem remover estados administrativos no cliente', async () => {
    mocks.loadProfessionalProfile.mockResolvedValue(publishedProfile)
    mocks.findProfessionalReview.mockResolvedValue({
      schemaVersion: 1,
      professionalId: 'user-123',
      reviewStatus: 'CHANGES_REQUESTED',
      active: false,
      profileVersion: 1,
      submittedVersion: null,
      approvedVersion: null,
      revision: 2,
      lastEventId: 'review-2',
      professionalFeedback: 'Detalhe melhor sua região de atendimento.',
      approvedCategoryIds: [],
      approvedSpecialtyIds: [],
      approvedBaseCityIbgeCode: '',
      approvedSelectedCityIbgeCodes: [],
      eligibleCityIbgeCodes: [],
    })
    mocks.saveProfessionalProfile.mockImplementation(
      async (_userId, input, status) => ({
        ...publishedProfile,
        ...input,
        status,
      }),
    )
    const user = userEvent.setup()

    await renderProfile(false)

    expect(
      screen.getByText('Detalhe melhor sua região de atendimento.'),
    ).toBeInTheDocument()
    await user.click(
      screen.getByRole('button', { name: 'Corrigir e reenviar' }),
    )

    expect(mocks.saveProfessionalProfile).toHaveBeenCalledWith(
      'user-123',
      expect.any(Object),
      'PUBLISHED',
      catalog,
      publishedProfile,
    )
    expect(
      await screen.findByText(/correções enviadas para uma nova análise/i),
    ).toBeInTheDocument()
  })

  it('recolhe seções, exibe o resumo e preserva os valores ao reabrir', async () => {
    const user = userEvent.setup()
    await renderProfile(false)

    for (const section of [
      /Apresentação/,
      /Foto de perfil/,
      /Serviços/,
      /Contato e privacidade/,
      /Atendimento/,
    ]) {
      expect(screen.getByRole('button', { name: section })).toHaveAttribute(
        'aria-expanded',
        'false',
      )
    }
    const presentation = screen.getByRole('button', { name: /Apresentação/ })
    await user.click(presentation)
    const publicName = screen.getByLabelText('Nome público *')
    await user.clear(publicName)
    await user.type(publicName, 'Marina Eletricista')

    await user.click(presentation)

    expect(presentation).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByText(/Marina Eletricista · Título pendente/)).toBeInTheDocument()
    expect(publicName).not.toBeVisible()

    await user.click(presentation)

    expect(presentation).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByLabelText('Nome público *')).toHaveValue('Marina Eletricista')
  })

  it('exibe o card compacto do portfólio com a contagem real e navegação', async () => {
    mocks.loadProfessionalProfile.mockResolvedValue({
      ...publishedProfile,
      profileImage: persistedProfessionalAvatar,
      portfolioImages: persistedPortfolioImages,
    })
    await renderProfile(false)

    expect(screen.getByText('3 de 3 imagens')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Portfólio/ })).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/Texto alternativo da imagem/)).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Gerenciar portfólio' })).toHaveAttribute(
      'href',
      '/profissional/portfolio',
    )
  })

  it('preserva o portfólio sem renderizar imagens ou controles de portfólio no perfil', async () => {
    const currentProfile = {
      ...publishedProfile,
      portfolioImages: persistedPortfolioImages,
    }
    mocks.loadProfessionalProfile.mockResolvedValue(currentProfile)
    mocks.saveProfessionalProfile.mockImplementation(
      async (_userId, input, status) => ({
        ...currentProfile,
        ...input,
        status,
      }),
    )
    const user = userEvent.setup()

    await renderProfile(false)

    for (const image of persistedPortfolioImages) {
      expect(screen.queryByRole('img', { name: image.altText })).not.toBeInTheDocument()
    }
    expect(document.querySelectorAll('input[type="file"]')).toHaveLength(1)
    const avatarInput = document.querySelector<HTMLInputElement>(
      '#professional-profile-image-file',
    )
    expect(avatarInput).toHaveClass('sr-only')
    expect(avatarInput).not.toHaveClass('w-full', 'min-h-11', 'max-w-full')

    await user.click(screen.getByRole('button', { name: 'Enviar para análise' }))

    expect(mocks.saveProfessionalProfile).toHaveBeenCalledWith(
      'user-123',
      expect.objectContaining({ portfolioImages: persistedPortfolioImages }),
      'PUBLISHED',
      catalog,
      currentProfile,
    )
    expect(mocks.imageUpload).not.toHaveBeenCalledWith(
      expect.objectContaining({ purpose: 'PROFESSIONAL_PORTFOLIO' }),
    )
  })

  it('abre a primeira seção inválida e move o foco para o campo correspondente', async () => {
    mocks.saveProfessionalProfile.mockRejectedValue(
      new ProfessionalProfileError(
        'invalid-profile',
        'Complete os campos obrigatórios antes de publicar o perfil.',
        {
          categoryIds: 'Selecione ao menos uma categoria para publicar.',
          phone: 'Informe um telefone com DDD para publicar.',
        },
      ),
    )
    const user = userEvent.setup()
    await renderProfile(false)

    const services = screen.getByRole('button', { name: /Serviços/ })
    const contact = screen.getByRole('button', { name: /Contato e privacidade/ })
    expect(services).toHaveAttribute('aria-expanded', 'false')
    expect(contact).toHaveAttribute('aria-expanded', 'false')

    await user.click(screen.getByRole('button', { name: 'Enviar para análise' }))

    await screen.findByText('Selecione ao menos uma categoria para publicar.')
    expect(services).toHaveAttribute('aria-expanded', 'true')
    expect(contact).toHaveAttribute('aria-expanded', 'false')
    await waitFor(() => expect(document.getElementById('professional-categoryIds')).toHaveFocus())
  })

  it('mantém dados privados fora da prévia pública', async () => {
    mocks.loadProfessionalProfile.mockResolvedValue(publishedProfile)
    const user = userEvent.setup()
    await renderProfile()

    await screen.findByLabelText('Nome público *')
    await user.click(screen.getByRole('button', { name: 'Ver prévia' }))

    const previewDialog = await screen.findByRole('dialog', { name: 'Prévia do perfil' })
    expect(within(previewDialog).getByText('Marina Souza')).toBeInTheDocument()
    expect(within(previewDialog).queryByText('(11) 99999-8888')).not.toBeInTheDocument()
    expect(within(previewDialog).queryByText('13083-852')).not.toBeInTheDocument()
    expect(within(previewDialog).queryByText('Cidade Universitária')).not.toBeInTheDocument()
  })

  it('apresenta erros por campo quando a publicação é inválida', async () => {
    mocks.saveProfessionalProfile.mockRejectedValue(
      new ProfessionalProfileError(
        'invalid-profile',
        'Complete os campos obrigatórios antes de publicar o perfil.',
        {
          categoryIds: 'Selecione ao menos uma categoria para publicar.',
        },
      ),
    )
    const user = userEvent.setup()

    await renderProfile()
    await screen.findByLabelText('Nome público *')
    await user.click(screen.getByRole('button', { name: 'Enviar para análise' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /complete os campos obrigatórios/i,
    )
    expect(screen.getByText(/selecione ao menos uma categoria/i)).toBeInTheDocument()
    expect(mocks.toastError).toHaveBeenCalledWith(
      'Complete os campos obrigatórios antes de publicar o perfil.',
    )
  })

  it('mostra falhas de permissão junto aos botões de salvamento', async () => {
    mocks.saveProfessionalProfile.mockRejectedValue(
      new ProfessionalProfileError(
        'permission-denied',
        'Sua sessão não tem permissão para alterar este perfil.',
      ),
    )
    const user = userEvent.setup()

    await renderProfile()
    await screen.findByLabelText('Nome público *')
    await user.click(screen.getByRole('button', { name: 'Salvar rascunho' }))

    const feedback = await screen.findByText(
      'Sua sessão não tem permissão para alterar este perfil.',
      { selector: '#professional-save-feedback' },
    )
    await waitFor(() => expect(feedback).toHaveFocus())
    expect(mocks.toastError).toHaveBeenCalledWith(
      'Sua sessão não tem permissão para alterar este perfil.',
    )
    expect(screen.getByRole('button', { name: 'Salvar rascunho' })).toBeEnabled()
  })

  it('apresenta a descrição como opcional e fora do checklist de publicação', async () => {
    await renderProfile()

    const description = await screen.findByLabelText('Descrição')

    expect(description).not.toBeRequired()
    expect(description).toHaveAttribute('maxlength', '1200')
    expect(screen.getAllByText('Descrição')).toHaveLength(1)
  })

  it('valida a imagem antes do envio sem apagar os outros campos', async () => {
    const user = userEvent.setup()
    await renderProfile()

    const publicName = await screen.findByLabelText('Nome público *')
    fireEvent.change(publicName, { target: { value: 'Nome preservado' } })
    await user.upload(
      screen.getByLabelText(/selecionar foto de perfil/i),
      new File([], 'foto-vazia.png', { type: 'image/png' }),
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(/5 mb/i)
    expect(mocks.imageUpload).not.toHaveBeenCalled()
    expect(publicName).toHaveValue('Nome preservado')
  })

  it('mostra erro por imagem, permite retry e salva somente os metadados', async () => {
    mocks.imageUpload.mockRejectedValueOnce(new Error('offline'))
    mocks.saveProfessionalProfile.mockImplementation(
      async (_userId, input, status) => ({
        ...publishedProfile,
        ...input,
        status,
      }),
    )
    const user = userEvent.setup()
    await renderProfile()

    const publicName = await screen.findByLabelText('Nome público *')
    fireEvent.change(publicName, { target: { value: 'Nome preservado' } })
    await user.upload(
      screen.getByLabelText(/selecionar foto de perfil/i),
      new File(['image'], 'foto.png', { type: 'image/png' }),
    )

    expect(await screen.findByText(/não foi possível enviar a imagem/i)).toBeInTheDocument()
    expect(publicName).toHaveValue('Nome preservado')
    await user.click(screen.getByRole('button', { name: /tentar novamente/i }))

    const altText = await screen.findByLabelText('Texto alternativo')
    fireEvent.change(altText, {
      target: { value: 'Profissional em atendimento' },
    })
    await user.click(screen.getByRole('button', { name: 'Salvar rascunho' }))

    expect(mocks.imageRetry).toHaveBeenCalledOnce()
    expect(mocks.saveProfessionalProfile).toHaveBeenCalledWith(
      'user-123',
      expect.objectContaining({
        publicName: 'Nome preservado',
        profileImage: expect.objectContaining({
          provider: 'IMAGEKIT',
          ownerId: 'user-123',
          purpose: 'PROFESSIONAL_AVATAR',
          url: 'https://images.example/profile.webp',
          providerId: 'profile-123',
          createdAt: expect.any(Number),
          updatedAt: expect.any(Number),
          order: 0,
          altText: 'Profissional em atendimento',
        }),
      }),
      'DRAFT',
      catalog,
      null,
    )
    const savedInput = mocks.saveProfessionalProfile.mock.calls.at(-1)?.[1]
    expect(savedInput).not.toHaveProperty('file')
    expect(JSON.stringify(savedInput)).not.toMatch(/base64|data:image/i)
    expect(mocks.syncProfessionalProfile).toHaveBeenCalledWith(
      expect.objectContaining({
        profileImage: expect.objectContaining({
          purpose: 'PROFESSIONAL_AVATAR',
          url: 'https://images.example/profile.webp',
        }),
      }),
    )
  })

  it('restaura a URL HTTPS persistida após remount', async () => {
    mocks.loadProfessionalProfile.mockResolvedValue({
      ...publishedProfile,
      profileImage: persistedProfessionalAvatar,
    })

    const firstView = await renderProfile()

    expect(
      await screen.findByRole('img', {
        name: persistedProfessionalAvatar.altText,
      }),
    ).toHaveAttribute('src', persistedProfessionalAvatar.url)

    firstView.unmount()
    await renderProfile()

    expect(
      await screen.findByRole('img', {
        name: persistedProfessionalAvatar.altText,
      }),
    ).toHaveAttribute('src', persistedProfessionalAvatar.url)
  })

  it('substitui o avatar somente depois de persistir a nova referência', async () => {
    const currentProfile = {
      ...publishedProfile,
      profileImage: persistedProfessionalAvatar,
    }
    mocks.loadProfessionalProfile.mockResolvedValue(currentProfile)
    mocks.saveProfessionalProfile.mockImplementation(
      async (_userId, input, status) => ({
        ...currentProfile,
        ...input,
        status,
      }),
    )
    const user = userEvent.setup()

    await renderProfile()

    await user.upload(
      await screen.findByLabelText(/trocar foto de perfil/i),
      new File(['new-image'], 'nova-foto.png', { type: 'image/png' }),
    )

    expect(mocks.imageUpload).toHaveBeenCalledWith(
      expect.objectContaining({
        ownerId: 'user-123',
        purpose: 'PROFESSIONAL_AVATAR',
        previousReference: persistedProfessionalAvatar,
      }),
    )
    expect(mocks.imageRemove).not.toHaveBeenCalled()
    expect(
      await screen.findByRole('img', {
        name: persistedProfessionalAvatar.altText,
      }),
    ).toHaveAttribute('src', 'https://images.example/profile.webp')

    await user.click(
      screen.getByRole('button', { name: 'Salvar rascunho' }),
    )

    expect(mocks.syncProfessionalProfile).toHaveBeenCalledWith(
      expect.objectContaining({
        profileImage: expect.objectContaining({
          providerId: 'profile-123',
          purpose: 'PROFESSIONAL_AVATAR',
        }),
      }),
    )
    expect(mocks.imageRemove).toHaveBeenCalledWith({
      ownerId: 'user-123',
      purpose: 'PROFESSIONAL_AVATAR',
      providerId: persistedProfessionalAvatar.providerId,
    })
    expect(
      mocks.saveProfessionalProfile.mock.invocationCallOrder[0],
    ).toBeLessThan(mocks.imageRemove.mock.invocationCallOrder[0])
  })

  it('preserva o avatar persistido quando a gravação da substituição falha', async () => {
    const currentProfile = {
      ...publishedProfile,
      profileImage: persistedProfessionalAvatar,
    }
    mocks.loadProfessionalProfile.mockResolvedValue(currentProfile)
    mocks.saveProfessionalProfile.mockRejectedValue(
      new ProfessionalProfileError(
        'network-error',
        'Não foi possível salvar o perfil.',
      ),
    )
    const user = userEvent.setup()

    await renderProfile()

    await user.upload(
      await screen.findByLabelText(/trocar foto de perfil/i),
      new File(['new-image'], 'nova-foto.png', { type: 'image/png' }),
    )
    await screen.findByLabelText('Texto alternativo')
    await user.click(
      screen.getByRole('button', { name: 'Salvar rascunho' }),
    )

    expect(
      (await screen.findAllByText('Não foi possível salvar o perfil.')).length,
    ).toBeGreaterThan(0)
    expect(mocks.imageRemove).not.toHaveBeenCalled()
    expect(mocks.syncProfessionalProfile).not.toHaveBeenCalled()
    expect(mocks.saveProfessionalProfile).toHaveBeenCalledWith(
      'user-123',
      expect.objectContaining({
        profileImage: expect.objectContaining({ providerId: 'profile-123' }),
      }),
      'DRAFT',
      catalog,
      currentProfile,
    )
  })

  it('mantém a nova foto salva e permite repetir a limpeza da anterior', async () => {
    const currentProfile = {
      ...publishedProfile,
      profileImage: persistedProfessionalAvatar,
    }
    mocks.loadProfessionalProfile.mockResolvedValue(currentProfile)
    mocks.saveProfessionalProfile.mockImplementation(
      async (_userId, input, status) => ({
        ...currentProfile,
        ...input,
        status,
      }),
    )
    mocks.imageRemove.mockRejectedValueOnce(new Error('provider offline'))
    const user = userEvent.setup()

    await renderProfile()

    await user.upload(
      await screen.findByLabelText(/trocar foto de perfil/i),
      new File(['new-image'], 'nova-foto.png', { type: 'image/png' }),
    )
    await screen.findByLabelText('Texto alternativo')
    await user.click(
      screen.getByRole('button', { name: 'Salvar rascunho' }),
    )

    expect(
      await screen.findByText(/perfil foi salvo com a nova foto/i),
    ).toBeInTheDocument()
    expect(mocks.syncProfessionalProfile).toHaveBeenCalled()
    await user.click(
      screen.getByRole('button', { name: /tentar limpeza novamente/i }),
    )
    expect(mocks.imageRemove).toHaveBeenCalledTimes(2)
  })

  it('remove o avatar profissional sem afetar os demais dados', async () => {
    const currentProfile = {
      ...publishedProfile,
      profileImage: persistedProfessionalAvatar,
    }
    mocks.loadProfessionalProfile.mockResolvedValue(currentProfile)
    mocks.saveProfessionalProfile.mockImplementation(
      async (_userId, input, status) => ({
        ...currentProfile,
        ...input,
        status,
      }),
    )
    const user = userEvent.setup()

    await renderProfile()

    await user.click(await screen.findByRole('button', { name: /remover foto/i }))
    expect(mocks.imagePrepareRemoval).toHaveBeenCalledWith({
      ownerId: 'user-123',
      purpose: 'PROFESSIONAL_AVATAR',
      providerId: persistedProfessionalAvatar.providerId,
    })
    expect(mocks.imageRemove).not.toHaveBeenCalled()
    expect(screen.getByText(/nenhuma foto de perfil adicionada/i)).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: 'Salvar rascunho' }),
    )
    expect(mocks.saveProfessionalProfile).toHaveBeenCalledWith(
      'user-123',
      expect.objectContaining({
        publicName: publishedProfile.publicName,
        profileImage: null,
      }),
      'DRAFT',
      catalog,
      currentProfile,
    )
    expect(mocks.syncProfessionalProfile).toHaveBeenCalledWith(
      expect.objectContaining({ profileImage: null }),
    )
    expect(mocks.imageRemove).toHaveBeenCalledWith({
      ownerId: 'user-123',
      purpose: 'PROFESSIONAL_AVATAR',
      providerId: persistedProfessionalAvatar.providerId,
    })
    expect(
      mocks.saveProfessionalProfile.mock.invocationCallOrder[0],
    ).toBeLessThan(mocks.imageRemove.mock.invocationCallOrder[0])
  })

  it('preserva o avatar profissional remoto quando salvar a remocao falha', async () => {
    const currentProfile = {
      ...publishedProfile,
      profileImage: persistedProfessionalAvatar,
    }
    mocks.loadProfessionalProfile.mockResolvedValue(currentProfile)
    mocks.saveProfessionalProfile.mockRejectedValueOnce(new Error('Falha ao salvar'))
    const user = userEvent.setup()

    await renderProfile()

    await user.click(await screen.findByRole('button', { name: /remover foto/i }))
    await user.click(screen.getByRole('button', { name: 'Salvar rascunho' }))

    expect(
      await screen.findByRole('heading', { name: /salvar o perfil/i }),
    ).toBeInTheDocument()
    expect(mocks.imagePrepareRemoval).toHaveBeenCalledOnce()
    expect(mocks.imageRemove).not.toHaveBeenCalled()
  })

  it('carrega os dados para edição e oferece pausar um perfil publicado', async () => {
    mocks.loadProfessionalProfile.mockResolvedValue(publishedProfile)

    await renderProfile()

    expect(await screen.findByDisplayValue('Eletricista residencial')).toBeInTheDocument()
    expect(screen.getByDisplayValue('Campinas')).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'UF' })).toHaveTextContent('SP')
    expect(screen.queryByLabelText(/código IBGE/i)).not.toBeInTheDocument()
    expect(screen.getByText(/cobertura desse cadastro é a cidade-base/i)).toBeVisible()
    expect(screen.queryByRole('radio', { name: '30 km' })).not.toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Aceitando novos serviços' })).toBeChecked()
    expect(screen.getByText('Cadastro enviado')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Pausar perfil' })).toBeInTheDocument()
  })

  it('bloqueia a edição quando o perfil está suspenso', async () => {
    mocks.loadProfessionalProfile.mockResolvedValue({
      ...publishedProfile,
      status: 'SUSPENDED',
    })

    await renderProfile()

    expect(await screen.findByText('Perfil suspenso')).toBeInTheDocument()
    expect(screen.getByLabelText('Nome público *')).toBeDisabled()
    expect(screen.queryByRole('button', { name: /publicar perfil/i })).not.toBeInTheDocument()
  })

  it('mantém CEP e bairro em campos privados sem coletar endereço exato', async () => {
    mocks.loadProfessionalProfile.mockResolvedValue(publishedProfile)
    mocks.saveProfessionalProfile.mockResolvedValue({
      ...publishedProfile,
      status: 'DRAFT',
    })
    const user = userEvent.setup()

    await renderProfile()

    await user.click(
      await screen.findByRole('button', { name: 'Salvar rascunho' }),
    )

    expect(mocks.saveProfessionalProfile).toHaveBeenCalledWith(
      'user-123',
      expect.objectContaining({
        baseLocation: {
          city: 'Campinas',
          stateCode: 'SP',
          ibgeCode: '3509502',
        },
        privateLocation: {
          postalCode: '13083-852',
          neighborhood: 'Cidade Universitária',
        },
      }),
      'DRAFT',
      catalog,
      publishedProfile,
    )
    expect(screen.getByLabelText('CEP (privado)')).toHaveValue('13083-852')
    expect(screen.queryByLabelText(/logradouro|rua|número|complemento/i)).not.toBeInTheDocument()
  })

  it('permite selecionar várias cidades mantendo a cidade-base e oferece cobertura municipal', async () => {
    const user = userEvent.setup()
    await renderProfile()
    await screen.findByLabelText('Nome público *')
    expect(screen.getByRole('heading', { name: 'Cobertura autorizada' })).toBeInTheDocument()
    await user.click(screen.getByRole('radio', { name: 'Várias cidades' }))
    expect(screen.getByText(/0\/10 municípios selecionados/)).toBeInTheDocument()
    expect(screen.queryByRole('radiogroup', { name: 'Raio aproximado' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('radio', { name: 'Somente a cidade-base' }))
    expect(screen.queryByText(/0\/10 municípios selecionados/)).not.toBeInTheDocument()
  })

  it('consulta o ViaCEP após oito dígitos e permite corrigir a localização', async () => {
    const user = userEvent.setup()
    await renderProfile()

    const postalCode = await screen.findByLabelText('CEP (privado)')
    await user.type(postalCode, '13083852')
    await user.tab()

    expect(await screen.findByText(/localização preenchida pelo CEP/i)).toBeInTheDocument()
    expect(mocks.lookupPostalCode).toHaveBeenCalledWith('13083852')
    expect(screen.getByDisplayValue('Campinas')).toBeInTheDocument()
    expect(screen.getByLabelText('Bairro (privado)')).toHaveValue(
      'Cidade Universitária',
    )
    expect(screen.getByText(/preenchimento manual/i)).toBeInTheDocument()
  })

  it('oferece nova tentativa e fallback manual quando o ViaCEP falha', async () => {
    mocks.lookupPostalCode.mockRejectedValue(
      new PostalCodeError(
        'provider-unavailable',
        'O serviço de CEP está indisponível. Tente novamente ou preencha a localização manualmente.',
      ),
    )
    const user = userEvent.setup()
    await renderProfile()

    const postalCode = await screen.findByLabelText('CEP (privado)')
    await user.type(postalCode, '13083852')
    await user.tab()

    expect(await screen.findByText(/serviço de CEP está indisponível/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeEnabled()
    expect(screen.getByRole('combobox', { name: 'UF' })).toBeEnabled()
    expect(screen.getByLabelText(/Município/)).toBeInTheDocument()
  })

  it('atualiza a disponibilidade sem republicar o perfil', async () => {
    mocks.loadProfessionalProfile.mockResolvedValue(publishedProfile)
    mocks.updateProfessionalAvailability.mockResolvedValue({
      ...publishedProfile,
      availability: 'LIMITED',
    })
    const user = userEvent.setup()
    await renderProfile()

    await user.click(
      await screen.findByRole('radio', { name: 'Agenda limitada' }),
    )
    await user.click(
      screen.getByRole('button', { name: 'Atualizar disponibilidade' }),
    )

    expect(mocks.updateProfessionalAvailability).toHaveBeenCalledWith(
      'user-123',
      'LIMITED',
      publishedProfile,
    )
    expect(mocks.saveProfessionalProfile).not.toHaveBeenCalled()
    expect(screen.getByText('Cadastro enviado')).toBeInTheDocument()
    expect(
      await screen.findByText(/continua com o mesmo status/i),
    ).toBeInTheDocument()
  })

  it('exige nova escolha para um perfil legado com atendimento remoto', async () => {
    mocks.loadProfessionalProfile.mockResolvedValue({
      ...publishedProfile,
      serviceMode: null,
      serviceRadiusKm: null,
      status: 'DRAFT',
    })

    await renderProfile()

    expect(
      await screen.findByText('Escolha uma nova modalidade de atendimento'),
    ).toBeInTheDocument()
    const serviceModes = within(
      screen.getByRole('radiogroup', { name: 'Como você atende?' }),
    )
    expect(serviceModes.getAllByRole('radio')).toHaveLength(2)
    expect(
      serviceModes
        .getAllByRole('radio')
        .some((option) => option.getAttribute('data-state') === 'checked'),
    ).toBe(false)
    expect(screen.getByText('Rascunho')).toBeInTheDocument()
    await userEvent.click(screen.getByText('Checklist para análise'))
    expect(
      screen.getByRole('listitem', {
        name: 'Localização e área de atendimento: pendente',
      }),
    ).toBeInTheDocument()
  })
})
