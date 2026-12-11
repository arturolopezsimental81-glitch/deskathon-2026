// Panel texts in Spanish and English (RF-UX-12). Deska gives the person's locale in ready().

const es = {
  loading: 'Cargando…',
  emptyTitle: 'Todavía no hay escenas',
  emptyBody: 'Pídele a tu agente en Deska: «Crea con Zene un templo maya con su plaza y un altar».',
  walk: 'Recorrer',
  overview: 'Vista general',
  copy: 'Copiar enlace',
  copied: 'Enlace copiado',
  copyFailed: 'No se pudo copiar: revisa el permiso «clipboard-write»',
  qrHint: 'Escanéalo con el celular para recorrerla y verla en tu mesa con AR.',
  agentOff: 'El permiso «agent» está apagado: tu agente no puede traer escenas nuevas. Actívalo en la página del panel, en «Qué puede hacer este panel».',
  clipboardOff: 'Para copiar el enlace, activa el permiso «clipboard-write» en la página del panel. Mientras, escanea el QR.',
  credits: 'Modelos 3D de Kenney (kenney.nl), CC0.',
  placeholders: (n: number) => (n === 1 ? '1 pieza se ve como caja: ábrela en el enlace para verla completa.' : `${n} piezas se ven como caja: ábrelas en el enlace para verlas completas.`),
}

export type Labels = typeof es

const en: Labels = {
  loading: 'Loading…',
  emptyTitle: 'No scenes yet',
  emptyBody: 'Ask your agent in Deska: "Use Zene to make a Mayan temple with its plaza and an altar."',
  walk: 'Walk',
  overview: 'Overview',
  copy: 'Copy link',
  copied: 'Link copied',
  copyFailed: 'Could not copy: check the "clipboard-write" permission',
  qrHint: 'Scan it with your phone to walk it and see it on your table in AR.',
  agentOff: 'The "agent" permission is off: your agent cannot bring new scenes. Turn it on in the panel page, under "What this panel can do".',
  clipboardOff: 'To copy the link, turn on the "clipboard-write" permission in the panel page. Meanwhile, scan the QR.',
  credits: '3D models by Kenney (kenney.nl), CC0.',
  placeholders: (n: number) => (n === 1 ? '1 piece shows as a box: open the link to see it in full.' : `${n} pieces show as boxes: open the link to see them in full.`),
}

export function labelsFor(locale: string | undefined): Labels {
  return locale?.toLowerCase().startsWith('en') ? en : es
}
