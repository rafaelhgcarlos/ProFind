import { CalendarDays, CircleAlert, ClipboardList } from 'lucide-react'
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'

import { PageHeader } from '../src/components/layout/PageHeader'
import { Alert, AlertDescription, AlertTitle } from '../src/components/ui/alert'
import { Badge } from '../src/components/ui/badge'
import { Button } from '../src/components/ui/button'
import { CalendarField } from '../src/components/ui/calendar-field'
import { Card, CardContent, CardHeader, CardTitle } from '../src/components/ui/card'
import { ConfirmationDialog } from '../src/components/ui/confirmation-dialog'
import { EmptyState } from '../src/components/ui/empty-state'
import { Input } from '../src/components/ui/input'
import { Label } from '../src/components/ui/label'
import { Skeleton } from '../src/components/ui/skeleton'

const meta = { title: 'ProFind/Componentes centrais' } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

export const ActionsAndFields: Story = {
  name: 'Ações e campos',
  render: () => <div className="max-w-lg space-y-5">
    <PageHeader title="Solicitar serviço" description="Informe o serviço e o local do atendimento." />
    <div className="flex flex-wrap gap-2">
      <Button>Continuar</Button>
      <Button variant="outline">Voltar</Button>
      <Button loading loadingLabel="Salvando">Salvar</Button>
      <Button disabled>Enviar</Button>
    </div>
    <div className="space-y-2">
      <Label htmlFor="demo-postal">CEP</Label>
      <Input id="demo-postal" defaultValue="13083" aria-invalid="true" aria-describedby="demo-postal-error" />
      <p id="demo-postal-error" className="text-sm text-destructive">Informe os oito dígitos do CEP.</p>
    </div>
  </div>,
}

export const Feedback: Story = {
  name: 'Carregamento, vazio, erro e sucesso',
  render: () => <div className="max-w-2xl space-y-4">
    <div className="flex flex-wrap gap-2">
      <Badge variant="info">Em atendimento</Badge><Badge variant="success">Confirmado</Badge>
      <Badge variant="warning">Prazo encerrado</Badge><Badge variant="destructive">Cancelado</Badge>
    </div>
    <Card><CardHeader><CardTitle>Pedidos recentes</CardTitle></CardHeader><CardContent><Skeleton className="h-20" /></CardContent></Card>
    <Card><EmptyState icon={<ClipboardList aria-hidden="true" />} title="Nenhum pedido ainda" description="Quando você solicitar um serviço, ele aparecerá aqui." action={<Button>Solicitar serviço</Button>} /></Card>
    <Alert variant="destructive"><CircleAlert aria-hidden="true" /><AlertTitle>Falha ao carregar pedidos</AlertTitle><AlertDescription>Tente novamente em instantes.</AlertDescription></Alert>
    <Alert variant="success"><CalendarDays aria-hidden="true" /><AlertTitle>Disponibilidade salva</AlertTitle><AlertDescription>Sua agenda já foi atualizada.</AlertDescription></Alert>
  </div>,
}

function DateAndDialog() {
  const [date, setDate] = useState('2026-12-02')
  const [open, setOpen] = useState(false)
  const [trigger, setTrigger] = useState<HTMLButtonElement | null>(null)
  return <div className="max-w-sm space-y-4">
    <Label htmlFor="demo-date">Data de atendimento</Label>
    <CalendarField id="demo-date" value={date} min="2026-11-29" max="2027-02-27" onValueChange={setDate} />
    <Button ref={setTrigger} variant="outline" onClick={() => setOpen(true)}>Cancelar solicitação</Button>
    <ConfirmationDialog open={open} title="Cancelar a solicitação?" description="A procura por um profissional será encerrada."
      confirmLabel="Cancelar pedido" cancelLabel="Manter pedido" destructive
      onCancel={() => setOpen(false)} onConfirm={() => setOpen(false)} returnFocusTo={{ current: trigger }} />
  </div>
}

export const Overlays: Story = { name: 'Calendário e confirmação', render: () => <DateAndDialog /> }
