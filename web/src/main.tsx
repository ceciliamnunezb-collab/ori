import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router'
import { SesionProvider } from './sesion/SesionProvider'
import { router } from './rutas'
import { mantenerCampoVisible } from './componentes/campoVisible'
// Tipografías instaladas con la app (no dependen de Google Fonts):
// Cormorant Garamond para titulares, Jost para textos e interfaz
import '@fontsource/cormorant-garamond/400.css'
import '@fontsource/cormorant-garamond/500.css'
import '@fontsource/cormorant-garamond/500-italic.css'
import '@fontsource/jost/300.css'
import '@fontsource/jost/400.css'
import '@fontsource/jost/500.css'
import './index.css'

mantenerCampoVisible()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SesionProvider>
      <RouterProvider router={router} />
    </SesionProvider>
  </StrictMode>,
)
