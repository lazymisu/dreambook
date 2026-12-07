import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { setupPlatform } from './platform'
import { applyAppearance, getSettings } from './settings'
import './styles.css'

setupPlatform()
// Antes del primer render: sin parpadeo de tema.
applyAppearance(getSettings())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
