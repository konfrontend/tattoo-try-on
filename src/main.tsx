import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Analytics } from '@vercel/analytics/react'
import { SpeedInsights } from '@vercel/speed-insights/react'
import { App } from './interface/App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    {/* Outside a production build both packages load a debug script from va.vercel-scripts.com; production loads same-origin /_vercel/... */}
    {import.meta.env.PROD && (
      <>
        <Analytics />
        <SpeedInsights />
      </>
    )}
  </StrictMode>,
)
