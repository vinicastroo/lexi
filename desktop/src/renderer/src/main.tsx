import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import { createAppRouter } from './app/router'
import { initI18n } from './i18n'
import { initApi } from './lib/api'
import { getRuntimeConfig } from './lib/runtime'
import { resolveLanguage } from './lib/theme'
import './styles/app.css'

async function boot() {
  const config = await getRuntimeConfig()
  initApi(config)
  // Saved language arrives with the settings; until then follow the browser.
  const lang = resolveLanguage('system')
  initI18n(lang)
  document.documentElement.lang = lang
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App router={createAppRouter()} />
    </StrictMode>,
  )
}

void boot()
