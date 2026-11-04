import { createRoot } from 'react-dom/client'
import '@fontsource-variable/bricolage-grotesque'
import '@fontsource-variable/instrument-sans'
import './estilos.css'
import { App } from './App.jsx'

// Evita que la herramienta se muestre dentro de otro sitio (clickjacking).
if (window.top !== window.self) {
  document.body.textContent = 'Esta herramienta no puede abrirse dentro de otra página.'
} else {
  createRoot(document.getElementById('root')).render(<App />)
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}))
  }
}
