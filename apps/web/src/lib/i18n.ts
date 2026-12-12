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
  'notFound.create': 'Crear una escena',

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

  'landing.example.maya.label': 'Templo maya escalonado',
  'landing.example.maya.prompt': 'Un templo maya: una pirámide escalonada de cuatro niveles con su escalinata al frente y un pequeño templo en la cima, una plaza de piedra con un altar, dos estelas y palmeras alrededor',
  'landing.example.castle.label': 'Castillo con patio y fuente',
  'landing.example.castle.prompt': 'Un castillo de cuento con torres, un patio y una fuente',
  'landing.example.museum.label': 'Sala de museo',
  'landing.example.museum.prompt': 'Un cuarto de museo con vitrinas, una escultura al centro y bancas',
  'landing.example.maya.alt': 'Escena real: pirámide maya de cuatro niveles con su plaza y palmeras.',
  'landing.example.castle.alt': 'Escena real: castillo de cuento con torres, patio y fuente.',
  'landing.example.museum.alt': 'Escena real: sala de museo con vitrinas, escultura y bancas.',

  'landing.title.line1': 'describe un lugar.',
  'landing.title.line2': 'compártelo en ',
  'landing.title.accent': '3d',
  'landing.subtitle': 'Si eres docente y mañana tienes que mostrar un lugar que tus alumnos nunca han visto, escribe una frase y recibe un enlace que ellos recorren en el celular.',
  'landing.prompt.label': '¿Qué lugar quieres mostrar?',
  'landing.prompt.placeholder': 'Por ejemplo, un templo maya con su plaza',
  'landing.examples': 'O empieza con un ejemplo',
  'landing.prompt.send': 'Crear escena: abre el creador con lo que escribiste',
  'landing.creator.open': 'Abrir el creador',
  'landing.creator.openShort': 'Crear',
  'landing.creator.direct': '¿Ya sabes qué lugar quieres?',
  'landing.creator.directLink': 'Ve directo al creador',

  'landing.scene.templo.name': 'Templo maya con pirámide escalonada',
  'landing.scene.templo.alt': 'Templo maya en 3D: una pirámide de cuatro niveles con escalinata y un altar en la cima, la plaza con otro altar, dos estelas, una calzada de piedra y palmeras.',
  'landing.scene.castillo.name': 'Castillo de cuento',
  'landing.scene.castillo.alt': 'Castillo de cuento en 3D: cuatro torres, la muralla, un patio con fuente y un camino de piedra.',
  'landing.scene.museo.name': 'Cuarto de museo',
  'landing.scene.museo.alt': 'Cuarto de museo en 3D: una estatua sobre su pedestal, seis vitrinas, dos bancas, un librero y lámparas.',
  'landing.viewer.caption': 'Escena real hecha por zene',
  'landing.viewer.help': 'Usa las flechas para girar.',
  'landing.viewer.loading': 'Cargando la escena',
  'landing.viewer.error.title': 'No pudimos cargar la escena',
  'landing.viewer.error.body': 'Revisa tu conexión y vuelve a elegirla.',
  'landing.viewer.noWebgl': 'Este navegador no muestra 3D. Ves una captura de la escena real.',
  'landing.viewer.say.loading': 'Cargando {name} en el visor.',
  'landing.viewer.say.ready': '{name} listo en el visor. Usa las flechas para girar.',
  'landing.viewer.say.already': '{name} ya está en el visor.',
  'landing.viewer.say.error': 'No pudimos cargar la escena. Revisa tu conexión y vuelve a elegirla.',
  'landing.views.label': 'Vistas de la escena',
  'landing.view.general': 'Vista general',
  'landing.view.piso': 'A ras del piso',
  'landing.view.arriba': 'Desde arriba',
  'landing.bar.label': 'Controles del visor',
  'landing.bar.rotate': 'Girar 45 grados',
  'landing.bar.auto': 'Giro automático',
  'landing.bar.zoomIn': 'Acercar',
  'landing.bar.zoomOut': 'Alejar',
  'landing.bar.reset': 'Restablecer la vista',
  'landing.bar.fullscreen': 'Pantalla completa',
  'landing.bar.say.rotate': 'Giraste la escena 45 grados.',
  'landing.bar.say.autoOn': 'Giro automático encendido.',
  'landing.bar.say.autoOff': 'Giro automático apagado.',
  'landing.bar.say.zoomIn': 'Acercaste la escena.',
  'landing.bar.say.zoomOut': 'Alejaste la escena.',
  'landing.bar.say.reset': 'Vista restablecida.',
  'landing.bar.say.fullOn': 'Pantalla completa. Esc para salir.',
  'landing.bar.say.fullFail': 'La pantalla completa no está disponible aquí.',
  'landing.tour.start': 'Recorrido',
  'landing.tour.stop': 'Detener',
  'landing.tour.chip': '{n} / {total} · {name}',
  'landing.tour.say': 'Punto {n} de {total}: {name}. {text}',
  'landing.tour.stopped': 'Recorrido detenido.',
  'landing.tour.done': 'Recorrido terminado. Vista general.',
  'landing.tour.entrance.name': 'Entrada',
  'landing.tour.entrance.text': 'La calzada de piedra lleva a la plaza.',
  'landing.tour.plaza.name': 'Plaza',
  'landing.tour.plaza.text': 'El altar de la plaza y una estela a cada lado.',
  'landing.tour.stairs.name': 'Escalinata',
  'landing.tour.stairs.text': 'Tres tramos suben de la plaza a la cima.',
  'landing.tour.top.name': 'Cima',
  'landing.tour.top.text': 'El altar de la cima, a 8 m del piso.',
  'landing.tag.pyramid': 'Pirámide',
  'landing.tag.altar': 'Altar',
  'landing.tag.stela': 'Estela',
  'landing.tag.corrected': 'Corregido',

  'landing.how.title': 'Cómo funciona',
  'landing.how.lead': 'De una frase a una escena que tu grupo recorre en el celular.',
  'landing.how.step': 'Paso {n}',
  'landing.how.1.title': 'Describe el lugar',
  'landing.how.1.body': 'Escribe una frase como se la dirías a tus alumnos. Sin menús ni programas que aprender.',
  'landing.how.2.title': 'Dos agentes de IA lo arman y el código lo revisa',
  'landing.how.2.body': 'Claude Sonnet 5.5 elige las piezas y dónde va cada una, el código revisa 5 reglas y Claude Haiku 5.5 corrige lo que falle, en menos de un minuto.',
  'landing.how.3.title': 'Compártelo',
  'landing.how.3.body': 'Recibes un enlace y un QR. También se abre en realidad aumentada o se descarga en .glb.',
  'landing.how.piece.prompt': 'Un templo maya con su plaza, un altar al centro y una estela junto a la escalera',
  'landing.how.piece.enter': 'crea',
  'landing.how.agents.label': 'Los cuatro pasos',
  'landing.how.agents.planner': 'Decido qué objetos van y en qué celda.',
  'landing.how.agents.finder': 'Consigo los modelos del catálogo.',
  'landing.how.agents.builder': 'Acomodo las piezas y publico.',
  'landing.how.agents.reviewer': 'Reviso que nada choque ni flote.',
  'landing.how.out.label': 'Formas de compartir',
  'landing.how.out.link': 'Enlace',
  'landing.how.out.qr': 'QR',
  'landing.how.out.ar': 'Realidad aumentada',

  'landing.ex.title': 'Empieza con un ejemplo',
  'landing.ex.lead': 'Toca uno y su frase llega a la caja de arriba. Cámbiala como quieras antes de crear la escena. «Ver en 3D» abre arriba la escena real que hizo zene.',
  'landing.ex.use': 'Usar este ejemplo',
  'landing.ex.view3d': 'Ver en 3D',
  'landing.ex.say.used': 'Ejemplo listo en la caja. Revisa el texto y crea la escena.',

  'landing.trust.title': 'Lo revisan antes de dártelo',
  'landing.trust.lead': 'Un agente revisa el trabajo de los otros. Si algo flota o choca, lo rechaza y se corrige antes de que te llegue el enlace.',
  'landing.trust.list': 'Así revisan los agentes una escena',
  'landing.trust.plan': 'Planeé el templo: 45 piezas en una plaza de 20 × 22 celdas.',
  'landing.trust.reject': 'Rechacé 2 piezas encimadas.',
  'landing.trust.fix': 'Moví las 2 piezas a celdas libres.',
  'landing.trust.done': 'Aprobé la escena: nada encimado ni flotando.',
  'landing.trust.replay': 'Ver otra vez',
  'landing.trust.fact.models': '97 modelos 3D con licencia libre (CC0).',
  'landing.trust.fact.rules': 'El código revisa 5 reglas: nada encimado, nada flotando, nada fuera de la plaza, nada tapando la entrada, solo piezas que existen.',
  'landing.trust.fact.cost': 'Entre 1 y 4 centavos de dólar por escena, con tope de 25 centavos.',

  'landing.table.title': 'Ponlo en tu mesa',
  'landing.table.lead': 'Con la cámara del celular el templo aparece sobre tu mesa, de {w} × {d} cm. Tus alumnos le dan la vuelta caminando y se asoman a la escalinata.',
  'landing.table.sim': 'Simulación. En tu celular se abre la cámara de verdad.',
  'landing.table.role': 'simulación de realidad aumentada',
  'landing.table.label': 'Simulación: el templo sobre una mesa',
  'landing.table.alt': 'Templo maya a escala de mesa, sobre la superficie.',
  'landing.table.hint.search': 'Mueve el celular para encontrar la mesa',
  'landing.table.hint.found': 'Encontramos la mesa. Toca Colocar.',
  'landing.table.hint.placed': 'Arrastra para girarlo. Cambia el tamaño abajo.',
  'landing.table.place': 'Colocar',
  'landing.table.remove': 'Quitar',
  'landing.table.size': 'Tamaño en la mesa',
  'landing.table.sizeValue': '{pct} % · {w} × {d} cm',
  'landing.table.sizeText': '{pct} por ciento, {w} por {d} centímetros',
  'landing.table.scanHint': 'Se abre la cámara, buscas la mesa y el templo aparece encima.',
  'landing.table.openAr': 'Abrir en AR en este celular',
  'landing.table.same': 'Mismo templo, misma versión: el enlace de la escena no cambia.',
  'landing.table.say.placed': 'El templo está en tu mesa. Arrástralo para girarlo.',
  'landing.table.say.removed': 'Quitaste el templo de la mesa.',

  'landing.share.title': 'Compártelo con tu grupo',
  'landing.share.lead': 'Un enlace y un QR para proyectar en el salón. Cada quien la recorre en su celular, sin instalar nada.',
  'landing.share.meta': '37 piezas · versión 1',
  'landing.share.hint': 'Arrastra para girar. Pellizca para acercar.',
  'landing.share.phone': 'Así se ve el enlace en un celular',

  'landing.deska.title': 'También vive en Deska',
  'landing.deska.lead': 'zene también es un panel de Deska. Desde ahí, otros agentes pueden pedir, revisar y compartir escenas.',
  'landing.deska.list': 'Lo que hacen otros agentes desde Deska',
  'landing.deska.ask': 'Pedir una escena',
  'landing.deska.review': 'Revisarla',
  'landing.deska.share': 'Compartirla',

  'landing.end.title': '¿qué lugar mostrarás mañana?',
  'landing.foot.kenney': 'Modelos 3D de Kenney, licencia CC0',
  'landing.foot.repo': 'Código en GitHub',

  'prompt.label': 'Tu pedido',
  'prompt.placeholder': 'Describe un lugar: un templo maya con su plaza, un castillo de cuento…',
  'prompt.send': 'Crear escena',
  'prompt.dictate': 'Dictar',
  'prompt.stopDictation': 'Detener el dictado',
  'prompt.sending': 'Enviando a los agentes…',

  'editor.badLink.title': 'Este enlace no sirve para editar',
  'editor.badLink.body': 'Abre el enlace de edición que recibiste al crear la escena.',
  'editor.working': 'Armando tu escena…',
  'editor.phone.planning': 'Leo tu pedido y elijo las piezas del catálogo…',
  'editor.phone.now': 'ahora',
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
  'timeline.sculpt.requested': 'Pedí a Meshy la pieza que falta: {label}. Mientras se hace, sale como caja.',
  'timeline.sculpt.ready': 'Llegó la pieza hecha con Meshy: {label}. Armo otra versión con ella.',
  'timeline.sculpt.skipped': 'La pieza {label} se queda como caja.',
  'timeline.sculpt.cap': 'Se llegó al tope de piezas de hoy.',
  'timeline.sculpt.failed': 'Meshy no pudo hacerla.',
  'timeline.sculpt.timeout': 'Meshy tardó demasiado.',
  'timeline.sculpt.unavailable': 'Hoy ya no quedan créditos de Meshy: si falta una pieza, uso la más parecida del catálogo.',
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
  'notFound.create': 'Create a scene',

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

  'landing.example.maya.label': 'Stepped Mayan temple',
  'landing.example.maya.prompt': 'A Mayan temple: a four-level stepped pyramid with its staircase in front and a small temple on top, a stone plaza with an altar, two stelae and palm trees around it',
  'landing.example.castle.label': 'Castle with courtyard and fountain',
  'landing.example.castle.prompt': 'A fairy-tale castle with towers, a courtyard and a fountain',
  'landing.example.museum.label': 'Museum hall',
  'landing.example.museum.prompt': 'A museum room with display cases, a sculpture in the middle and benches',
  'landing.example.maya.alt': 'Real scene: a four-level Mayan pyramid with its plaza and palm trees.',
  'landing.example.castle.alt': 'Real scene: a fairy-tale castle with towers, a courtyard and a fountain.',
  'landing.example.museum.alt': 'Real scene: a museum hall with display cases, a sculpture and benches.',

  'landing.title.line1': 'describe a place.',
  'landing.title.line2': 'share it in ',
  'landing.title.accent': '3d',
  'landing.subtitle': 'If you teach and tomorrow you have to show a place your students have never seen, write one sentence and get a link they can walk through on their phones.',
  'landing.prompt.label': 'What place do you want to show?',
  'landing.prompt.placeholder': 'For example, a Mayan temple with its plaza',
  'landing.examples': 'Or start with an example',
  'landing.prompt.send': 'Create scene: opens the creator with what you wrote',
  'landing.creator.open': 'Open the creator',
  'landing.creator.openShort': 'Create',
  'landing.creator.direct': 'Already know the place?',
  'landing.creator.directLink': 'Go straight to the creator',

  'landing.scene.templo.name': 'Mayan temple with a stepped pyramid',
  'landing.scene.templo.alt': 'Mayan temple in 3D: a four-level pyramid with a staircase and an altar on top, the plaza with another altar, two stelae, a stone causeway and palm trees.',
  'landing.scene.castillo.name': 'Fairy-tale castle',
  'landing.scene.castillo.alt': 'Fairy-tale castle in 3D: four towers, the wall, a courtyard with a fountain and a stone path.',
  'landing.scene.museo.name': 'Museum room',
  'landing.scene.museo.alt': 'Museum room in 3D: a statue on its pedestal, six display cases, two benches, a bookcase and lamps.',
  'landing.viewer.caption': 'A real scene made by zene',
  'landing.viewer.help': 'Use the arrow keys to turn it.',
  'landing.viewer.loading': 'Loading the scene',
  'landing.viewer.error.title': 'We could not load the scene',
  'landing.viewer.error.body': 'Check your connection and pick it again.',
  'landing.viewer.noWebgl': 'This browser does not show 3D. You are seeing a capture of the real scene.',
  'landing.viewer.say.loading': 'Loading {name} in the viewer.',
  'landing.viewer.say.ready': '{name} is ready in the viewer. Use the arrow keys to turn it.',
  'landing.viewer.say.already': '{name} is already in the viewer.',
  'landing.viewer.say.error': 'We could not load the scene. Check your connection and pick it again.',
  'landing.views.label': 'Scene views',
  'landing.view.general': 'Overview',
  'landing.view.piso': 'At ground level',
  'landing.view.arriba': 'From above',
  'landing.bar.label': 'Viewer controls',
  'landing.bar.rotate': 'Turn 45 degrees',
  'landing.bar.auto': 'Auto-rotate',
  'landing.bar.zoomIn': 'Zoom in',
  'landing.bar.zoomOut': 'Zoom out',
  'landing.bar.reset': 'Reset the view',
  'landing.bar.fullscreen': 'Full screen',
  'landing.bar.say.rotate': 'You turned the scene 45 degrees.',
  'landing.bar.say.autoOn': 'Auto-rotate on.',
  'landing.bar.say.autoOff': 'Auto-rotate off.',
  'landing.bar.say.zoomIn': 'You zoomed in.',
  'landing.bar.say.zoomOut': 'You zoomed out.',
  'landing.bar.say.reset': 'View reset.',
  'landing.bar.say.fullOn': 'Full screen. Press Esc to leave.',
  'landing.bar.say.fullFail': 'Full screen is not available here.',
  'landing.tour.start': 'Tour',
  'landing.tour.stop': 'Stop',
  'landing.tour.chip': '{n} / {total} · {name}',
  'landing.tour.say': 'Stop {n} of {total}: {name}. {text}',
  'landing.tour.stopped': 'Tour stopped.',
  'landing.tour.done': 'Tour finished. Overview.',
  'landing.tour.entrance.name': 'Entrance',
  'landing.tour.entrance.text': 'The stone causeway leads to the plaza.',
  'landing.tour.plaza.name': 'Plaza',
  'landing.tour.plaza.text': 'The plaza altar with a stela on each side.',
  'landing.tour.stairs.name': 'Staircase',
  'landing.tour.stairs.text': 'Three flights climb from the plaza to the top.',
  'landing.tour.top.name': 'Top',
  'landing.tour.top.text': 'The altar on top, 8 m above the ground.',
  'landing.tag.pyramid': 'Pyramid',
  'landing.tag.altar': 'Altar',
  'landing.tag.stela': 'Stela',
  'landing.tag.corrected': 'Fixed',

  'landing.how.title': 'How it works',
  'landing.how.lead': 'From one sentence to a scene your class walks through on their phones.',
  'landing.how.step': 'Step {n}',
  'landing.how.1.title': 'Describe the place',
  'landing.how.1.body': 'Write a sentence the way you would say it to your students. No menus or programs to learn.',
  'landing.how.2.title': 'Two AI agents build it and code checks it',
  'landing.how.2.body': 'Claude Sonnet 5.5 picks the pieces and where each one goes, code checks 5 rules and Claude Haiku 5.5 fixes what fails, in less than a minute.',
  'landing.how.3.title': 'Share it',
  'landing.how.3.body': 'You get a link and a QR code. It also opens in augmented reality or downloads as .glb.',
  'landing.how.piece.prompt': 'A Mayan temple with its plaza, an altar in the middle and a stela next to the stairs',
  'landing.how.piece.enter': 'creates',
  'landing.how.agents.label': 'The four steps',
  'landing.how.agents.planner': 'I decide which objects go and in which cell.',
  'landing.how.agents.finder': 'I get the models from the catalog.',
  'landing.how.agents.builder': 'I place the pieces and publish.',
  'landing.how.agents.reviewer': 'I check that nothing collides or floats.',
  'landing.how.out.label': 'Ways to share',
  'landing.how.out.link': 'Link',
  'landing.how.out.qr': 'QR',
  'landing.how.out.ar': 'Augmented reality',

  'landing.ex.title': 'Start with an example',
  'landing.ex.lead': 'Tap one and its sentence goes to the box above. Change it as you like before you create the scene. “View in 3D” opens the real scene zene made up there.',
  'landing.ex.use': 'Use this example',
  'landing.ex.view3d': 'View in 3D',
  'landing.ex.say.used': 'The example is in the box. Check the text and create the scene.',

  'landing.trust.title': 'They check it before you get it',
  'landing.trust.lead': 'One agent checks the work of the others. If something floats or collides, it rejects it and it gets fixed before the link reaches you.',
  'landing.trust.list': 'How the agents check a scene',
  'landing.trust.plan': 'Planned the temple: 45 pieces on a 20 × 22 cell plaza.',
  'landing.trust.reject': 'Rejected 2 overlapping pieces.',
  'landing.trust.fix': 'Moved the 2 pieces to free cells.',
  'landing.trust.done': 'Approved the scene: nothing overlapping or floating.',
  'landing.trust.replay': 'Watch again',
  'landing.trust.fact.models': '97 free-license 3D models (CC0).',
  'landing.trust.fact.rules': 'The code checks 5 rules: nothing overlapping, nothing floating, nothing outside the plaza, nothing blocking the entrance, only pieces that exist.',
  'landing.trust.fact.cost': 'Between 1 and 4 US cents per scene, capped at 25 cents.',

  'landing.table.title': 'Put it on your table',
  'landing.table.lead': 'With the phone camera the temple appears on your table, {w} × {d} cm. Your students walk around it and peek at the staircase.',
  'landing.table.sim': 'Simulation. On your phone the real camera opens.',
  'landing.table.role': 'augmented reality simulation',
  'landing.table.label': 'Simulation: the temple on a table',
  'landing.table.alt': 'Mayan temple at table scale, on the surface.',
  'landing.table.hint.search': 'Move the phone to find the table',
  'landing.table.hint.found': 'We found the table. Tap Place.',
  'landing.table.hint.placed': 'Drag to turn it. Change the size below.',
  'landing.table.place': 'Place',
  'landing.table.remove': 'Remove',
  'landing.table.size': 'Size on the table',
  'landing.table.sizeValue': '{pct} % · {w} × {d} cm',
  'landing.table.sizeText': '{pct} percent, {w} by {d} centimeters',
  'landing.table.scanHint': 'The camera opens, you find the table and the temple appears on it.',
  'landing.table.openAr': 'Open in AR on this phone',
  'landing.table.same': 'Same temple, same version: the scene link does not change.',
  'landing.table.say.placed': 'The temple is on your table. Drag it to turn it.',
  'landing.table.say.removed': 'You removed the temple from the table.',

  'landing.share.title': 'Share it with your class',
  'landing.share.lead': 'A link and a QR code to project in the classroom. Everyone walks through it on their phone, nothing to install.',
  'landing.share.meta': '37 pieces · version 1',
  'landing.share.hint': 'Drag to turn. Pinch to zoom.',
  'landing.share.phone': 'How the link looks on a phone',

  'landing.deska.title': 'It also lives in Deska',
  'landing.deska.lead': 'zene is also a Deska panel. From there, other agents can ask for, check and share scenes.',
  'landing.deska.list': 'What other agents do from Deska',
  'landing.deska.ask': 'Ask for a scene',
  'landing.deska.review': 'Check it',
  'landing.deska.share': 'Share it',

  'landing.end.title': 'what place will you show tomorrow?',
  'landing.foot.kenney': 'Kenney 3D models, CC0 license',
  'landing.foot.repo': 'Code on GitHub',

  'prompt.label': 'Your request',
  'prompt.placeholder': 'Describe a place: a Mayan temple with its plaza, a fairy-tale castle…',
  'prompt.send': 'Create scene',
  'prompt.dictate': 'Dictate',
  'prompt.stopDictation': 'Stop dictation',
  'prompt.sending': 'Sending to the agents…',

  'editor.badLink.title': 'This link cannot be used to edit',
  'editor.badLink.body': 'Open the edit link you got when you created the scene.',
  'editor.working': 'Building your scene…',
  'editor.phone.planning': 'Reading your request and choosing the catalog pieces…',
  'editor.phone.now': 'now',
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
  'timeline.sculpt.requested': 'Asked Meshy for the missing piece: {label}. It shows as a box until it is ready.',
  'timeline.sculpt.ready': 'The piece made with Meshy arrived: {label}. Building a new version with it.',
  'timeline.sculpt.skipped': 'The piece {label} stays a box.',
  'timeline.sculpt.cap': 'Today’s cap of pieces was reached.',
  'timeline.sculpt.failed': 'Meshy could not make it.',
  'timeline.sculpt.timeout': 'Meshy took too long.',
  'timeline.sculpt.unavailable': 'No Meshy credits left today: if a piece is missing, I use the closest one in the catalog.',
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
