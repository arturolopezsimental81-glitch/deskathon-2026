// Panel texts in Spanish and English (RF-UX-12). Deska gives the person's locale in ready().

const es = {
  loading: 'Cargando…',
  emptyTitle: 'Todavía no hay escenas',
  emptyBody: 'Pídele a tu agente en Deska: «Crea con Zene un templo maya con su plaza y un altar».',
  walk: 'Recorrer',
  overview: 'Vista general',
  copy: 'Copiar enlace',
  copied: 'Enlace copiado',
  copyFailed: 'No se pudo copiar',
  qrHint: 'Escanéalo con el celular para recorrerla y verla en tu mesa con AR.',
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
  copyFailed: 'Could not copy',
  qrHint: 'Scan it with your phone to walk it and see it on your table in AR.',
  placeholders: (n: number) => (n === 1 ? '1 piece shows as a box: open the link to see it in full.' : `${n} pieces show as boxes: open the link to see them in full.`),
}

export function labelsFor(locale: string | undefined): Labels {
  return locale?.toLowerCase().startsWith('en') ? en : es
}
