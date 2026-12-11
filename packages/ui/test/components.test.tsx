import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ObjectLabel } from '../src/components/ObjectLabel.tsx'
import { ShareCard } from '../src/components/ShareCard.tsx'

const greenButtons = (html: string) => html.match(/<button[^>]*class="[^"]*bg-primary [^"]*"/g) ?? []

describe('RF-UX-05 ShareCard', () => {
  it('RF-UX-05 «Copiar enlace» is the primary action by default, with the title as h2', () => {
    const html = renderToStaticMarkup(<ShareCard url="https://zene.pluver.com/s/x" onCopy={() => {}} />)
    expect(greenButtons(html)).toHaveLength(1)
    expect(html).toContain('<h2')
  })

  it('RF-UX-05 a page with another primary action gets a secondary copy button and an h3 title', () => {
    const html = renderToStaticMarkup(<ShareCard url="https://zene.pluver.com/s/x" onCopy={() => {}} copyVariant="secondary" headingLevel="h3" />)
    expect(greenButtons(html)).toHaveLength(0)
    expect(html).toContain('bg-secondary')
    expect(html).toContain('<h3')
    expect(html).not.toContain('<h2')
  })
})

describe('RF-UX-03 ObjectLabel', () => {
  it('RF-UX-03 without a state it only names the object', () => {
    const html = renderToStaticMarkup(<ObjectLabel name="Altar" size="2.1 × 1.3 × 1.0 m" />)
    expect(html).toContain('Altar')
    expect(html).not.toContain('Validado')
    expect(html).not.toContain('Corregido')
  })

  it('RF-UX-03 the state badge takes the text of the page language', () => {
    expect(renderToStaticMarkup(<ObjectLabel name="Stela" size="1 m" state="corrected" stateLabel="Fixed" />)).toContain('Fixed')
    expect(renderToStaticMarkup(<ObjectLabel name="Estela" size="1 m" state="corrected" />)).toContain('Corregido')
  })
})
