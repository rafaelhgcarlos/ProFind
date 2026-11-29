import { lazy, Suspense } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './dialog'

const PortfolioLightbox = lazy(() => import('./portfolio-lightbox'))

export interface ViewerImage {
  url: string
  alt: string
  label: string
}

export interface ImageViewerProps {
  images: ViewerImage[]
  index: number | null
  returnFocusTo?: HTMLElement | null
  onIndexChange(index: number | null): void
}

export function ImageViewer({ images, index, returnFocusTo, onIndexChange }: ImageViewerProps) {
  if (index === null || !images.length) return null
  return (
    <Suspense fallback={<Dialog open onOpenChange={(open) => { if (!open) onIndexChange(null) }}>
      <DialogContent onCloseAutoFocus={(event) => {
        if (returnFocusTo?.isConnected) {
          event.preventDefault()
          returnFocusTo.focus()
        }
      }}>
        <DialogTitle>Portfólio</DialogTitle>
        <DialogDescription role="status">Carregando visualizador…</DialogDescription>
      </DialogContent>
    </Dialog>}>
      <PortfolioLightbox images={images} index={Math.min(Math.max(index, 0), images.length - 1)} returnFocusTo={returnFocusTo} onIndexChange={onIndexChange} />
    </Suspense>
  )
}
