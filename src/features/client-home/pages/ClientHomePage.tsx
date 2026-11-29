import {
  ArrowRight,
  BrickWall,
  ChefHat,
  CircleAlert,
  Leaf,
  LayoutGrid,
  PaintRoller,
  RefreshCw,
  Search,
  Sparkles,
  Waves,
  Wrench,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'

import { ClientLayout } from '../../../components/layout/ClientLayout'
import { Alert, AlertDescription, AlertTitle } from '../../../components/ui/alert'
import { Button } from '../../../components/ui/button'
import { EmptyState } from '../../../components/ui/empty-state'
import { Input } from '../../../components/ui/input'
import { Label } from '../../../components/ui/label'
import { Skeleton } from '../../../components/ui/skeleton'
import { useDocumentTitle } from '../../../hooks/useDocumentTitle'
import { serviceRequestService } from '../../../services/service-request.service'
import type { CatalogCategory, CatalogSpecialty } from '../../../types/catalog'
import type { ClientRequestListItem } from '../../../types/service-request'
import { cn } from '../../../utils/cn'
import { useCatalog } from '../../home/use-catalog'
import { ModeSwitcher } from '../../onboarding/components/ModeSwitcher'
import { useProfile } from '../../onboarding/use-profile'
import { ActiveRequestsCarousel } from '../components/ActiveRequestsCarousel'

function normalizedSearch(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR')
    .trim()
}

function specialtyIcon(specialtyName: string): LucideIcon {
  const name = normalizedSearch(specialtyName)

  if (name.includes('pedre') || name.includes('alven')) return BrickWall
  if (name.includes('pint')) return PaintRoller
  if (name.includes('eletri')) return Zap
  if (name.includes('encan') || name.includes('hidraul')) return Waves
  if (name.includes('diar') || name.includes('limpeza')) return Sparkles
  if (name.includes('jardin') || name.includes('paisag')) return Leaf
  if (name.includes('cozinh') || name.includes('chef')) return ChefHat
  return Wrench
}

function categoryName(
  categoryById: Map<string, CatalogCategory>,
  specialty: CatalogSpecialty,
) {
  return categoryById.get(specialty.categoryId)?.name ?? 'Serviço'
}

export function ClientHomePage() {
  useDocumentTitle('Início do cliente — ProFind')
  const { profile } = useProfile()
  const location = useLocation()
  const catalogState = useCatalog()
  const searchInput = useRef<HTMLInputElement>(null)
  const [search, setSearch] = useState('')
  const [selectedCategoryId, setSelectedCategoryId] = useState('all')
  const [activeRequests, setActiveRequests] = useState<ClientRequestListItem[]>([])
  const [activeRequestsLoading, setActiveRequestsLoading] = useState(true)
  const [activeRequestsError, setActiveRequestsError] = useState('')
  const [activeRequestsFromCache, setActiveRequestsFromCache] = useState(false)
  const [activeRequestsAttempt, setActiveRequestsAttempt] = useState(0)
  const firstName = profile?.name?.trim().split(/\s+/)[0] || 'cliente'

  const catalog = catalogState.status === 'ready' ? catalogState.catalog : null
  const categoryById = useMemo(
    () => new Map(catalog?.categories.map((category) => [category.id, category]) ?? []),
    [catalog],
  )
  const filterCategories = useMemo(() => {
    if (!catalog) return []
    const categoryIds = new Set(
      catalog.specialties.map((specialty) => specialty.categoryId),
    )
    return catalog.categories.filter((category) => categoryIds.has(category.id))
  }, [catalog])
  const filteredSpecialties = useMemo(() => {
    if (!catalog) return []
    const query = normalizedSearch(search)

    return catalog.specialties
      .filter((specialty) => {
        const matchesCategory =
          selectedCategoryId === 'all' || specialty.categoryId === selectedCategoryId
        const category = categoryById.get(specialty.categoryId)
        const matchesSearch =
          !query ||
          normalizedSearch(specialty.name).includes(query) ||
          normalizedSearch(category?.name ?? '').includes(query)
        return matchesCategory && matchesSearch
      })
      .sort((first, second) => {
        const nameComparison = first.name.localeCompare(second.name, 'pt-BR', {
          sensitivity: 'base',
        })
        if (nameComparison !== 0) return nameComparison

        const categoryComparison = (categoryById.get(first.categoryId)?.name ?? '')
          .localeCompare(categoryById.get(second.categoryId)?.name ?? '', 'pt-BR', {
            sensitivity: 'base',
          })
        if (categoryComparison !== 0) return categoryComparison
        return first.id.localeCompare(second.id)
      })
  }, [catalog, categoryById, search, selectedCategoryId])
  const hasFilters = Boolean(search.trim()) || selectedCategoryId !== 'all'

  useEffect(() => {
    let active = true
    queueMicrotask(() => {
      if (!active) return
      setActiveRequests([])
      setActiveRequestsLoading(true)
      setActiveRequestsError('')
      setActiveRequestsFromCache(false)
    })

    if (!profile?.userId) {
      return () => {
        active = false
      }
    }

    let unsubscribe: () => void = () => undefined
    try {
      unsubscribe = serviceRequestService.subscribeOwnActiveRequests({
        onRequests(snapshot) {
          if (!active) return
          setActiveRequests(snapshot.items)
          setActiveRequestsFromCache(snapshot.fromCache)
          setActiveRequestsLoading(false)
          setActiveRequestsError('')
        },
        onError(error) {
          if (!active) return
          setActiveRequestsLoading(false)
          setActiveRequestsError(
            error instanceof Error
              ? error.message
              : 'Não foi possível carregar seus pedidos ativos.',
          )
        },
      })
    } catch (error) {
      queueMicrotask(() => {
        if (!active) return
        setActiveRequestsLoading(false)
        setActiveRequestsError(
          error instanceof Error
            ? error.message
            : 'Não foi possível carregar seus pedidos ativos.',
        )
      })
    }

    return () => {
      active = false
      unsubscribe()
    }
  }, [activeRequestsAttempt, profile?.userId])

  useEffect(() => {
    if (location.hash === '#catalogo-servicos') {
      document.getElementById('catalogo-servicos')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      })
      searchInput.current?.focus({ preventScroll: true })
      return
    }
    if (location.hash === '#solicitacoes') {
      document.getElementById('solicitacoes')?.scrollIntoView({
        block: 'start',
      })
    }
  }, [location.hash])

  function clearFilters() {
    setSearch('')
    setSelectedCategoryId('all')
    searchInput.current?.focus()
  }

  return (
    <ClientLayout
      pageTitle="Início"
      userName={firstName}
      contextSwitcher={<ModeSwitcher />}
      contentClassName="max-w-none lg:px-8 xl:px-10"
    >
      <div className="grid min-w-0 gap-8 xl:gap-10">
        {activeRequestsLoading ? (
          <section aria-labelledby="active-requests-loading-title" className="@container min-w-0">
            <h2 id="active-requests-loading-title" className="text-2xl font-bold tracking-[-0.035em]">
              Seus pedidos ativos
            </h2>
            <div role="status" aria-label="Carregando pedidos ativos" className="mt-3 grid gap-3 @min-[34rem]:grid-cols-2 @min-[57rem]:grid-cols-3">
              <Skeleton className="h-52 rounded-lg" />
              <Skeleton className="hidden h-52 rounded-lg @min-[34rem]:block" />
              <Skeleton className="hidden h-52 rounded-lg @min-[57rem]:block" />
            </div>
          </section>
        ) : null}

        {activeRequestsError ? (
          <Alert variant="destructive">
            <CircleAlert aria-hidden="true" />
            <AlertTitle>Pedidos ativos indisponíveis</AlertTitle>
            <AlertDescription>
              <p>{activeRequestsError}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={() => setActiveRequestsAttempt((current) => current + 1)}
              >
                <RefreshCw aria-hidden="true" />
                Tentar carregar pedidos
              </Button>
            </AlertDescription>
          </Alert>
        ) : null}

        {!activeRequestsLoading && activeRequests.length > 0 ? (
          <ActiveRequestsCarousel
            items={activeRequests}
            specialties={catalog?.specialties}
            stale={activeRequestsFromCache || Boolean(activeRequestsError)}
          />
        ) : null}

        <section className="rounded-xl border bg-card px-4 py-5 shadow-soft sm:px-6">
          <div className="grid gap-3">
            <div className="min-w-0 max-w-5xl">
              <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Olá, {firstName}.</h2>
              <p className="mt-1 text-base text-muted-foreground">Encontre o serviço de que você precisa.</p>

              <div
                role="search"
                className="mt-4 flex max-w-4xl flex-col gap-3 md:flex-row md:items-stretch"
              >
                <div className="relative min-w-0 flex-1">
                  <Label htmlFor="client-service-search" className="sr-only">
                    Buscar no catálogo de serviços
                  </Label>
                  <Search
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-4 z-10 size-5 -translate-y-1/2 text-muted-foreground"
                  />
                  <Input
                    ref={searchInput}
                    id="client-service-search"
                    type="search"
                    value={search}
                    placeholder="Buscar um serviço"
                    className="pr-4 pl-12"
                    onChange={(event) => setSearch(event.target.value)}
                  />
                </div>
                <Button
                  asChild
                  className="shrink-0 md:min-w-44"
                >
                  <Link to="/cliente/solicitar">
                    Solicitar serviço
                    <ArrowRight aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            </div>

          </div>
        </section>

        <section
          id="catalogo-servicos"
          aria-labelledby="catalogo-servicos-title"
          className="scroll-mt-24"
        >
          <div className="flex flex-col justify-between gap-5 xl:flex-row xl:items-end">
            <div className="min-w-0">
              <h2
                id="catalogo-servicos-title"
                className="text-2xl font-bold tracking-[-0.035em] sm:text-[1.75rem]"
              >
                Explore os serviços
              </h2>
              <p className="mt-1.5 text-sm text-muted-foreground sm:text-base">
                Selecione uma especialidade.
              </p>
            </div>

            {catalogState.status === 'ready' && filterCategories.length > 0 ? (
              <div
                aria-label="Filtrar serviços por categoria"
                className="flex flex-wrap gap-2"
              >
                <button
                  type="button"
                  aria-pressed={selectedCategoryId === 'all'}
                  className={cn(
                    'min-h-10 rounded-full border px-4 py-2 text-sm font-semibold transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/25',
                    selectedCategoryId === 'all'
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-card text-muted-foreground hover:border-primary/45 hover:text-foreground',
                  )}
                  onClick={() => setSelectedCategoryId('all')}
                >
                  Todos
                </button>
                {filterCategories.map((category) => (
                  <button
                    key={category.id}
                    type="button"
                    aria-pressed={selectedCategoryId === category.id}
                    className={cn(
                      'min-h-10 rounded-full border px-4 py-2 text-sm font-semibold transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/25',
                      selectedCategoryId === category.id
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-card text-muted-foreground hover:border-primary/45 hover:text-foreground',
                    )}
                    onClick={() => setSelectedCategoryId(category.id)}
                  >
                    {category.name}
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          {catalogState.status === 'loading' ? (
            <div
              role="status"
              aria-label="Carregando catálogo de serviços"
              className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
            >
              {Array.from({ length: 8 }, (_, index) => (
                <Skeleton key={index} className="h-24 rounded-xl" />
              ))}
            </div>
          ) : null}

          {catalogState.status === 'error' ? (
            <Alert variant="destructive" className="mt-6">
              <CircleAlert aria-hidden="true" />
              <AlertTitle>Catálogo indisponível</AlertTitle>
              <AlertDescription>
                <p>{catalogState.error}</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-3"
                  onClick={catalogState.retry}
                >
                  Tentar novamente
                </Button>
              </AlertDescription>
            </Alert>
          ) : null}

          {catalogState.status === 'ready' && filteredSpecialties.length === 0 ? (
            <EmptyState
              className="mt-6 rounded-xl border bg-card shadow-soft"
              icon={<LayoutGrid aria-hidden="true" />}
              title={hasFilters ? 'Nenhum serviço encontrado' : 'Nenhum serviço disponível'}
              description={
                hasFilters
                  ? 'Tente outro termo ou limpe os filtros para ver todo o catálogo.'
                  : 'O catálogo ainda não possui especialidades ativas.'
              }
              action={
                hasFilters ? (
                  <Button type="button" variant="outline" onClick={clearFilters}>
                    Limpar filtros
                  </Button>
                ) : undefined
              }
            />
          ) : null}

          {catalogState.status === 'ready' && filteredSpecialties.length > 0 ? (
            <>
              <p className="sr-only" aria-live="polite">
                {filteredSpecialties.length}{' '}
                {filteredSpecialties.length === 1
                  ? 'especialidade encontrada'
                  : 'especialidades encontradas'}
              </p>
              <div className="mt-6 grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {filteredSpecialties.map((specialty) => {
                  const Icon = specialtyIcon(specialty.name)
                  const parentCategoryName = categoryName(categoryById, specialty)
                  return (
                    <Link
                      key={`${specialty.categoryId}:${specialty.id}`}
                      to={`/cliente/solicitar?specialty=${encodeURIComponent(specialty.id)}`}
                      aria-label={`Solicitar ${specialty.name} — ${parentCategoryName}`}
                      className="group flex min-h-24 min-w-0 items-center gap-3 rounded-xl border bg-card px-4 py-3.5 text-card-foreground shadow-soft transition-[border-color,background-color,box-shadow] hover:border-primary/45 hover:bg-surface-tint focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/25"
                    >
                      <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary transition-colors group-hover:bg-accent">
                        <Icon aria-hidden="true" className="size-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block break-words text-base font-bold leading-5">
                          {specialty.name}
                        </span>
                        <span className="mt-0.5 block break-words text-xs leading-4 text-muted-foreground">
                          {parentCategoryName}
                        </span>
                      </span>
                      <ArrowRight
                        aria-hidden="true"
                        className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary"
                      />
                    </Link>
                  )
                })}
              </div>
            </>
          ) : null}
        </section>

        <section
          id="solicitacoes"
          aria-labelledby="client-how-it-works-title"
          className="scroll-mt-24 rounded-[1.25rem] border bg-card p-5 shadow-soft sm:p-6 lg:p-7"
        >
          <div className="grid gap-7 lg:grid-cols-[minmax(12rem,0.72fr)_repeat(3,minmax(0,1fr))] lg:items-start lg:gap-6">
            <div>
              <p className="text-xs font-bold tracking-[0.15em] text-primary uppercase">
                Uma solicitação simples
              </p>
              <h2
                id="client-how-it-works-title"
                className="mt-2 text-2xl font-bold tracking-[-0.035em]"
              >
                Como funciona
              </h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Acompanhe cada pedido e suas atualizações em tempo real.
              </p>
              <Button asChild variant="outline" size="sm" className="mt-4">
                <Link to="/cliente/pedidos">Ver meus pedidos</Link>
              </Button>
            </div>

            {[
              ['1', 'Escolha o serviço', 'Encontre a especialidade desejada.'],
              ['2', 'Informe os detalhes', 'Escolha local, data e período.'],
              ['3', 'Aguarde um profissional', 'O atendimento depende de um aceite.'],
            ].map(([number, title, description]) => (
              <div key={number} className="flex min-w-0 gap-3.5">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-extrabold text-primary-foreground">
                  {number}
                </span>
                <div className="min-w-0 pt-0.5">
                  <h3 className="break-words text-sm font-bold sm:text-base">
                    {title}
                  </h3>
                  <p className="mt-1 break-words text-sm leading-5 text-muted-foreground">
                    {description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </ClientLayout>
  )
}
