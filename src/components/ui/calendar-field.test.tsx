import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { expect, it } from 'vitest'

import { CalendarField } from './calendar-field'

function CalendarExample() {
  const [date, setDate] = useState('2026-12-03')
  return <>
    <label htmlFor="test-date">Data</label>
    <CalendarField id="test-date" min="2026-12-02" max="2026-12-06" value={date}
      disabledDay={(day) => day === '2026-12-04'} onValueChange={setDate} />
  </>
}

it('seleciona a data civil em São Paulo, desabilita limites e devolve o foco', async () => {
  const user = userEvent.setup()
  render(<CalendarExample />)
  const trigger = screen.getByRole('button', { name: 'Abrir calendário' })
  await user.click(trigger)
  const dialog = screen.getByRole('dialog', { name: 'Escolher data' })
  await within(dialog).findByRole('grid')
  for (const day of [1, 4, 7]) {
    expect(within(dialog).getByRole('button', { name: new RegExp(`\\b${day} de dezembro`, 'i') })).toBeDisabled()
  }
  await user.click(within(dialog).getByRole('button', { name: /\b2 de dezembro/i }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(screen.getByLabelText('Data')).toHaveValue('2026-12-02')
  expect(trigger).toHaveFocus()
  await user.click(trigger)
  await user.keyboard('{Escape}')
  expect(trigger).toHaveFocus()
})
