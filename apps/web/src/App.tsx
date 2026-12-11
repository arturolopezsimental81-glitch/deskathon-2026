import { Notice, TopBar } from '@zene/ui'
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { LangSwitch } from './components/LangSwitch.tsx'
import { createApi } from './lib/api.ts'
import { useLang } from './lib/i18n.ts'
import { CREATE_PATH, parseRoute, type Route } from './lib/route.ts'
import { Editor } from './screens/Editor.tsx'
import { Home } from './screens/Home.tsx'
import { Landing } from './screens/Landing.tsx'
import { PublicScene } from './screens/PublicScene.tsx'

// model-viewer is heavy: only the AR page loads it.
const ArScene = lazy(() => import('./screens/ArScene.tsx'))

const BUILD_ID = import.meta.env.VITE_BUILD_ID as string

const currentRoute = (): Route => parseRoute(window.location.pathname, window.location.search)

// Screens by path. User-facing text in Spanish or English (RF-UX-12).
export default function App() {
  const { t } = useLang()
  const api = useMemo(() => createApi(), [])
  const [route, setRoute] = useState<Route>(currentRoute)
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))

  useEffect(() => {
    const onPop = () => setRoute(currentRoute())
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const navigate = useCallback((path: string) => {
    window.history.pushState(null, '', path)
    setRoute(currentRoute())
    window.scrollTo(0, 0)
  }, [])

  const toggleTheme = () => {
    document.documentElement.classList.toggle('dark')
    setDark(document.documentElement.classList.contains('dark'))
  }

  if (route.name === 'editor') return <Editor api={api} id={route.id} editKey={route.key} />
  if (route.name === 'public') return <PublicScene api={api} slug={route.slug} />
  if (route.name === 'landing') return <Landing navigate={navigate} dark={dark} onToggleTheme={toggleTheme} buildId={BUILD_ID} />
  if (route.name === 'ar') {
    return (
      <Suspense fallback={null}>
        <ArScene api={api} slug={route.slug} />
      </Suspense>
    )
  }

  return (
    <div className="grid min-h-dvh grid-rows-[auto_1fr_auto]">
      <TopBar dark={dark} onToggleTheme={toggleTheme} actions={<LangSwitch />} labels={{ theme: t('theme.dark') }} />
      {route.name === 'create' ? (
        <Home key={route.prompt} api={api} navigate={navigate} initialPrompt={route.prompt} />
      ) : (
        <main className="mx-auto grid w-full max-w-xl content-center px-4">
          <Notice title={t('notFound.title')}>
            <a href={CREATE_PATH} className="text-link underline">
              {t('notFound.create')}
            </a>
          </Notice>
        </main>
      )}
      <footer className="px-4 pb-6 text-xs text-muted-foreground md:px-8">{t('app.build', { id: BUILD_ID })}</footer>
    </div>
  )
}
