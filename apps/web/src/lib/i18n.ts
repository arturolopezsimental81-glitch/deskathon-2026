// Interface language (RF-UX-12): Spanish or English, our own dictionary, no library.
// The browser decides unless the person picked a language with the ES / EN switch (saved in
// localStorage under `zene:lang`). Anything that is neither Spanish nor English falls back to English.
// Plurals are simple: `one` when the count is 1 under Intl.PluralRules, `other` otherwise.

import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export type Lang = 'es' | 'en'
export const LANGS: readonly Lang[] = ['es', 'en']
export const LANG_STORAGE_KEY = 'zene:lang'

type Plural = { one: string; other: string }
type Message = string | Plural
export type Vars = Record<string, string | number>

const isLang = (v: unknown): v is Lang => v === 'es' || v === 'en'

/** Saved choice first, then the first browser language whose primary tag is es or en, else English. */
export function detectLang(languages: readonly string[], saved: string | null): Lang {
  if (isLang(saved)) return saved
  for (const tag of languages) {
    const primary = tag.toLowerCase().split(/[-_]/)[0]
    if (isLang(primary)) return primary
  }
  return 'en'
}

const es = {
  'lang.label': 'Idioma',
  'lang.es': 'Español',
  'lang.en': 'English',
  'theme.dark': 'Modo oscuro',
  'app.build': 'Huella del código: {id}',
  'app.home': 'Ir al inicio',
  'notFound.title': 'Esta página no existe',
  'notFound.back': 'Volver al inicio',

  'home.title.before': 'describe un lugar. compártelo en ',
  'home.title.accent': '3d',
  'home.subtitle': 'Una frase basta. Te damos un enlace que se recorre en el celular.',
  'home.examples': 'O empieza con un ejemplo y cámbialo a tu gusto:',
  'home.example.maya.label': 'Templo maya',
  'home.example.maya.prompt': 'Un templo maya con su plaza y un altar al centro, para la clase de historia.',
  'home.example.castle.label': 'Castillo de cuento',
  'home.example.castle.prompt': 'Un castillo de cuento con torres, un patio y una fuente.',
  'home.example.museum.label': 'Cuarto de museo',
  'home.example.museum.prompt': 'Un cuarto de museo con vitrinas, una escultura al centro y bancas.',

  'prompt.label': 'Tu pedido',
  'prompt.placeholder': 'Describe un lugar: un templo maya con su plaza, un castillo de cuento…',
  'prompt.send': 'Crear escena',
  'prompt.dictate': 'Dictar',
  'prompt.stopDictation': 'Detener el dictado',
  'prompt.sending': 'Enviando a los agentes…',

  'editor.badLink.title': 'Este enlace no sirve para editar',
  'editor.badLink.body': 'Abre el enlace de edición que recibiste al crear la escena.',
  'editor.working': 'Armando tu escena…',
  'editor.version': 'Versión {version}',
  'editor.keepLink.title': 'Guarda este enlace',
  'editor.keepLink.body': 'Es el único para editar tu escena. El de compartir no deja hacer cambios.',
  'editor.loadError': 'No pudimos leer tu escena',
  'editor.rejection': 'El Revisor encontró un problema, corrigiendo…',
  'editor.failed.title': 'No pudimos terminar la escena',
  'editor.failed.body': 'Intenta de nuevo con otro mensaje o cambia el pedido.',
  'editor.versionReady': 'Versión {version} lista. El enlace no cambia.',
  'editor.readyNoLink.title': 'Tu escena está lista',
  'editor.readyNoLink.body': 'Abre el enlace para compartir que recibiste al crearla.',
  'editor.hint': 'Puedes pedir cambios: «agrega árboles alrededor de la plaza».',
  'editor.prompt.label': 'Pide un cambio',
  'editor.prompt.waiting': 'Esperando a que termine esta versión…',
  'editor.prompt.placeholder': 'Pide un cambio: «mueve el altar al centro»',
  'editor.prompt.send': 'Pedir cambio',
  'editor.viewAr': 'Ver en AR',
  'editor.share': 'Compartir',
  'editor.exportName': 'escena',

  'share.title': 'Comparte tu escena',
  'share.anyone': 'Cualquiera con el enlace puede verla.',
  'share.link': 'Enlace',
  'share.copy': 'Copiar enlace',
  'share.copied': 'Copiado',
  'share.linkCopied': 'Enlace copiado',
  'share.qr': 'Código QR de {url}',
  'share.scan': 'Escanéalo con tu celular',
  'share.scanHint': 'Ábrela en el celular y ponla sobre la mesa con realidad aumentada, o descarga el modelo para Blender o Godot.',
  'share.walk': 'Recorrer aquí',
  'share.viewAr': 'Ver en AR',
  'share.noAr': 'Sin soporte AR',
  'share.export': 'Exportar .glb',
  'share.exporting': 'Exportando…',

  'progress.steps.request': 'Pedido',
  'progress.steps.plan': 'Plan',
  'progress.steps.models': 'Modelos',
  'progress.steps.review': 'Revisión',
  'progress.steps.ready': 'Lista',
  'progress.step': 'Paso {step} de {total} · {name}',
  'progress.list': 'Pasos de la generación',

  'agent.planner': 'Planificador',
  'agent.finder': 'Buscador',
  'agent.builder': 'Constructor',
  'agent.reviewer': 'Revisor',
  'timeline.label': 'Lo que hicieron los agentes',
  'timeline.rejected': 'Rechazo',
  'timeline.corrected': 'Corrección',

  'timeline.search': { one: 'Busqué {count} pieza en el catálogo.', other: 'Busqué {count} piezas en el catálogo.' },
  'timeline.search.none': 'Busqué las piezas en el catálogo.',
  'timeline.search.missing': { one: '{count} no está y saldrá como caja.', other: '{count} no están y saldrán como caja.' },
  'timeline.check.what': { one: 'Revisé {count} objeto', other: 'Revisé {count} objetos' },
  'timeline.check.what.none': 'Revisé la escena',
  'timeline.check.ok': '{what}, sin problemas.',
  'timeline.check.left': { one: '{what}: {count} problema quedó sin resolver.', other: '{what}: {count} problemas quedaron sin resolver.' },
  'timeline.stopped.turns': 'Me detuve por el tope de intentos.',
  'timeline.stopped.cost': 'Me detuve por el tope de costo.',
  'timeline.build': { one: 'Armé la escena con {count} objeto.', other: 'Armé la escena con {count} objetos.' },
  'timeline.build.none': 'Armé la escena.',
  'timeline.build.missing': { one: '{count} salió como caja.', other: '{count} salieron como caja.' },
  'timeline.edit': 'Preparé los cambios que pediste.',
  'timeline.plan': { one: 'Planeé la escena con {count} objeto.', other: 'Planeé la escena con {count} objetos.' },
  'timeline.plan.none': 'Planeé la escena y elegí las piezas.',
  'timeline.reject': { one: 'Rechacé el acomodo: {count} problema{types}.', other: 'Rechacé el acomodo: {count} problemas{types}.' },
  'timeline.reject.none': 'Encontré un problema en el acomodo y lo mandé a corregir.',
  'timeline.fix': { one: 'Corregí {count} problema.', other: 'Corregí {count} problemas.' },
  'timeline.fix.none': 'Corregí lo que marcó el Revisor.',
  'timeline.fix.left': { one: 'Queda {count}.', other: 'Quedan {count}.' },
  'timeline.fix.moved': 'Reacomodé las piezas.',
  'timeline.fix.movedLeft': { one: 'Reacomodé las piezas. Queda {count} problema.', other: 'Reacomodé las piezas. Quedan {count} problemas.' },
  'timeline.image': 'Revisé cómo se ve la escena.',
  'timeline.done': { one: 'Tu escena está lista: {count} objeto.', other: 'Tu escena está lista: {count} objetos.' },
  'timeline.done.none': 'Tu escena está lista.',
  'timeline.error': 'No pudimos terminar esta versión.',
  'timeline.other': 'Trabajé en la escena.',
  'timeline.and': 'y',
  'issue.overlap': 'objetos encimados',
  'issue.floating': 'objetos flotando',
  'issue.out_of_bounds': 'objetos fuera del terreno',
  'issue.blocks_entrance': 'la entrada bloqueada',
  'issue.unknown_asset': 'piezas que no están en el catálogo',

  'scene.untitled': 'Escena',
  'scene.notFound': 'No encontramos esta escena',
  'scene.creating.title': 'Se está creando',
  'scene.creating.body': 'Vuelve en un minuto.',
  'scene.viewAr': 'Ver en AR',
  'scene.hint.touch': 'Arrastra para mirar, toca para avanzar',
  'scene.hint.keys': 'WASD o flechas para caminar, arrastra para mirar',
  'viewer.role': 'visor 3D',
  'viewer.label': 'Escena en 3D',
  'viewer.loadError': 'No pudimos cargar la escena en 3D.',

  'ar.alt': 'Escena en 3D: {title}',
  'ar.desktop.title': 'Ábrela en tu celular',
  'ar.desktop.body': 'Escanea el código y toca «Poner en mi mesa» para verla con realidad aumentada.',
  'ar.qr': 'Código QR de esta página',
  'ar.unsupported.title': 'Este celular no tiene realidad aumentada',
  'ar.unsupported.body': 'Puedes girar la escena con el dedo.',
  'ar.opening': 'Abriendo la cámara…',
  'ar.place': 'Poner en mi mesa',

  'error.busy': 'Espera a que termine esta versión para pedir otro cambio.',
  'error.not_found': 'Esta escena no existe o el enlace está incompleto.',
  'error.invalid_key': 'Este enlace ya no sirve para editar. Abre el enlace que guardaste al crearla.',
  'error.not_ready': 'La escena todavía no está lista para cambios.',
  'error.rate_limited': 'Vas muy rápido. Espera un minuto e inténtalo otra vez.',
  'error.invalid_request': 'Revisa lo que escribiste e inténtalo otra vez.',
  'error.too_large': 'El archivo es demasiado grande.',
  'error.unavailable': 'Zene no puede guardar escenas en este momento. Inténtalo en unos minutos.',
  'error.internal': 'Algo salió mal de nuestro lado. Inténtalo otra vez en un momento.',
  'error.stale_version': 'La escena cambió. Toma la captura de la versión nueva.',
  'error.invalid_image': 'La captura debe ser una imagen PNG, JPEG o WebP de 3 MB como máximo.',
  'error.network': 'No pudimos conectar con zene. Revisa tu internet e inténtalo de nuevo.',
} satisfies Record<string, Message>

export type MessageKey = keyof typeof es

// Typed against the Spanish keys: a missing or extra key is a type error.
const en: Record<MessageKey, Message> = {
  'lang.label': 'Language',
  'lang.es': 'Español',
  'lang.en': 'English',
  'theme.dark': 'Dark mode',
  'app.build': 'Build: {id}',
  'app.home': 'Go to the home page',
  'notFound.title': 'This page does not exist',
  'notFound.back': 'Back to the home page',

  'home.title.before': 'describe a place. share it in ',
  'home.title.accent': '3d',
  'home.subtitle': 'One sentence is enough. We give you a link you can walk through on your phone.',
  'home.examples': 'Or start with an example and change it as you like:',
  'home.example.maya.label': 'Mayan temple',
  'home.example.maya.prompt': 'A Mayan temple with its plaza and an altar in the middle, for history class.',
  'home.example.castle.label': 'Fairy-tale castle',
  'home.example.castle.prompt': 'A fairy-tale castle with towers, a courtyard and a fountain.',
  'home.example.museum.label': 'Museum room',
  'home.example.museum.prompt': 'A museum room with display cases, a sculpture in the middle and benches.',

  'prompt.label': 'Your request',
  'prompt.placeholder': 'Describe a place: a Mayan temple with its plaza, a fairy-tale castle…',
  'prompt.send': 'Create scene',
  'prompt.dictate': 'Dictate',
  'prompt.stopDictation': 'Stop dictation',
  'prompt.sending': 'Sending to the agents…',

  'editor.badLink.title': 'This link cannot be used to edit',
  'editor.badLink.body': 'Open the edit link you got when you created the scene.',
  'editor.working': 'Building your scene…',
  'editor.version': 'Version {version}',
  'editor.keepLink.title': 'Keep this link',
  'editor.keepLink.body': 'It is the only one that edits your scene. The share link cannot make changes.',
  'editor.loadError': 'We could not read your scene',
  'editor.rejection': 'The Reviewer found a problem, fixing it…',
  'editor.failed.title': 'We could not finish the scene',
  'editor.failed.body': 'Try again with another message or change the request.',
  'editor.versionReady': 'Version {version} is ready. The link stays the same.',
  'editor.readyNoLink.title': 'Your scene is ready',
  'editor.readyNoLink.body': 'Open the share link you got when you created it.',
  'editor.hint': 'You can ask for changes: “add trees around the plaza”.',
  'editor.prompt.label': 'Ask for a change',
  'editor.prompt.waiting': 'Waiting for this version to finish…',
  'editor.prompt.placeholder': 'Ask for a change: “move the altar to the middle”',
  'editor.prompt.send': 'Ask for change',
  'editor.viewAr': 'View in AR',
  'editor.share': 'Share',
  'editor.exportName': 'scene',

  'share.title': 'Share your scene',
  'share.anyone': 'Anyone with the link can see it.',
  'share.link': 'Link',
  'share.copy': 'Copy link',
  'share.copied': 'Copied',
  'share.linkCopied': 'Link copied',
  'share.qr': 'QR code for {url}',
  'share.scan': 'Scan it with your phone',
  'share.scanHint': 'Open it on your phone and place it on the table with augmented reality, or download the model for Blender or Godot.',
  'share.walk': 'Walk through here',
  'share.viewAr': 'View in AR',
  'share.noAr': 'No AR support',
  'share.export': 'Export .glb',
  'share.exporting': 'Exporting…',

  'progress.steps.request': 'Request',
  'progress.steps.plan': 'Plan',
  'progress.steps.models': 'Models',
  'progress.steps.review': 'Review',
  'progress.steps.ready': 'Ready',
  'progress.step': 'Step {step} of {total} · {name}',
  'progress.list': 'Generation steps',

  'agent.planner': 'Planner',
  'agent.finder': 'Finder',
  'agent.builder': 'Builder',
  'agent.reviewer': 'Reviewer',
  'timeline.label': 'What the agents did',
  'timeline.rejected': 'Rejected',
  'timeline.corrected': 'Fixed',

  'timeline.search': { one: 'Looked up {count} piece in the catalog.', other: 'Looked up {count} pieces in the catalog.' },
  'timeline.search.none': 'Looked up the pieces in the catalog.',
  'timeline.search.missing': { one: '{count} is missing and will show as a box.', other: '{count} are missing and will show as boxes.' },
  'timeline.check.what': { one: 'Checked {count} object', other: 'Checked {count} objects' },
  'timeline.check.what.none': 'Checked the scene',
  'timeline.check.ok': '{what}, no issues.',
  'timeline.check.left': { one: '{what}: {count} issue left unresolved.', other: '{what}: {count} issues left unresolved.' },
  'timeline.stopped.turns': 'Stopped at the attempt limit.',
  'timeline.stopped.cost': 'Stopped at the cost limit.',
  'timeline.build': { one: 'Built the scene with {count} object.', other: 'Built the scene with {count} objects.' },
  'timeline.build.none': 'Built the scene.',
  'timeline.build.missing': { one: '{count} came out as a box.', other: '{count} came out as boxes.' },
  'timeline.edit': 'Prepared the changes you asked for.',
  'timeline.plan': { one: 'Planned the scene with {count} object.', other: 'Planned the scene with {count} objects.' },
  'timeline.plan.none': 'Planned the scene and chose the pieces.',
  'timeline.reject': { one: 'Rejected the layout: {count} issue{types}.', other: 'Rejected the layout: {count} issues{types}.' },
  'timeline.reject.none': 'Found a problem in the layout and sent it to be fixed.',
  'timeline.fix': { one: 'Fixed {count} issue.', other: 'Fixed {count} issues.' },
  'timeline.fix.none': 'Fixed what the Reviewer flagged.',
  'timeline.fix.left': { one: '{count} left.', other: '{count} left.' },
  'timeline.fix.moved': 'Rearranged the pieces.',
  'timeline.fix.movedLeft': { one: 'Rearranged the pieces. {count} issue left.', other: 'Rearranged the pieces. {count} issues left.' },
  'timeline.image': 'Checked how the scene looks.',
  'timeline.done': { one: 'Your scene is ready: {count} object.', other: 'Your scene is ready: {count} objects.' },
  'timeline.done.none': 'Your scene is ready.',
  'timeline.error': "We couldn't finish this version.",
  'timeline.other': 'Worked on the scene.',
  'timeline.and': 'and',
  'issue.overlap': 'overlapping objects',
  'issue.floating': 'floating objects',
  'issue.out_of_bounds': 'objects outside the ground',
  'issue.blocks_entrance': 'a blocked entrance',
  'issue.unknown_asset': 'pieces that are not in the catalog',

  'scene.untitled': 'Scene',
  'scene.notFound': 'We could not find this scene',
  'scene.creating.title': 'It is being created',
  'scene.creating.body': 'Come back in a minute.',
  'scene.viewAr': 'View in AR',
  'scene.hint.touch': 'Drag to look around, tap to move forward',
  'scene.hint.keys': 'WASD or arrow keys to walk, drag to look around',
  'viewer.role': '3D viewer',
  'viewer.label': '3D scene',
  'viewer.loadError': 'We could not load the 3D scene.',

  'ar.alt': '3D scene: {title}',
  'ar.desktop.title': 'Open it on your phone',
  'ar.desktop.body': 'Scan the code and tap “Place on my table” to see it in augmented reality.',
  'ar.qr': 'QR code for this page',
  'ar.unsupported.title': 'This phone does not support augmented reality',
  'ar.unsupported.body': 'You can turn the scene with your finger.',
  'ar.opening': 'Opening the camera…',
  'ar.place': 'Place on my table',

  'error.busy': 'Wait for this version to finish before asking for another change.',
  'error.not_found': 'This scene does not exist or the link is incomplete.',
  'error.invalid_key': 'This link can no longer be used to edit. Open the link you saved when you created it.',
  'error.not_ready': 'The scene is not ready for changes yet.',
  'error.rate_limited': 'You are going too fast. Wait a minute and try again.',
  'error.invalid_request': 'Check what you wrote and try again.',
  'error.too_large': 'The file is too large.',
  'error.unavailable': 'Zene cannot save scenes right now. Try again in a few minutes.',
  'error.internal': 'Something went wrong on our side. Try again in a moment.',
  'error.stale_version': 'The scene changed. Take the capture of the new version.',
  'error.invalid_image': 'The capture must be a PNG, JPEG or WebP image of 3 MB at most.',
  'error.network': 'We could not reach zene. Check your internet connection and try again.',
}

export const messages: Record<Lang, Record<MessageKey, Message>> = { es, en }

const pluralRules: Record<Lang, Intl.PluralRules> = { es: new Intl.PluralRules('es'), en: new Intl.PluralRules('en') }

/** The text for `key` in `lang`. `{name}` takes `vars.name`; a plural message picks its form by `vars.count`. */
export function translate(lang: Lang, key: MessageKey, vars?: Vars): string {
  const m = messages[lang][key]
  let text: string
  if (typeof m === 'string') text = m
  else {
    const n = Number(vars?.['count'] ?? 0)
    text = pluralRules[lang].select(n) === 'one' ? m.one : m.other
  }
  if (!vars) return text
  return text.replace(/\{(\w+)\}/g, (all, name: string) => (name in vars ? String(vars[name]) : all))
}

export type Translate = (key: MessageKey, vars?: Vars) => string

/** Codes the API (and the client, for `network`) answers with; each has its own message. */
const API_ERRORS = new Set([
  'busy',
  'not_found',
  'invalid_key',
  'not_ready',
  'rate_limited',
  'invalid_request',
  'too_large',
  'unavailable',
  'internal',
  'stale_version',
  'invalid_image',
  'network',
])

/**
 * The text for an API error. The API writes `message` in Spanish, so in Spanish it is shown as is (it
 * can be more precise than the code); in English it is translated by `error`. An unknown code shows
 * `message` as is. The client's own network fallback is translated in both languages.
 */
export interface ApiError {
  error: string
  message: string
}

export function apiErrorText(lang: Lang, r: ApiError): string {
  if (r.error === 'network' || r.message === es['error.network']) return translate(lang, 'error.network')
  if (lang === 'es') return r.message
  return API_ERRORS.has(r.error) ? translate(lang, `error.${r.error}` as MessageKey) : r.message
}

/** The value for `<html lang>`: dictation and screen readers read it. */
export const htmlLang = (lang: Lang) => (lang === 'es' ? 'es-MX' : 'en')

function savedLang(): string | null {
  try {
    return window.localStorage.getItem(LANG_STORAGE_KEY)
  } catch {
    return null
  }
}

function browserLangs(): readonly string[] {
  if (typeof navigator === 'undefined') return []
  if (navigator.languages?.length) return navigator.languages
  return navigator.language ? [navigator.language] : []
}

/** The language the page starts in. */
export const initialLang = (): Lang => detectLang(browserLangs(), savedLang())

export interface LangContextValue {
  lang: Lang
  setLang: (lang: Lang) => void
  t: Translate
}

const fallback: LangContextValue = { lang: 'es', setLang: () => {}, t: (key, vars) => translate('es', key, vars) }
const LangContext = createContext<LangContextValue>(fallback)

export function LangProvider({ children, initial }: { children: ReactNode; initial?: Lang }) {
  const [lang, setLangState] = useState<Lang>(() => initial ?? initialLang())

  useEffect(() => {
    document.documentElement.lang = htmlLang(lang)
  }, [lang])

  const setLang = useCallback((next: Lang) => {
    setLangState(next)
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, next)
    } catch {
      // Private mode or storage blocked: the choice lasts until the page closes.
    }
  }, [])

  const value = useMemo<LangContextValue>(() => ({ lang, setLang, t: (key, vars) => translate(lang, key, vars) }), [lang, setLang])
  return createElement(LangContext.Provider, { value }, children)
}

export const useLang = () => useContext(LangContext)
