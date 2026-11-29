import {
  ArrowLeft,
  CheckCircle2,
  CircleAlert,
  LoaderCircle,
  LockKeyhole,
  RotateCcw,
  Send,
} from 'lucide-react'
import { domAnimation, LazyMotion, useReducedMotion } from 'motion/react'
import * as m from 'motion/react-m'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'

import { ClientLayout } from '../../../components/layout/ClientLayout'
import { Alert, AlertDescription, AlertTitle } from '../../../components/ui/alert'
import { Button } from '../../../components/ui/button'
import { ConfirmationDialog } from '../../../components/ui/confirmation-dialog'
import { CalendarField } from '../../../components/ui/calendar-field'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from '../../../components/ui/card'
import { Input } from '../../../components/ui/input'
import { Label } from '../../../components/ui/label'
import { NativeSelect } from '../../../components/ui/native-select'
import { RadioGroup, RadioGroupItem } from '../../../components/ui/radio-group'
import { Skeleton } from '../../../components/ui/skeleton'
import { Textarea } from '../../../components/ui/textarea'
import { useDocumentTitle } from '../../../hooks/useDocumentTitle'
import { useServiceMinute } from '../../../hooks/use-service-today'
import { listMunicipalitiesByState } from '../../../services/ibge-localities.service'
import {
  formatPostalCode,
  lookupPostalCode,
  normalizePostalCode,
  PostalCodeError,
  type PostalCodeResult,
} from '../../../services/postal-code.service'
import { serviceRequestService } from '../../../services/service-request.service'
import {
  availabilityDateBounds,
  SERVICE_PERIOD_DEFINITIONS,
} from '../../../services/service-period-policy'
import { formatCalendarDate, formatServiceHours } from '../../../utils/service-date-display'
import {
  ServiceRequestError,
  type OwnServiceRequestDetails,
  type ServicePeriod,
  type ServiceRequestSummary,
} from '../../../types/service-request'
import { BRAZILIAN_STATE_CODES } from '../../../types/professional-profile'
import type { ProfessionalBaseLocation } from '../../../types/professional-profile'
import { MunicipalityCombobox } from '../../professional-profile/components/MunicipalityCombobox'
import { useAuth } from '../../auth/use-auth'
import { useCatalog } from '../../home/use-catalog'
import { ModeSwitcher } from '../../onboarding/components/ModeSwitcher'
import { ClientServiceReports } from '../../service-reports/components/ClientServiceReports'
import { useProfile } from '../../onboarding/use-profile'
import { cn } from '../../../utils/cn'
import { requestStepNames, schedulingError, validateRequestStep } from '../request-step-validation'

function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? <p id={id} className="text-sm text-destructive">{message}</p> : null
}

interface RequestDraft {
  operationKey: string
  categoryId: string
  specialtyId: string
  description: string
  stateCode: string
  municipality: ProfessionalBaseLocation | null
  street: string
  number: string
  complement: string
  neighborhood: string
  postalCode: string
  serviceDate: string
  period: ServicePeriod | ''
}

type PostalCodeStatus = 'idle' | 'loading' | 'success' | 'not-found' | 'error'

interface AutofilledAddress {
  postalCode: string
  street?: string
  neighborhood?: string
  stateCode?: string
  municipality?: ProfessionalBaseLocation
}

const periods = Object.entries(SERVICE_PERIOD_DEFINITIONS) as Array<
  [ServicePeriod, (typeof SERVICE_PERIOD_DEFINITIONS)[ServicePeriod]]
>

function newOperationKey() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`
}

function emptyDraft(): RequestDraft {
  return {
    operationKey: newOperationKey(),
    categoryId: '',
    specialtyId: '',
    description: '',
    stateCode: '',
    municipality: null,
    street: '',
    number: '',
    complement: '',
    neighborhood: '',
    postalCode: '',
    serviceDate: '',
    period: '',
  }
}

function draftStorageKey(userId: string) {
  return `profind:service-request-draft:${userId}`
}

function loadDraft(userId?: string) {
  if (!userId) return emptyDraft()
  try {
    const saved = window.localStorage.getItem(draftStorageKey(userId))
    if (!saved) return emptyDraft()
    const parsed = JSON.parse(saved) as Partial<RequestDraft>
    return { ...emptyDraft(), ...parsed }
  } catch {
    return emptyDraft()
  }
}

function requestErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : 'Não foi possível enviar a solicitação. Tente novamente.'
}

export function ServiceRequestPage() {
  const { user } = useAuth()
  const [searchParams] = useSearchParams()
  return <ServiceRequestFlow
    key={`${user?.uid ?? ''}:${searchParams.get('pedido') ?? ''}`}
    userId={user?.uid}
    searchParams={searchParams}
  />
}

function ServiceRequestFlow({ userId, searchParams }: { userId?: string; searchParams: URLSearchParams }) {
  useDocumentTitle('Solicitar serviço — ProFind')
  const { profile, clientProfile, clientProfileReadiness } = useProfile()
  const catalogState = useCatalog()
  const navigate = useNavigate()
  const requestedSpecialty = searchParams.get('specialty') ?? ''
  const recoveredRequestId = searchParams.get('pedido') ?? ''
  const requestedAction = searchParams.get('acao') ?? ''
  const [initialDraft] = useState(() => loadDraft(userId))
  const { control, getValues, setValue, setError, clearErrors, formState: { errors } } =
    useForm<{ draft: RequestDraft; fields: Record<string, string> }>({ defaultValues: { draft: initialDraft } })
  const draft = useWatch({ control, name: 'draft' })
  function setDraft(next: RequestDraft | ((previous: RequestDraft) => RequestDraft)) {
    setValue('draft', typeof next === 'function' ? next(getValues('draft')) : next)
  }
  const [step, setStep] = useState(0)
  const [editingReview, setEditingReview] = useState(false)
  const reducedMotion = useReducedMotion()
  const stepContent = useRef<HTMLDivElement>(null)
  const submissionFeedback = useRef<HTMLDivElement>(null)
  const submittingRef = useRef(false)
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [confirmed, setConfirmed] = useState<ServiceRequestSummary | null>(null)
  const [requestDetails, setRequestDetails] = useState<OwnServiceRequestDetails | null>(null)
  const [editingRequest, setEditingRequest] = useState<ServiceRequestSummary | null>(null)
  const [recovering, setRecovering] = useState(Boolean(recoveredRequestId))
  const [recoveryError, setRecoveryError] = useState('')
  const [recoveryAttempt, setRecoveryAttempt] = useState(0)
  const [fromCache, setFromCache] = useState(false)
  const [confirmCancellation, setConfirmCancellation] = useState(false)
  const cancelOrderTrigger = useRef<HTMLButtonElement>(null)
  const backToHome = useRef<HTMLAnchorElement>(null)
  const [cancelling, setCancelling] = useState(false)
  const [cancellationError, setCancellationError] = useState('')
  const [cancellationOperationKey, setCancellationOperationKey] = useState(newOperationKey)
  const [postalCodeStatus, setPostalCodeStatus] = useState<PostalCodeStatus>('idle')
  const [postalCodeError, setPostalCodeError] = useState<string | null>(null)
  const [postalCodeNotice, setPostalCodeNotice] = useState<string | null>(null)
  const postalLookupVersion = useRef(0)
  const currentPostalCode = useRef(normalizePostalCode(draft.postalCode))
  const lastAutomaticLookup = useRef<string | null>(null)
  const postalCodeCache = useRef(new Map<string, PostalCodeResult>())
  const autofilledAddress = useRef<AutofilledAddress | null>(null)
  const handledRequestedAction = useRef('')
  const serviceMinute = useServiceMinute()
  const now = new Date(serviceMinute)
  const schedulingBounds = availabilityDateBounds(now)

  useEffect(() => {
    if (!userId || recoveredRequestId) return
    try {
      window.localStorage.setItem(draftStorageKey(userId), JSON.stringify(draft))
    } catch {
      // O formulário continua editável quando o navegador bloqueia o armazenamento.
    }
  }, [draft, recoveredRequestId, userId])

  useEffect(() => {
    if (!userId || !recoveredRequestId || editingRequest) return
    return serviceRequestService.subscribeOwnRequestDetails({
      requestId: recoveredRequestId,
      onDetails(snapshot) {
        setRequestDetails(snapshot.details)
        setConfirmed(snapshot.details.request)
        setFromCache(snapshot.fromCache)
        setRecoveryError('')
        setRecovering(false)
      },
      onError(error) {
        setFromCache(true)
        setRecoveryError(requestErrorMessage(error))
        setRecovering(false)
      },
    })
  }, [editingRequest, recoveredRequestId, recoveryAttempt, userId])

  const categories = catalogState.status === 'ready' ? catalogState.catalog.categories : []
  const requestedCatalogSpecialty =
    catalogState.status === 'ready' && requestedSpecialty
      ? catalogState.catalog.specialties.find(
          (candidate) => candidate.id === requestedSpecialty,
        )
      : undefined
  const useRequestedSpecialty =
    !draft.categoryId && !draft.specialtyId && Boolean(requestedCatalogSpecialty)
  const selectedCategoryId = useRequestedSpecialty
    ? requestedCatalogSpecialty?.categoryId ?? ''
    : draft.categoryId
  const selectedSpecialtyId = useRequestedSpecialty
    ? requestedCatalogSpecialty?.id ?? ''
    : draft.specialtyId
  const prefillError =
    catalogState.status === 'ready' && requestedSpecialty && !requestedCatalogSpecialty
      ? 'A especialidade escolhida não está mais disponível. Escolha outra opção.'
      : ''
  const specialties =
    catalogState.status === 'ready'
      ? catalogState.catalog.specialties.filter(
          (specialty) => specialty.categoryId === selectedCategoryId,
        )
      : []
  const selectedCategory = categories.find((item) => item.id === selectedCategoryId)
  const selectedSpecialty =
    catalogState.status === 'ready'
      ? catalogState.catalog.specialties.find((item) => item.id === selectedSpecialtyId)
      : undefined
  const periodLabel = draft.period && SERVICE_PERIOD_DEFINITIONS[draft.period]
    ? `${SERVICE_PERIOD_DEFINITIONS[draft.period].label} · ${formatServiceHours(draft.period)}`
    : 'A definir'
  const addressSummary = useMemo(
    () =>
      [draft.street, draft.number, draft.complement, draft.neighborhood, draft.municipality?.city, draft.stateCode, draft.postalCode]
        .filter(Boolean)
        .join(', ') || 'Não informado',
    [draft],
  )

  function update<K extends keyof RequestDraft>(field: K, value: RequestDraft[K]) {
    setDraft((current) => ({
      ...current,
      ...(!current.categoryId &&
      !current.specialtyId &&
      requestedCatalogSpecialty
        ? {
            categoryId: requestedCatalogSpecialty.categoryId,
            specialtyId: requestedCatalogSpecialty.id,
          }
        : {}),
      [field]: value,
    }))
    setSubmitError('')
  }

  function updateServiceDate(date: string) {
    setDraft((current) => ({
      ...current,
      serviceDate: date,
      period: current.period && date && !schedulingError(date, current.period) ? current.period : '',
    }))
    clearErrors(['fields.date', 'fields.period'])
    setSubmitError('')
  }

  function canReplaceAutofilledValue(
    currentValue: string,
    previousValue: string | undefined,
  ) {
    return !currentValue.trim() || Boolean(previousValue && currentValue === previousValue)
  }

  async function queryPostalCode(value: string, force = false) {
    const postalCode = normalizePostalCode(value)
    if (postalCode.length !== 8) {
      setPostalCodeStatus('error')
      setPostalCodeError('Informe um CEP válido com oito dígitos.')
      return
    }
    if (postalCodeStatus === 'loading' && !force) return

    const version = ++postalLookupVersion.current
    currentPostalCode.current = postalCode
    lastAutomaticLookup.current = postalCode
    setPostalCodeStatus('loading')
    setPostalCodeError(null)
    setPostalCodeNotice(null)

    try {
      let result = postalCodeCache.current.get(postalCode)
      if (!result || force) {
        result = await lookupPostalCode(postalCode)
        postalCodeCache.current.set(postalCode, result)
      }
      const municipalities = await listMunicipalitiesByState(
        result.baseLocation.stateCode,
      )
      const municipality = municipalities.find(
        (candidate) => candidate.ibgeCode === result.baseLocation.ibgeCode,
      )
      if (!municipality) {
        throw new PostalCodeError(
          'invalid-response',
          'Não foi possível validar o município deste CEP. Selecione a UF e o município manualmente.',
        )
      }
      if (
        version !== postalLookupVersion.current ||
        currentPostalCode.current !== postalCode
      ) {
        return
      }

      setDraft((current) => {
        if (normalizePostalCode(current.postalCode) !== postalCode) return current
        const previous = autofilledAddress.current
        const replaceStreet = canReplaceAutofilledValue(
          current.street,
          previous?.street,
        )
        const replaceNeighborhood = canReplaceAutofilledValue(
          current.neighborhood,
          previous?.neighborhood,
        )
        const previousMunicipality = previous?.municipality
        const locationStillAutofilled = Boolean(
          previous?.stateCode &&
          previousMunicipality &&
          current.stateCode === previous.stateCode &&
          current.municipality?.ibgeCode === previousMunicipality.ibgeCode,
        )
        const replaceLocation =
          (!current.stateCode && !current.municipality) || locationStillAutofilled
        const street = replaceStreet && result.privateLocation.street
          ? result.privateLocation.street
          : current.street
        const neighborhood = replaceNeighborhood && result.privateLocation.neighborhood
          ? result.privateLocation.neighborhood
          : current.neighborhood
        const nextMunicipality = replaceLocation ? municipality : current.municipality
        const nextStateCode = replaceLocation
          ? municipality.stateCode
          : current.stateCode

        autofilledAddress.current = {
          postalCode,
          ...(replaceStreet && result.privateLocation.street
            ? { street: result.privateLocation.street }
            : {}),
          ...(replaceNeighborhood && result.privateLocation.neighborhood
            ? { neighborhood: result.privateLocation.neighborhood }
            : {}),
          ...(replaceLocation
            ? { stateCode: municipality.stateCode, municipality }
            : {}),
        }
        return {
          ...current,
          street,
          neighborhood,
          stateCode: nextStateCode,
          municipality: nextMunicipality,
          postalCode: formatPostalCode(postalCode),
        }
      })
      const incomplete = !result.privateLocation.street || !result.privateLocation.neighborhood
      setPostalCodeNotice(
        incomplete
          ? 'CEP localizado. Complete os campos que não vieram do provedor e revise o endereço.'
          : 'Endereço preenchido pelo CEP. Revise e corrija qualquer campo, se necessário.',
      )
      setPostalCodeStatus('success')
    } catch (error) {
      if (
        version !== postalLookupVersion.current ||
        currentPostalCode.current !== postalCode
      ) {
        return
      }
      const lookupError = error instanceof PostalCodeError
        ? error
        : new PostalCodeError(
            'provider-unavailable',
            'Não foi possível consultar o CEP. Preencha o endereço manualmente ou tente novamente.',
            { cause: error },
          )
      if (!force) postalCodeCache.current.delete(postalCode)
      setPostalCodeStatus(lookupError.code === 'not-found' ? 'not-found' : 'error')
      setPostalCodeError(lookupError.message)
    }
  }

  function updatePostalCode(value: string) {
    const formatted = formatPostalCode(value)
    const normalized = normalizePostalCode(formatted)
    currentPostalCode.current = normalized
    postalLookupVersion.current += 1
    update('postalCode', formatted)
    setPostalCodeError(null)
    setPostalCodeNotice(null)
    setPostalCodeStatus('idle')
    if (normalized.length === 8 && lastAutomaticLookup.current !== normalized) {
      void queryPostalCode(formatted)
    }
  }

  async function rereadRequest() {
    const requestId = editingRequest?.requestId ?? confirmed?.requestId
    if (!requestId) return null
    const details = await serviceRequestService.getOwnRequestDetails(requestId)
    setRequestDetails(details)
    return details
  }

  function beginEdit() {
    if (!confirmed || confirmed.status !== 'OPEN' || !requestDetails) return
    const privateData = requestDetails.privateData
    setDraft({
      operationKey: newOperationKey(),
      categoryId: confirmed.categoryId,
      specialtyId: confirmed.specialtyId,
      description: privateData.notes,
      stateCode: privateData.address.stateCode,
      municipality: {
        city: privateData.address.city,
        stateCode: privateData.address.stateCode,
        ibgeCode: privateData.address.ibgeCode,
      },
      street: privateData.address.street,
      number: privateData.address.number,
      complement: privateData.address.complement ?? '',
      neighborhood: privateData.address.neighborhood,
      postalCode: privateData.address.postalCode,
      serviceDate: confirmed.serviceDate,
      period: confirmed.period,
    })
    currentPostalCode.current = privateData.address.postalCode
    lastAutomaticLookup.current = privateData.address.postalCode
    autofilledAddress.current = null
    setPostalCodeStatus('idle')
    setPostalCodeError(null)
    setPostalCodeNotice(null)
    setEditingRequest(confirmed)
    setConfirmed(null)
    setSubmitError('')
    clearErrors()
    setEditingReview(false)
    changeStep(0)
  }

  const fieldErrors = Object.fromEntries(
    Object.entries(errors.fields ?? {}).map(([field, error]) => [field, error?.message]),
  )

  function changeStep(next: number, focusSelector = '#request-step-heading') {
    setStep(next)
    requestAnimationFrame(() => {
      const content = stepContent.current
      const target = content?.querySelector<HTMLElement>(focusSelector)
        ?? content?.querySelector<HTMLElement>('#request-date')
        ?? content?.querySelector<HTMLElement>('#request-step-heading')
      target?.focus()
    })
  }

  function validateStep(index: number) {
    clearErrors()
    const issues = validateRequestStep(index, {
      category: selectedCategory?.id ?? '',
      specialty: selectedSpecialty?.categoryId === selectedCategoryId ? selectedSpecialty?.id ?? '' : '',
      description: draft.description,
      postal: draft.postalCode,
      state: draft.stateCode,
      city: draft.municipality?.ibgeCode ?? '',
      street: draft.street,
      number: draft.number,
      neighborhood: draft.neighborhood,
      complement: draft.complement,
      date: draft.serviceDate,
      period: draft.period,
    })
    if (!issues.length) return true
    for (const issue of issues) {
      setError(`fields.${String(issue.path[0])}`, { type: 'validation', message: issue.message })
    }
    const field = issues[0].path[0]
    const selector = field === 'period'
      ? '[role="radio"]:not(:disabled)'
      : field === 'postal' ? '#request-postal-code' : `#request-${String(field)}`
    changeStep(index, selector)
    return false
  }

  useEffect(() => {
    if (!confirmed || !requestDetails || !requestedAction || fromCache) return
    const actionKey = `${confirmed.requestId}:${requestedAction}`
    if (handledRequestedAction.current === actionKey) return
    handledRequestedAction.current = actionKey
    queueMicrotask(() => {
      if (requestedAction === 'editar') beginEdit()
      if (requestedAction === 'cancelar' && ['OPEN', 'ASSIGNED'].includes(confirmed.status) && confirmed.periodStartAt.getTime() > Date.now()) {
        setConfirmCancellation(true)
      }
    })
    // The action is consumed once for each confirmed request and URL action.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [confirmed, fromCache, requestDetails, requestedAction])

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submittingRef.current) return
    if (step < 3) {
      if (validateStep(step)) {
        setSubmitError('')
        changeStep(editingReview ? 3 : step + 1)
        setEditingReview(false)
      }
      return
    }
    if (!clientProfileReadiness?.isComplete) {
      setSubmitError('Complete seu perfil de cliente antes de enviar a solicitação.')
      return
    }
    if (![0, 1, 2].every(validateStep) || !draft.municipality || !draft.period) return

    submittingRef.current = true
    setSubmitting(true)
    setSubmitError('')
    try {
      const payload = {
        operationKey: draft.operationKey,
        specialtyId: selectedSpecialtyId,
        description: draft.description,
        city: draft.municipality.city,
        stateCode: draft.stateCode,
        cityIbgeCode: draft.municipality.ibgeCode,
        street: draft.street,
        number: draft.number,
        complement: draft.complement,
        neighborhood: draft.neighborhood,
        postalCode: draft.postalCode,
        serviceDate: draft.serviceDate,
        period: draft.period,
        contactName: profile?.name ?? '',
        contactPhone: clientProfile?.phone ?? '',
      }
      const result = editingRequest
        ? await serviceRequestService.updateOwnRequest({
            ...payload,
            requestId: editingRequest.requestId,
            expectedRound: editingRequest.round,
          })
        : await serviceRequestService.createRequest(payload)
      if (!editingRequest && userId) {
        try {
          const key = draftStorageKey(userId)
          const stored = window.localStorage.getItem(key)
          if (stored && JSON.parse(stored).operationKey === draft.operationKey) {
            window.localStorage.removeItem(key)
          }
        } catch {
          // A operação já foi confirmada pela fonte responsável.
        }
      }
      setRequestDetails({
        request: result.request,
        privateData: {
          requestId: result.request.requestId,
          operationKey: result.request.operationKey,
          clientId: result.request.clientId,
          contactName: requestDetails?.privateData.contactName ?? profile?.name ?? '',
          contactPhone: requestDetails?.privateData.contactPhone ?? clientProfile?.phone ?? '',
          notes: draft.description.trim().replace(/\s+/g, ' '),
          address: {
            street: draft.street.trim(),
            number: draft.number.trim(),
            complement: draft.complement.trim(),
            neighborhood: draft.neighborhood.trim(),
            city: draft.municipality.city,
            stateCode: draft.stateCode,
            postalCode: draft.postalCode.replace(/\D/g, ''),
            ibgeCode: draft.municipality.ibgeCode,
          },
        },
      })
      setConfirmed(result.request)
      setFromCache(false)
      setEditingRequest(null)
      navigate(`/cliente/solicitar?pedido=${encodeURIComponent(result.request.requestId)}`, {
        replace: true,
      })
    } catch (error) {
      setSubmitError(requestErrorMessage(error))
      requestAnimationFrame(() => submissionFeedback.current?.focus())
      if (
        editingRequest &&
        error instanceof ServiceRequestError &&
        ['round-changed', 'not-open', 'stale-assignment'].includes(error.code)
      ) {
        try {
          const details = await rereadRequest()
          if (details) setEditingRequest(details.request)
        } catch {
          // Mantém o rascunho visível; a mensagem original continua sendo a mais útil.
        }
      }
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  async function cancelRequest() {
    if (!confirmed || cancelling) return
    setCancelling(true)
    setCancellationError('')
    try {
      const result = await serviceRequestService.cancelOwnRequest(
        {
          requestId: confirmed.requestId,
          operationKey: cancellationOperationKey,
          expectedRound: confirmed.round,
          expectedAssignmentId: confirmed.currentAssignmentId,
        },
      )
      setConfirmed(result.request)
      if (requestDetails) {
        setRequestDetails({ ...requestDetails, request: result.request })
      }
      setConfirmCancellation(false)
    } catch (error) {
      setCancellationError(requestErrorMessage(error))
      if (
        error instanceof ServiceRequestError &&
        ['round-changed', 'stale-assignment', 'not-open'].includes(error.code)
      ) {
        try {
          const details = await rereadRequest()
          if (details) setConfirmed(details.request)
          setCancellationOperationKey(newOperationKey())
        } catch {
          // Preserva o estado já exibido quando a releitura também falha.
        }
      }
    } finally {
      setCancelling(false)
    }
  }

  if (recovering) {
    return (
      <ClientLayout pageTitle="Solicitar serviço" contextSwitcher={<ModeSwitcher />}>
        <div className="mx-auto max-w-3xl space-y-4" role="status" aria-label="Recuperando solicitação">
          <Skeleton className="h-36" />
          <Skeleton className="h-52" />
        </div>
      </ClientLayout>
    )
  }

  if (recoveredRequestId && recoveryError && !confirmed && !editingRequest) {
    return (
      <ClientLayout pageTitle="Solicitar serviço" contextSwitcher={<ModeSwitcher />}>
        <div className="mx-auto max-w-2xl space-y-4">
          <Alert variant="destructive">
            <CircleAlert aria-hidden="true" />
            <AlertTitle>Não foi possível abrir o pedido</AlertTitle>
            <AlertDescription>{recoveryError}</AlertDescription>
          </Alert>
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={() => {
              setRecovering(true)
              setRecoveryAttempt((value) => value + 1)
            }}>Tentar novamente</Button>
            <Button asChild variant="outline"><Link to="/cliente/pedidos">Meus pedidos</Link></Button>
          </div>
        </div>
      </ClientLayout>
    )
  }

  if (confirmed) {
    const isOpen = confirmed.status === 'OPEN'
    const isExpired = isOpen && confirmed.acceptUntil.getTime() <= serviceMinute
    const isReplacement = isOpen && confirmed.reopenReason !== null
    const isAdminReopen = confirmed.reopenReason === 'ADMIN_INTERVENTION'
    const isAssigned = confirmed.status === 'ASSIGNED'
    const canCancel = !fromCache && (isOpen || isAssigned) && confirmed.periodStartAt?.getTime() > serviceMinute
    const statusTitle = isReplacement && isExpired
      ? 'Substituição pendente'
      : isReplacement
        ? 'Procurando substituto'
      : isExpired
        ? 'Pedido pendente'
      : isOpen
        ? 'Procurando profissional'
      : isAssigned
        ? 'Profissional confirmado'
        : confirmed.status === 'CANCELLED'
          ? 'Solicitação cancelada'
          : confirmed.status === 'COMPLETED'
            ? 'Conclusão informada pelo profissional'
            : 'Atendimento iniciado'
    return (
      <ClientLayout pageTitle="Solicitar serviço" contextSwitcher={<ModeSwitcher />}>
        <Card className="mx-auto max-w-2xl overflow-hidden">
          <div className={cn('border-b px-5 py-6 sm:px-8', isExpired || fromCache ? 'bg-warning/10' : 'bg-surface-tint')} aria-live="polite">
            {fromCache || isExpired || confirmed.status === 'CANCELLED'
              ? <CircleAlert className="size-7 text-muted-foreground" aria-hidden="true" />
              : <CheckCircle2 className="size-7 text-primary" aria-hidden="true" />}
            <h2 className="mt-4 text-2xl font-bold tracking-tight">
              {fromCache ? 'Último estado salvo' : statusTitle}
            </h2>
            <p className="mt-2 max-w-xl leading-6 text-muted-foreground">
              {fromCache ? statusTitle : isReplacement && isExpired
                ? isAdminReopen
                  ? 'A administração reabriu o pedido, mas o prazo de novos aceites terminou. O caso continua pendente sem substituto confirmado.'
                  : 'O profissional cancelou após o prazo de novos aceites. O pedido continua aberto para intervenção ou reagendamento, sem confirmação de substituto.'
                : isReplacement
                  ? isAdminReopen
                    ? 'A administração encerrou a atribuição anterior e iniciou uma nova rodada. A substituição depende de um novo aceite válido.'
                    : 'O profissional cancelou e uma nova rodada foi iniciada. A substituição depende de um novo aceite válido.'
              : isExpired
                ? 'O prazo desta rodada terminou sem aceite. O pedido continua visível; edite a data ou procure o suporte se precisar de ajuda.'
                : isOpen
                ? 'Sua solicitação foi salva. A disponibilidade depende de profissionais compatíveis na sua região.'
                : isAssigned
                  ? 'Um profissional aceitou este pedido. O cancelamento ainda é permitido antes do início do período.'
                  : confirmed.status === 'CANCELLED'
                    ? 'O cancelamento foi salvo e este pedido não participa mais da procura.'
                    : confirmed.status === 'COMPLETED'
                      ? 'O profissional informou a conclusão. Este registro não representa confirmação do cliente, avaliação ou garantia de qualidade.'
                      : 'Para alterações após o início, procure o suporte pelos canais já informados no cadastro.'}
            </p>
          </div>
          <CardContent className="space-y-5 pt-6">
            {fromCache ? (
              <Alert variant="warning"><CircleAlert aria-hidden="true" /><AlertTitle>Dados salvos no dispositivo</AlertTitle><AlertDescription>
                <p>{recoveryError || 'Conecte-se para confirmar o estado atual do pedido.'}</p>
                {recoveryError ? <Button type="button" variant="outline" className="mt-3" onClick={() => setRecoveryAttempt((value) => value + 1)}>Atualizar pedido</Button> : null}
              </AlertDescription></Alert>
            ) : null}
            <div className="grid gap-4 rounded-lg border bg-surface-tint p-4 sm:grid-cols-2">
              <div>
                <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Data</p>
                <p className="mt-1 font-medium">{formatCalendarDate(confirmed.serviceDate)}</p>
              </div>
              <div>
                <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Período</p>
                <p className="mt-1 font-medium">{SERVICE_PERIOD_DEFINITIONS[confirmed.period].label}</p>
              </div>
            </div>
            <p className="text-sm leading-6 text-muted-foreground">
              Código do pedido: <span className="font-mono text-foreground">{confirmed.requestId}</span>
            </p>
            {cancellationError && !confirmCancellation ? (
              <Alert variant="destructive" role="alert">
                <CircleAlert aria-hidden="true" />
                <AlertTitle>Não foi possível cancelar</AlertTitle>
                <AlertDescription>{cancellationError}</AlertDescription>
              </Alert>
            ) : null}
            <ConfirmationDialog open={confirmCancellation}
              title="Cancelar esta solicitação?"
              description={isAssigned ? 'A atribuição e a reserva serão encerradas. A procura não será reiniciada.' : 'A procura pelo profissional será encerrada.'}
              confirmLabel={isAssigned ? 'Cancelar atendimento' : 'Cancelar pedido'}
              cancelLabel="Manter solicitação"
              destructive busy={cancelling} busyLabel="Cancelando…" disabled={!canCancel}
              error={cancellationError}
              returnFocusTo={canCancel ? cancelOrderTrigger : backToHome}
              onCancel={() => setConfirmCancellation(false)}
              onConfirm={() => void cancelRequest()}
            />
            <div className="flex flex-col flex-wrap gap-2 sm:flex-row">
              <Button asChild>
                <Link to={`/cliente/pedidos/${encodeURIComponent(confirmed.requestId)}`}>Acompanhar pedido</Link>
              </Button>
              <Button asChild variant="outline">
                <Link ref={backToHome} to="/cliente">Voltar ao início</Link>
              </Button>
              {isOpen && requestDetails && !fromCache ? (
                <Button type="button" variant="outline" onClick={beginEdit}>
                  Editar solicitação
                </Button>
              ) : null}
              {canCancel ? (
                <Button ref={cancelOrderTrigger} type="button" variant="ghost" onClick={() => { setCancellationError(''); setConfirmCancellation(true) }}>
                  Cancelar solicitação
                </Button>
              ) : null}
            </div>
            <ClientServiceReports requestId={confirmed.requestId} />
          </CardContent>
        </Card>
      </ClientLayout>
    )
  }

  return (
    <ClientLayout
      pageTitle="Solicitar serviço"
      heading={{
        title: editingRequest ? 'Editar solicitação' : 'Solicitar serviço',
        description: editingRequest ? 'Ao salvar, uma nova rodada de procura substituirá a rodada atual.' : 'Informe o serviço, o local e o período. Revise os dados antes de enviar.',
      }}
      activeNavigationHref="/cliente/solicitar"
      contextSwitcher={<ModeSwitcher />}
    >
      <div className="mx-auto max-w-6xl">
        <div className="mb-6">
          {editingRequest ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="-ml-3"
              disabled={submitting}
              onClick={() => {
                setConfirmed(requestDetails?.request ?? editingRequest)
                setEditingRequest(null)
                setSubmitError('')
              }}
            >
              <ArrowLeft aria-hidden="true" /> Voltar ao pedido
            </Button>
          ) : (
            <Button variant="ghost" size="sm" asChild className="-ml-3">
              <Link to="/cliente"><ArrowLeft aria-hidden="true" /> Voltar ao início</Link>
            </Button>
          )}
        </div>

        {editingRequest && editingRequest.status !== 'OPEN' ? (
          <Alert variant="warning" className="mb-6">
            <CircleAlert aria-hidden="true" />
            <AlertTitle>O pedido mudou enquanto você editava</AlertTitle>
            <AlertDescription>
              Seus campos foram preservados, mas esta versão não pode mais ser salva. Volte ao pedido para ver o estado atual.
            </AlertDescription>
          </Alert>
        ) : null}

        {!clientProfileReadiness?.isComplete ? (
          <Alert variant="warning" className="mb-6">
            <CircleAlert aria-hidden="true" />
            <AlertTitle>Seu perfil precisa estar pronto</AlertTitle>
            <AlertDescription>
              <p>Revise seu nome antes de enviar. Telefone e foto continuam opcionais.</p>
              <Button asChild variant="outline" size="sm" className="mt-3">
                <Link to="/cliente/perfil">Completar perfil</Link>
              </Button>
            </AlertDescription>
          </Alert>
        ) : null}

        {prefillError ? (
          <Alert variant="warning" className="mb-6">
            <CircleAlert aria-hidden="true" />
            <AlertTitle>Revise o serviço</AlertTitle>
            <AlertDescription>{prefillError}</AlertDescription>
          </Alert>
        ) : null}

        <form onSubmit={submit} noValidate className="@container">
          <ol aria-label="Etapas da solicitação" className="mb-5 grid grid-cols-4 gap-2 sm:gap-4">
            {requestStepNames.map((name, index) => (
              <li key={name} aria-current={index === step ? 'step' : undefined}
                className={cn('min-w-0 border-t-4 pt-2 text-sm font-semibold', index <= step ? 'border-primary' : 'border-border text-muted-foreground')}>
                <span className="sr-only sm:not-sr-only">{name}</span>
              </li>
            ))}
          </ol>
          <p className="mb-3 text-sm font-medium text-muted-foreground">Etapa {step + 1} de {requestStepNames.length}<span className="sm:hidden"> · {requestStepNames[step]}</span></p>
          <div className={cn('grid min-w-0 gap-6', step < 3 && '@min-[52rem]:grid-cols-[minmax(0,1fr)_18rem] @min-[52rem]:items-start')}>
          <div className="grid min-w-0 max-w-3xl gap-4">
          <LazyMotion features={domAnimation}>
          <m.div key={step} ref={stepContent}
            initial={reducedMotion ? false : { opacity: 0.85, y: 4 }}
            animate={{ opacity: 1, y: 0 }} transition={{ duration: reducedMotion ? 0 : 0.18 }}>
            {step === 0 ? <Card>
              <CardHeader>
                <h2 id="request-step-heading" tabIndex={-1} className="text-xl font-bold tracking-tight">Qual serviço você precisa?</h2>
                <CardDescription>Escolha uma única especialidade do catálogo ativo.</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-5">
                {catalogState.status === 'error' ? (
                  <Alert variant="destructive">
                    <CircleAlert aria-hidden="true" />
                    <AlertTitle>Catálogo indisponível</AlertTitle>
                    <AlertDescription>
                      <p>{catalogState.error}</p>
                      <Button type="button" variant="outline" size="sm" className="mt-3" onClick={catalogState.retry}>Tentar novamente</Button>
                    </AlertDescription>
                  </Alert>
                ) : null}
                <div className="grid gap-5 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="request-category">Categoria *</Label>
                    <NativeSelect
                      id="request-category"
                      required
                      value={selectedCategoryId}
                      aria-invalid={Boolean(fieldErrors.category)} aria-describedby={fieldErrors.category ? 'request-error-category' : undefined}
                      disabled={catalogState.status !== 'ready'}
                      onChange={(event) => setDraft((current) => ({ ...current, categoryId: event.target.value, specialtyId: '' }))}
                    >
                      <option value="">Selecione</option>
                      {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                    </NativeSelect>
                    <FieldError id="request-error-category" message={fieldErrors.category} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="request-specialty">Especialidade *</Label>
                    <NativeSelect
                      id="request-specialty"
                      required
                      value={selectedSpecialtyId}
                      aria-invalid={Boolean(fieldErrors.specialty)} aria-describedby={fieldErrors.specialty ? 'request-error-specialty' : undefined}
                      disabled={!selectedCategoryId}
                      onChange={(event) => update('specialtyId', event.target.value)}
                    >
                      <option value="">Selecione</option>
                      {specialties.map((specialty) => <option key={specialty.id} value={specialty.id}>{specialty.name}</option>)}
                    </NativeSelect>
                    <FieldError id="request-error-specialty" message={fieldErrors.specialty} />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="request-description">Descreva o que precisa *</Label>
                  <Textarea
                    id="request-description"
                    required
                    minLength={10}
                    maxLength={1000}
                    value={draft.description}
                    aria-invalid={Boolean(fieldErrors.description)}
                    aria-describedby={fieldErrors.description ? 'request-description-help request-error-description' : 'request-description-help'}
                    placeholder="Ex.: preciso verificar duas tomadas que pararam de funcionar."
                    onChange={(event) => update('description', event.target.value)}
                  />
                  <FieldError id="request-error-description" message={fieldErrors.description} />
                  <p id="request-description-help" className="text-xs leading-5 text-muted-foreground">
                    Descreva somente o trabalho. Não inclua telefone, e-mail,
                    link, CEP, endereço ou instruções de acesso.
                    {' '}{draft.description.length}/1000 caracteres
                  </p>
                </div>
              </CardContent>
            </Card> : null}

            {step === 1 ? <Card>
              <CardHeader>
                <h2 id="request-step-heading" tabIndex={-1} className="text-xl font-bold tracking-tight">Onde será o atendimento?</h2>
                <CardDescription>O endereço fica privado e pertence somente a esta solicitação.</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-5">
                <Alert>
                  <LockKeyhole aria-hidden="true" />
                  <AlertTitle>Endereço protegido</AlertTitle>
                  <AlertDescription>Profissionais não veem endereço nem contato no resumo da oportunidade.</AlertDescription>
                </Alert>
                <div className="space-y-2">
                  <Label htmlFor="request-postal-code">CEP *</Label>
                  <div className="flex min-w-0 flex-col gap-2 sm:flex-row">
                    <Input
                      id="request-postal-code"
                      required
                      inputMode="numeric"
                      autoComplete="postal-code"
                      maxLength={9}
                      value={draft.postalCode}
                      aria-invalid={
                        Boolean(postalCodeError || fieldErrors.postal) ||
                        (Boolean(draft.postalCode) && normalizePostalCode(draft.postalCode).length !== 8)
                      }
                      aria-describedby={fieldErrors.postal ? 'request-postal-code-help request-postal-code-feedback request-error-postal' : 'request-postal-code-help request-postal-code-feedback'}
                      placeholder="00000-000"
                      onChange={(event) => updatePostalCode(event.target.value)}
                      onBlur={() => {
                        const postalCode = normalizePostalCode(draft.postalCode)
                        if (postalCode.length === 8 && postalCodeStatus === 'idle') {
                          void queryPostalCode(postalCode)
                        }
                      }}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      className="sm:shrink-0"
                      disabled={
                        postalCodeStatus === 'loading' ||
                        normalizePostalCode(draft.postalCode).length !== 8
                      }
                      loading={postalCodeStatus === 'loading'}
                      loadingLabel="Consultando CEPâ€¦"
                      onClick={() => void queryPostalCode(
                        draft.postalCode,
                        postalCodeStatus === 'error' || postalCodeStatus === 'not-found',
                      )}
                    >
                      {postalCodeStatus === 'error' || postalCodeStatus === 'not-found'
                        ? <RotateCcw aria-hidden="true" />
                        : null}
                      {postalCodeStatus === 'error' || postalCodeStatus === 'not-found'
                        ? 'Tentar novamente'
                        : 'Consultar CEP'}
                    </Button>
                  </div>
                  <FieldError id="request-error-postal" message={fieldErrors.postal} />
                  <p id="request-postal-code-help" className="text-xs leading-5 text-muted-foreground">
                    Use o CEP para buscar o endereço. Informe o número e o complemento.
                  </p>
                  <div id="request-postal-code-feedback" aria-live="polite">
                    {postalCodeNotice ? (
                      <p className="text-sm text-success">{postalCodeNotice}</p>
                    ) : null}
                    {postalCodeError ? (
                      <p className="text-sm text-destructive">{postalCodeError}</p>
                    ) : null}
                  </div>
                </div>
                <div className="grid gap-5 sm:grid-cols-[8rem_minmax(0,1fr)]">
                  <div className="space-y-2">
                    <Label htmlFor="request-state">UF *</Label>
                    <NativeSelect
                      id="request-state"
                      required
                      value={draft.stateCode}
                      aria-invalid={Boolean(fieldErrors.state)} aria-describedby={fieldErrors.state ? 'request-error-state' : undefined}
                      onChange={(event) => {
                        setDraft((current) => ({ ...current, stateCode: event.target.value, municipality: null }))
                        setSubmitError('')
                      }}
                    >
                      <option value="">UF</option>
                      {BRAZILIAN_STATE_CODES.map((code) => <option key={code} value={code}>{code}</option>)}
                    </NativeSelect>
                    <FieldError id="request-error-state" message={fieldErrors.state} />
                  </div>
                  <div className="min-w-0">
                  <MunicipalityCombobox
                    id="request-city"
                    label="Município"
                    required
                    stateCode={draft.stateCode}
                    selectedMunicipality={draft.municipality}
                    invalid={Boolean(fieldErrors.city)}
                    describedBy={fieldErrors.city ? 'request-error-city' : undefined}
                    onSelect={(municipality) => update('municipality', municipality)}
                    onClear={() => update('municipality', null)}
                  />
                  <FieldError id="request-error-city" message={fieldErrors.city} />
                  </div>
                </div>
                <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_8rem]">
                  <div className="space-y-2"><Label htmlFor="request-street">Logradouro *</Label><Input id="request-street" required maxLength={160} value={draft.street} aria-invalid={Boolean(fieldErrors.street)} aria-describedby={fieldErrors.street ? 'request-error-street' : undefined} onChange={(event) => update('street', event.target.value)} /><FieldError id="request-error-street" message={fieldErrors.street} /></div>
                  <div className="space-y-2"><Label htmlFor="request-number">Número *</Label><Input id="request-number" required maxLength={30} value={draft.number} aria-invalid={Boolean(fieldErrors.number)} aria-describedby={fieldErrors.number ? 'request-error-number' : undefined} onChange={(event) => update('number', event.target.value)} /><FieldError id="request-error-number" message={fieldErrors.number} /></div>
                </div>
                <div className="space-y-2"><Label htmlFor="request-neighborhood">Bairro *</Label><Input id="request-neighborhood" required maxLength={120} value={draft.neighborhood} aria-invalid={Boolean(fieldErrors.neighborhood)} aria-describedby={fieldErrors.neighborhood ? 'request-error-neighborhood' : undefined} onChange={(event) => update('neighborhood', event.target.value)} /><FieldError id="request-error-neighborhood" message={fieldErrors.neighborhood} /></div>
                <div className="space-y-2"><Label htmlFor="request-complement">Complemento <span className="text-muted-foreground">(opcional)</span></Label><Input id="request-complement" maxLength={120} value={draft.complement} aria-invalid={Boolean(fieldErrors.complement)} aria-describedby={fieldErrors.complement ? 'request-error-complement' : undefined} onChange={(event) => update('complement', event.target.value)} /><FieldError id="request-error-complement" message={fieldErrors.complement} /></div>
              </CardContent>
            </Card> : null}

            {step === 2 ? <Card>
              <CardHeader>
                <h2 id="request-step-heading" tabIndex={-1} className="text-xl font-bold tracking-tight">Quando você precisa?</h2>
                <CardDescription>Escolha uma data e um período no horário de São Paulo. O atendimento depende de um aceite.</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-5">
                <div className="max-w-sm space-y-2">
                  <Label htmlFor="request-date">Data *</Label>
                  <CalendarField id="request-date" required min={schedulingBounds.min} max={schedulingBounds.max} value={draft.serviceDate} aria-invalid={Boolean(fieldErrors.date)} aria-describedby={fieldErrors.date ? 'request-error-date' : undefined}
                    disabledDay={(date) => periods.every(([period]) => Boolean(schedulingError(date, period, now)))}
                    onValueChange={updateServiceDate} />
                  <FieldError id="request-error-date" message={fieldErrors.date} />
                </div>
                <fieldset>
                  <legend className="text-sm font-medium">Período *</legend>
                  <RadioGroup value={draft.period} onValueChange={(value) => update('period', value as ServicePeriod)} className="mt-3 grid sm:grid-cols-3" aria-invalid={Boolean(fieldErrors.period)} aria-describedby={fieldErrors.period ? 'request-error-period' : undefined}>
                    {periods.map(([value, definition]) => {
                      const unavailable = !draft.serviceDate || Boolean(schedulingError(draft.serviceDate, value, now))
                      return <Label key={value} htmlFor={`period-${value}`} className="flex min-h-16 items-center gap-3 rounded-md border bg-background p-3 has-[:disabled]:bg-muted has-[:disabled]:text-muted-foreground has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-accent/40">
                        <RadioGroupItem id={`period-${value}`} value={value} disabled={unavailable} />
                        <span><span className="block font-semibold">{definition.label}</span><span className="text-sm text-muted-foreground">{formatServiceHours(value)}{unavailable && draft.serviceDate ? ' · Indisponível' : ''}</span></span>
                      </Label>
                    })}
                  </RadioGroup>
                  <FieldError id="request-error-period" message={fieldErrors.period} />
                  <p className="mt-2 text-xs text-muted-foreground">O envio encerra 30 minutos antes do início do período.</p>
                </fieldset>
              </CardContent>
            </Card> : null}

            {step === 3 ? <Card>
              <CardHeader>
                <h2 id="request-step-heading" tabIndex={-1} className="text-xl font-bold tracking-tight">Revise sua solicitação</h2>
                <CardDescription>Confira os dados antes de {editingRequest ? 'salvar' : 'enviar'}.</CardDescription>
              </CardHeader>
              <CardContent className="divide-y">
                {[
                  { title: 'Serviço', detail: selectedSpecialty?.name, note: draft.description },
                  { title: 'Endereço privado', detail: addressSummary },
                  { title: 'Data e período', detail: formatCalendarDate(draft.serviceDate), note: periodLabel },
                ].map(({ title, detail, note }, index) => (
                  <div key={title} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 py-3 first:pt-0">
                    <div className="min-w-0 flex-1 basis-36">
                      <p className="text-sm font-semibold text-muted-foreground">{title}</p>
                      <p className="mt-1 font-semibold">{detail}</p>
                      {note ? <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{note}</p> : null}
                    </div>
                    <Button type="button" variant="outline" disabled={submitting} onClick={() => {
                      setEditingReview(true)
                      changeStep(index)
                    }} aria-label={`Editar ${title.toLowerCase()}`}>Editar</Button>
                  </div>
                ))}
              </CardContent>
            </Card> : null}
          </m.div>
          </LazyMotion>
          {submitError ? (
            <div ref={submissionFeedback} tabIndex={-1} className="rounded-md">
              <Alert variant="destructive" role="alert">
                <CircleAlert aria-hidden="true" />
                <AlertTitle>{editingRequest ? 'Não foi possível salvar' : 'Não foi possível enviar'}</AlertTitle>
                <AlertDescription>{submitError}</AlertDescription>
              </Alert>
            </div>
          ) : null}
            <div className="flex flex-wrap justify-end gap-2">
              {step > 0 && !editingReview ? <Button type="button" variant="outline" disabled={submitting} onClick={() => changeStep(step - 1)}><ArrowLeft aria-hidden="true" />Voltar</Button> : null}
              <Button type="submit" className="grow sm:grow-0" disabled={submitting || catalogState.status !== 'ready' || (step === 3 && (!clientProfileReadiness?.isComplete || Boolean(editingRequest && editingRequest.status !== 'OPEN')))}>
                {step === 3 ? (submitting ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Send aria-hidden="true" />) : null}
                {step < 3 ? (editingReview ? 'Atualizar revisão' : 'Continuar') : submitting
                    ? editingRequest ? 'Salvando…' : 'Enviando…'
                    : editingRequest ? 'Salvar alterações' : 'Enviar solicitação'}
              </Button>
            </div>
          </div>
          {step < 3 ? <aside aria-label="Resumo da solicitação" className="hidden rounded-lg border bg-card p-5 @min-[52rem]:sticky @min-[52rem]:top-24 @min-[52rem]:block">
            <h2 className="font-bold">Resumo da solicitação</h2>
            <dl className="mt-3 divide-y">
              <div className="py-3"><dt className="text-sm text-muted-foreground">Serviço</dt><dd className="font-medium">{selectedSpecialty?.name ?? 'A definir'}</dd></div>
              <div className="py-3"><dt className="text-sm text-muted-foreground">Endereço privado</dt><dd className="font-medium">{addressSummary}</dd></div>
              <div className="pt-3"><dt className="text-sm text-muted-foreground">Data e período</dt><dd className="font-medium">{draft.serviceDate ? `${formatCalendarDate(draft.serviceDate, 'short')} · ${periodLabel}` : 'A definir'}</dd></div>
            </dl>
          </aside> : null}
          </div>
        </form>
      </div>
    </ClientLayout>
  )
}
