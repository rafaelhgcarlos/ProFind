import { AlertCircle, ChevronLeft, ChevronRight, Maximize, Minimize, X, ZoomIn, ZoomOut } from 'lucide-react'
import { useMemo, useState } from 'react'
import Lightbox, { useMotionPreference } from 'yet-another-react-lightbox'
import Fullscreen from 'yet-another-react-lightbox/plugins/fullscreen'
import Thumbnails from 'yet-another-react-lightbox/plugins/thumbnails'
import Zoom from 'yet-another-react-lightbox/plugins/zoom'
import 'yet-another-react-lightbox/styles.css'
import 'yet-another-react-lightbox/plugins/thumbnails.css'

import { imageKitDisplayUrl } from '../../utils/imagekit-display-url'
import { Button } from './button'
import type { ImageViewerProps } from './image-viewer'
import './portfolio-lightbox.css'

export default function PortfolioLightbox({ images, index, returnFocusTo, onIndexChange }: ImageViewerProps & { index: number }) {
  const [attempt, setAttempt] = useState(0)
  const reducedMotion = useMotionPreference()
  const slides = useMemo(() => images.map(({ url, alt }) => ({
    src: imageKitDisplayUrl(url, 1920),
    thumbnail: imageKitDisplayUrl(url, 240),
    alt,
  })), [images])

  return <Lightbox
    key={attempt}
    open
    index={index}
    slides={slides}
    className="portfolio-lightbox"
    close={() => {
      onIndexChange(null)
      requestAnimationFrame(() => { if (returnFocusTo?.isConnected) returnFocusTo.focus() })
    }}
    on={{ view: ({ index: current }) => { if (current !== index) onIndexChange(current) } }}
    plugins={images.length > 1 ? [Zoom, Fullscreen, Thumbnails] : [Zoom, Fullscreen]}
    carousel={{ preload: 1, finite: true, imageFit: 'contain', padding: '8%' }}
    controller={{ closeOnBackdropClick: true }}
    animation={{ fade: reducedMotion ? 0 : 180, swipe: reducedMotion ? 0 : 200, navigation: reducedMotion ? 0 : 180, zoom: reducedMotion ? 0 : 180 }}
    zoom={{ zoomInMultiplier: 1.5, maxZoomPixelRatio: 2, doubleClickMaxStops: 2 }}
    thumbnails={{ width: 52, height: 44, gap: 6, borderRadius: 8, vignette: false }}
    labels={{
      Lightbox: 'Visualizador de imagens', Close: 'Fechar', Previous: 'Imagem anterior', Next: 'Próxima imagem',
      'Zoom in': 'Ampliar', 'Zoom out': 'Reduzir', 'Enter Fullscreen': 'Tela cheia', 'Exit Fullscreen': 'Sair da tela cheia',
      Thumbnails: 'Miniaturas', Slide: 'Imagem', Carousel: 'Carrossel', 'Photo gallery': 'Galeria de fotos',
      '{index} of {total}': '{index} de {total}',
    }}
    render={{
      iconClose: () => <X aria-hidden="true" />,
      iconPrev: () => <ChevronLeft aria-hidden="true" />,
      iconNext: () => <ChevronRight aria-hidden="true" />,
      iconZoomIn: () => <ZoomIn aria-hidden="true" />,
      iconZoomOut: () => <ZoomOut aria-hidden="true" />,
      iconEnterFullscreen: () => <Maximize aria-hidden="true" />,
      iconExitFullscreen: () => <Minimize aria-hidden="true" />,
      iconLoading: () => <span role="status">Carregando imagem…</span>,
      iconError: () => <div role="alert" className="grid max-w-[24ch] justify-items-center gap-3 text-center text-sm">
        <AlertCircle aria-hidden="true" /> <p>Não foi possível carregar esta imagem.</p>
        <Button type="button" variant="outline" onClick={(event) => {
          event.stopPropagation()
          setAttempt((value) => value + 1)
        }}>Tentar novamente</Button>
      </div>,
      thumbnail: ({ slide }) => <img src={slide.thumbnail} alt="" loading="lazy" className="size-full object-cover" />,
      controls: () => <p className="portfolio-lightbox-caption" aria-live="polite">
        <strong>{images[index]?.label}</strong><span>{index + 1} de {images.length}</span>
      </p>,
    }}
  />
}
