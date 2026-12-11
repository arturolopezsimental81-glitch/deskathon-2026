// Types for <model-viewer> (@google/model-viewer 4.4). The element is registered by importing the
// package; screens import it on demand so the first paint does not wait for it.

export interface ModelViewerElement extends HTMLElement {
  loaded: boolean
  canActivateAR: boolean
  activateAR(): Promise<void>
  turntableRotation: number
  resetTurntableRotation(theta?: number): void
  getCameraOrbit(): { theta: number; phi: number; radius: number }
  getCameraTarget(): { x: number; y: number; z: number }
  jumpCameraToGoal(): void
  zoom(keyPresses: number): void
}

/** True once <model-viewer> is registered and its camera methods exist. */
export const isModelViewerReady = (el: HTMLElement | null): el is ModelViewerElement =>
  el !== null && typeof (el as Partial<ModelViewerElement>).jumpCameraToGoal === 'function'

/** Registers <model-viewer>. Resolves false when the module cannot load (offline, blocked). */
export function loadModelViewer(): Promise<boolean> {
  return import('@google/model-viewer').then(
    () => true,
    () => false,
  )
}

/** True when the browser can draw WebGL; without it the page keeps the poster. */
export function hasWebGl(): boolean {
  try {
    const canvas = document.createElement('canvas')
    return Boolean(window.WebGLRenderingContext && (canvas.getContext('webgl2') ?? canvas.getContext('webgl')))
  } catch {
    return false
  }
}

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'model-viewer': React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> & {
        src?: string
        alt?: string
        poster?: string
        ar?: boolean
        'ar-modes'?: string
        'ar-placement'?: string
        'auto-rotate'?: boolean
        'auto-rotate-delay'?: string
        'rotation-per-second'?: string
        'camera-controls'?: boolean
        'camera-orbit'?: string
        'camera-target'?: string
        'min-camera-orbit'?: string
        'max-camera-orbit'?: string
        'field-of-view'?: string
        'min-field-of-view'?: string
        'max-field-of-view'?: string
        'interpolation-decay'?: string
        'disable-pan'?: boolean
        'disable-zoom'?: boolean
        'interaction-prompt'?: string
        'shadow-intensity'?: string
        'shadow-softness'?: string
        exposure?: string
        'tone-mapping'?: string
        'environment-image'?: string
        'touch-action'?: string
        inert?: boolean
      }
    }
  }
}
