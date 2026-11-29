import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ColumnDef } from '@tanstack/react-table'
import { expect, it } from 'vitest'
import { AdminResultsTable } from './AdminResultsTable'

const items = [{ id: 'z', service: 'Zeladoria', city: 'Campinas' }, { id: 'a', service: 'Alvenaria', city: 'São Paulo' }]
const columns: ColumnDef<(typeof items)[number]>[] = [
  { accessorKey: 'service', header: 'Serviço', enableHiding: false },
  { accessorKey: 'city', header: 'Município' },
]

it('preserva a ordem da consulta e permite ocultar apenas colunas opcionais', async () => {
  const user = userEvent.setup()
  const { rerender } = render(<AdminResultsTable label="Pedidos" items={items} columns={columns} getRowId={(item) => item.id} chooseColumns />)
  const table = screen.getByRole('table', { name: 'Pedidos' })
  expect(within(table).getAllByRole('row')[1]).toHaveTextContent('Zeladoria')
  await user.click(screen.getByText('Colunas'))
  await user.click(screen.getByRole('checkbox', { name: 'Município' }))
  expect(within(table).queryByText('Campinas')).not.toBeInTheDocument()
  expect(within(table).getByText('Zeladoria')).toBeInTheDocument()
  rerender(<AdminResultsTable label="Pedidos" items={[items[1]]} columns={columns} getRowId={(item) => item.id} chooseColumns />)
  expect(within(table).getAllByRole('row')).toHaveLength(2)
  expect(within(table).getByText('Alvenaria')).toBeInTheDocument()
  expect(within(table).queryByText('São Paulo')).not.toBeInTheDocument()
})
