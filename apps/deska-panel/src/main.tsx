// Entry of the `zene-scenes` panel. Action handlers go in before ready(): the hidden connector page
// has 15 s to say ready and must answer calls at once. The 3D view only mounts when somebody sees it.

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { deskaHost, getDeska, webHost } from '@zene/host'
import App from './App.tsx'
import { bundledSource, footprints } from './assets.ts'
import { isLang, LANG_KEY, langFromLocale } from './labels.ts'
import { makePicture, qrPicture } from './picture.ts'
import { createPanel, type SavedScene } from './scenes.ts'
import './panel.css'

const deska = getDeska()
const host = deska ? deskaHost(deska) : webHost()

const listeners = new Set<(scene: SavedScene) => void>()
const subscribe = (fn: (scene: SavedScene) => void) => {
  listeners.add(fn)
  return () => void listeners.delete(fn)
}

const panel = createPanel({
  storage: host.storage,
  footprints,
  keepImage: (image) => host.keepImage(image),
  picture: makePicture(footprints, bundledSource),
  qr: qrPicture,
  onSaved: (scene) => listeners.forEach((fn) => fn(scene)),
})

host.onAgentAction((action, input) => panel.handle(action, input))

const init = deska ? await deska.ready() : null

if (!host.hidden) {
  const saved = await host.storage.get<unknown>(LANG_KEY).catch(() => null)
  const initialLang = isLang(saved) ? saved : langFromLocale(init?.locale ?? navigator.language)
  const root = document.getElementById('root')
  if (root) {
    createRoot(root).render(
      <StrictMode>
        <App host={host} panel={panel} initialLang={initialLang} subscribe={subscribe} declined={init?.declined ?? []} />
      </StrictMode>,
    )
  }
}
