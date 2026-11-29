import { flexRender, getCoreRowModel, useReactTable, type ColumnDef } from '@tanstack/react-table'
import { Columns3 } from 'lucide-react'

import { cn } from '../../../utils/cn'

interface AdminResultsTableProps<T> {
  label: string
  items: T[]
  columns: ColumnDef<T>[]
  getRowId(item: T): string
  chooseColumns?: boolean
}

export function AdminResultsTable<T>({ label, items, columns, getRowId, chooseColumns }: AdminResultsTableProps<T>) {
  // TanStack owns the row and visibility models. Filtering, ordering and cursors belong to the query.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: items,
    columns,
    getRowId,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    manualSorting: true,
    manualFiltering: true,
  })

  return (
    <section aria-label={`Resultados de ${label.toLowerCase()}`} className="@container min-w-0">
      {chooseColumns ? <details className="mb-3 w-fit rounded-md border bg-card px-3">
        <summary className="min-h-11 cursor-pointer rounded-sm py-2.5 text-sm font-semibold">
          <Columns3 aria-hidden="true" className="mr-2 inline size-4" />Colunas
        </summary>
        <fieldset className="pb-2">
          <legend className="sr-only">Colunas visíveis</legend>
          {table.getAllLeafColumns().filter((column) => column.getCanHide()).map((column) => (
            <label key={column.id} className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
              <input type="checkbox" checked={column.getIsVisible()} onChange={column.getToggleVisibilityHandler()} className="size-4 accent-primary" />
              {String(column.columnDef.header)}
            </label>
          ))}
        </fieldset>
      </details> : null}
      <table role="table" aria-label={label} className="block w-full text-left text-sm @min-[42rem]:table @min-[42rem]:table-fixed @min-[42rem]:border-separate @min-[42rem]:border-spacing-0 @min-[42rem]:rounded-lg @min-[42rem]:border @min-[42rem]:bg-card">
        <thead role="rowgroup" className="hidden @min-[42rem]:table-header-group">
          {table.getHeaderGroups().map((group) => <tr key={group.id} role="row">
            {group.headers.map((header) => (
              <th key={header.id} role="columnheader" scope="col" className="sticky top-[var(--app-header-height)] z-10 border-b bg-muted px-3 py-3 font-semibold text-foreground first:rounded-tl-lg last:rounded-tr-lg">
                {flexRender(header.column.columnDef.header, header.getContext())}
              </th>
            ))}
          </tr>)}
        </thead>
        <tbody role="rowgroup" className="grid gap-3 @min-[42rem]:table-row-group">
          {table.getRowModel().rows.map((row) => (
            <tr key={row.id} role="row" className="grid min-w-0 grid-cols-2 gap-3 rounded-lg border bg-card p-4 wrap-anywhere @min-[42rem]:table-row @min-[42rem]:rounded-none @min-[42rem]:border-0 @min-[42rem]:bg-transparent @min-[42rem]:p-0 @min-[42rem]:not-last:[&>td]:border-b @min-[42rem]:hover:bg-muted/40">
              {row.getVisibleCells().map((cell, index) => (
                <td key={cell.id} role="cell" className={cn('min-w-0 @min-[42rem]:px-3 @min-[42rem]:py-3 @min-[42rem]:align-top', (index === 0 || cell.column.id === 'action') && 'col-span-full')}>
                  {index > 0 && cell.column.id !== 'action' ? <span className="block text-sm text-muted-foreground @min-[42rem]:hidden">{String(cell.column.columnDef.header)}</span> : null}
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
