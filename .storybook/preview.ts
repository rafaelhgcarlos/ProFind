import type { Preview } from '@storybook/react-vite'
import '../src/styles/global.css'

const preview: Preview = {
  globalTypes: {
    theme: {
      description: 'Tema do ProFind',
      toolbar: {
        icon: 'circlehollow',
        items: [{ value: 'light', title: 'Claro' }, { value: 'dark', title: 'Escuro' }],
      },
    },
  },
  initialGlobals: { theme: 'light' },
  decorators: [(Story, context) => {
    document.documentElement.classList.toggle('dark', context.globals.theme === 'dark')
    return Story()
  }],
}

export default preview
