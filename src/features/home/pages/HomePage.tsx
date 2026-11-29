import { ArrowRight, Check, CircleAlert, LayoutGrid, LockKeyhole, MapPin, ShieldCheck, Wrench } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

import { AppShell } from '../../../components/layout/AppShell'
import { FeatureCard } from '../../../components/ui/FeatureCard'
import { Alert, AlertDescription, AlertTitle } from '../../../components/ui/alert'
import { Button } from '../../../components/ui/button'
import { EmptyState } from '../../../components/ui/empty-state'
import { Skeleton } from '../../../components/ui/skeleton'
import { useDocumentTitle } from '../../../hooks/useDocumentTitle'
import type { CatalogSpecialty } from '../../../types/catalog'
import { CategoryTile } from '../components/CategoryTile'
import { useCatalog } from '../use-catalog'

const availableSteps = [
  { icon: 'trust' as const, title: 'Crie sua conta', description: 'Cadastre-se para solicitar serviços ou atuar como profissional.' },
  { icon: 'location' as const, title: 'Escolha o serviço', description: 'Abra o catálogo e encontre a especialidade de que precisa.' },
  { icon: 'conversation' as const, title: 'Acompanhe o pedido', description: 'Confira o andamento e veja quem confirmou o atendimento.' },
]

export function HomePage() {
  useDocumentTitle('ProFind — solicite serviços')
  const [service, setService] = useState('')
  const catalogState = useCatalog()
  const specialtiesByCategory = useMemo(() => {
    const grouped = new Map<string, Array<Pick<CatalogSpecialty, 'id' | 'name'>>>()

    for (const specialty of catalogState.catalog?.specialties ?? []) {
      const items = grouped.get(specialty.categoryId) ?? []
      items.push({ id: specialty.id, name: specialty.name })
      grouped.set(specialty.categoryId, items)
    }

    return grouped
  }, [catalogState.catalog])
  return (
    <AppShell navigation={[{ label: 'Como funciona', href: '/#como-funciona' }]} showAccountLinks>
      <section className="border-b bg-card">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 sm:py-14 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,0.7fr)] lg:items-center lg:gap-16 lg:px-8 lg:py-20">
          <div className="min-w-0">
            <h1 className="max-w-[16ch] text-[clamp(2rem,4.6vw,4.4rem)] leading-[1.08] font-extrabold tracking-[-0.05em] text-pretty">
              Solicite o que precisa. <span className="text-primary">O ProFind coordena a procura.</span>
            </h1>
            <p className="mt-5 max-w-[52ch] text-base leading-relaxed text-muted-foreground sm:text-lg">Escolha uma especialidade, informe local, data e período, e acompanhe a procura por um profissional na sua região.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button size="lg" className="w-full sm:w-auto" asChild><Link to="/cliente/solicitar">Solicitar serviço <ArrowRight aria-hidden="true" /></Link></Button>
              <Button size="lg" variant="outline" className="w-full sm:w-auto" asChild><Link to="/#servicos">Explorar serviços</Link></Button>
            </div>
            <Link to="/cadastro" className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-primary underline-offset-4 hover:underline">Sou profissional</Link>
          </div>
          <section aria-labelledby="request-journey" className="rounded-xl border bg-background p-5 sm:p-7">
            <h2 id="request-journey" className="text-xl font-bold tracking-tight">Da solicitação ao atendimento</h2>
            <ol className="mt-3 divide-y">
              {[
                { icon: Wrench, title: 'Escolha o serviço', text: 'Selecione a especialidade e descreva o trabalho.' },
                { icon: MapPin, title: 'Informe onde e quando', text: 'Defina o endereço, a data e o período.' },
                { icon: Check, title: 'Acompanhe a procura', text: 'Veja quando um profissional aceitar o pedido.' },
              ].map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex gap-3 py-4 last:pb-0">
                  <span className="grid size-10 shrink-0 place-items-center rounded-md bg-accent text-primary"><Icon className="size-5" aria-hidden="true" /></span>
                  <div><p className="font-semibold">{title}</p><p className="mt-1 text-sm leading-relaxed text-muted-foreground">{text}</p></div>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </section>

      <section id="servicos" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-2xl"><p className="text-sm font-semibold text-primary">Categorias de serviços</p><h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">Qual serviço faz falta hoje?</h2><p className="mt-3 leading-7 text-muted-foreground">Explore as categorias disponíveis e veja as especialidades oferecidas em cada uma.</p></div>
          <Button asChild variant="outline" className="self-start sm:self-auto"><Link to="/cliente/solicitar">Começar agora <ArrowRight className="size-4" aria-hidden="true" /></Link></Button>
        </div>
        {catalogState.status === 'loading' ? (
          <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4" role="status" aria-label="Carregando categorias">
            {Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-36 rounded-lg" />)}
          </div>
        ) : null}
        {catalogState.status === 'error' ? (
          <Alert variant="destructive" className="mt-8">
            <CircleAlert aria-hidden="true" />
            <AlertTitle>Catálogo indisponível</AlertTitle>
            <AlertDescription>
              <p>{catalogState.error}</p>
              <Button type="button" variant="outline" size="sm" className="mt-4" onClick={catalogState.retry}>Tentar novamente</Button>
            </AlertDescription>
          </Alert>
        ) : null}
        {catalogState.status === 'ready' && catalogState.catalog.categories.length === 0 ? (
          <EmptyState
            className="mt-8"
            icon={<LayoutGrid aria-hidden="true" />}
            title="Nenhuma categoria disponível"
            description="O catálogo está sendo preparado. Tente novamente mais tarde."
          />
        ) : null}
        {catalogState.status === 'ready' && catalogState.catalog.categories.length > 0 ? (
          <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
            {catalogState.catalog.categories.map((category) => (
              <CategoryTile
                key={category.id}
                name={category.name}
                description={specialtiesByCategory.get(category.id)?.map((item) => item.name).join(' · ')}
                icon={Wrench}
                active={service === category.id}
                onSelect={() => {
                  setService(category.id)
                }}
              />
            ))}
          </div>
        ) : null}
        {service ? (
          <Alert className="mt-6" aria-live="polite">
            <CircleAlert aria-hidden="true" />
            <AlertTitle>{catalogState.catalog?.categories.find((category) => category.id === service)?.name} selecionado</AlertTitle>
            <AlertDescription>
              <p>Escolha uma especialidade para continuar:</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {specialtiesByCategory.get(service)?.map((specialty) => (
                  <Button key={specialty.id} asChild variant="outline" size="sm">
                    <Link to={`/cliente/solicitar?specialty=${encodeURIComponent(specialty.id)}`}>
                      {specialty.name}
                    </Link>
                  </Button>
                ))}
              </div>
            </AlertDescription>
          </Alert>
        ) : null}
      </section>

      <section className="border-y bg-card">
        <div className="mx-auto grid min-w-0 max-w-7xl gap-8 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1fr)] lg:items-center lg:gap-20 lg:px-8">
          <div><ShieldCheck className="size-6 text-primary" aria-hidden="true" /><h2 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">Seus dados ficam protegidos.</h2><p className="mt-4 leading-7 text-muted-foreground">O ProFind encaminha o pedido a profissionais compatíveis. O atendimento é confirmado quando um deles aceita.</p></div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="border-t pt-5"><LockKeyhole className="size-6 text-primary" aria-hidden="true" /><h3 className="mt-4 font-bold">Sua conta é privada</h3><p className="mt-2 text-sm leading-6 text-muted-foreground">Seu acesso é protegido; seus dados de contato não viram um perfil público ao se cadastrar.</p></div>
            <div className="border-t pt-5"><MapPin className="size-6 text-primary" aria-hidden="true" /><h3 className="mt-4 font-bold">Endereço por solicitação</h3><p className="mt-2 text-sm leading-6 text-muted-foreground">O local do atendimento pertence ao pedido e não ao perfil público do cliente.</p></div>
          </div>
        </div>
      </section>

      <section id="como-funciona" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
        <div className="max-w-2xl"><p className="text-sm font-semibold text-primary">Como começar</p><h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">Seu primeiro passo já está disponível.</h2><p className="mt-3 leading-7 text-muted-foreground">Uma conta para a jornada de Cliente, Profissional ou ambas.</p></div>
        <div className="mt-9 grid gap-8 sm:grid-cols-3">{availableSteps.map((step) => <FeatureCard key={step.title} {...step} />)}</div>
        <div className="mt-10"><Button size="lg" asChild><Link to="/cadastro">Criar minha conta <ArrowRight aria-hidden="true" /></Link></Button></div>
      </section>
    </AppShell>
  )
}
