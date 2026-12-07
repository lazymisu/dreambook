import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { initLanguage } from './i18n'
import { setupPlatform } from './platform'
import { applyAppearance, getSettings } from './settings'
import './styles.css'

setupPlatform()
// Antes del primer render: sin parpadeo de tema.
applyAppearance(getSettings())

// El inglés se carga aparte: se espera para no mostrar un instante en español.
void initLanguage()
  .catch(() => {})
  .then(() =>
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <App />
      </StrictMode>,
    ),
  )
