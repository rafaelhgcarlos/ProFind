import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'

import { ImageViewer, type ViewerImage } from './image-viewer'
import { imageKitDisplayUrl } from '../../utils/imagekit-display-url'

const images: ViewerImage[] = [
  {
    url: 'https://ik.imagekit.io/example/avatar.webp',
    alt: 'Foto profissional de Ana',
    label: 'Foto de perfil',
  },
  {
    url: 'https://images.example/work.webp',
    alt: 'Instalação elétrica concluída',
    label: 'Portfólio 1',
  },
]

function ViewerHarness() {
  const [index, setIndex] = useState<number | null>(null)
  const [returnFocusTo, setReturnFocusTo] = useState<HTMLButtonElement | null>(null)
  return (
    <>
      <button
        ref={setReturnFocusTo}
        type="button"
        onClick={() => setIndex(0)}
      >Abrir foto</button>
      <ImageViewer
        images={images}
        index={index}
        returnFocusTo={returnFocusTo}
        onIndexChange={setIndex}
      />
    </>
  )
}

describe('ImageViewer', () => {
  it('aplica transformação de exibição somente em URLs ImageKit', () => {
    expect(imageKitDisplayUrl(images[0].url, 1920)).toContain('tr=w-1920%2Cq-85%2Cf-auto')
    expect(imageKitDisplayUrl(images[1].url, 1920)).toBe(images[1].url)
  })

  it('navega por teclado e pelas miniaturas, preservando os textos alternativos', async () => {
    render(<ViewerHarness />)
    fireEvent.click(screen.getByRole('button', { name: 'Abrir foto' }))

    const viewer = await screen.findByRole('dialog', { name: 'Visualizador de imagens' })
    expect(screen.getByText('1 de 2')).toBeInTheDocument()
    expect(screen.getByAltText('Foto profissional de Ana')).toHaveAttribute('src', imageKitDisplayUrl(images[0].url, 1920))

    fireEvent.click(screen.getByRole('button', { name: 'Próxima imagem' }))
    expect(await screen.findByText('2 de 2')).toBeVisible()
    expect(screen.getByAltText('Instalação elétrica concluída')).toHaveAttribute('src', images[1].url)
    fireEvent.keyDown(screen.getByRole('button', { name: 'Imagem anterior' }), { key: 'ArrowLeft' })
    expect(await screen.findByText('1 de 2')).toBeInTheDocument()
    const thumbnails = within(viewer).getByRole('navigation', { name: 'Miniaturas' })
    fireEvent.click(within(thumbnails).getByRole('button', { name: '2 de 2' }))
    expect(await screen.findByText('2 de 2')).toBeInTheDocument()
    expect(viewer).toBeInTheDocument()
  })

  it('mostra erro de carregamento e fecha por Esc devolvendo o foco', async () => {
    render(<ViewerHarness />)
    const trigger = screen.getByRole('button', { name: 'Abrir foto' })
    fireEvent.click(trigger)
    fireEvent.error(await screen.findByAltText('Foto profissional de Ana'))
    expect(screen.getByRole('alert')).toHaveTextContent('Não foi possível carregar esta imagem.')
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await waitFor(() => expect(trigger).toHaveFocus())
  })
})
