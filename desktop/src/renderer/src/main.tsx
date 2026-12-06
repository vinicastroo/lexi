import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/app.css'

// Placeholder: the ui-kit agent replaces this with the real bootstrap
// (runtime config, QueryClient, i18n, router).
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <main className="grid h-full place-items-center bg-bg font-display text-hero text-fg">Lexi</main>
  </StrictMode>,
)
