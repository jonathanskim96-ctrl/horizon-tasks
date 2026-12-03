// Always-on-top mini panel ("Pop out") via the Document Picture-in-Picture API
// (Chrome/Edge 116+, Firefox 151+; not Safari). The panel is a second window
// of this same page: React renders into it with a portal, so it shares the
// app's state, store and write guard. Nothing is stored or sent anywhere new.
import { useCallback, useEffect, useState } from 'react'

interface DocumentPictureInPicture {
  requestWindow(options?: { width?: number; height?: number }): Promise<Window>
  readonly window: Window | null
}
const api = (): DocumentPictureInPicture | undefined =>
  (window as unknown as { documentPictureInPicture?: DocumentPictureInPicture }).documentPictureInPicture

export const pipSupported = () => typeof window !== 'undefined' && !!api()

/**
 * Gives the panel the app's own styles: the rules of our same-origin
 * stylesheets go into one constructed stylesheet owned by the panel's
 * document (a <link> isn't reliably loaded there). Only our own CSS is read;
 * no inline <style> or style attribute is added, so the CSP is unchanged.
 */
function copyStyles(to: Window) {
  const css: string[] = []
  for (const sheet of document.styleSheets) {
    if (sheet.href && new URL(sheet.href).origin !== window.location.origin) continue
    for (const rule of sheet.cssRules) css.push(rule.cssText)
  }
  const Sheet = (to as unknown as { CSSStyleSheet: typeof CSSStyleSheet }).CSSStyleSheet
  const sheet = new Sheet()
  sheet.replaceSync(css.join('\n'))
  to.document.adoptedStyleSheets = [sheet]
}

export function usePip(): { supported: boolean; win: Window | null; open: () => Promise<void>; close: () => void } {
  const [win, setWin] = useState<Window | null>(null)
  const open = useCallback(async () => {
    const pip = api()
    if (!pip) throw new Error('This browser can’t pop out a mini window. Use Chrome or Edge.')
    if (pip.window) {
      pip.window.focus()
      return
    }
    const w = await pip.requestWindow({ width: 360, height: 520 })
    copyStyles(w)
    w.document.title = 'Horizon — Today'
    w.document.documentElement.lang = 'en'
    w.document.body.classList.add('pip-body')
    w.addEventListener('pagehide', () => setWin(null), { once: true })
    setWin(w)
  }, [])
  const close = useCallback(() => win?.close(), [win])
  // The panel belongs to the signed-in view: close it when that view goes away (e.g. sign-out).
  useEffect(() => () => win?.close(), [win])
  return { supported: pipSupported(), win, open, close }
}
