/*
 * `aimName`: a short name for what the viewfinder aims at. Copied from `airLabel` (and its `AIR_CONTROLS`) of
 * gesture-os, `src/air.ts`, so that mastok needs nothing newer than its peer range: keep the two alike.
 */

/** What counts as something to press. */
const CONTROLS = 'button, a[href], input, select, textarea, label, summary, [role="button"], '
  + '[role="switch"], [role="tab"], [role="option"], [role="menuitem"], [role="menuitemcheckbox"], '
  + '[role="menuitemradio"], [role="checkbox"], [role="radio"], [role="slider"], [tabindex]:not([tabindex="-1"]), '
  + '[data-gos-handle], [data-gos-air-target]'

// Open shadow roots are crossed: from the root of one, the walk goes on at its host.
const parentOf = (el: any): any => el.parentElement ?? (el.parentNode?.nodeType === 11 ? el.parentNode.host ?? null : null)

const closest = (el: any, selector: string): Element | null => {
  for (let e = el; e;) {
    const found = e.closest?.(selector)
    if (found) return found
    const root = e.getRootNode?.()
    e = root && root !== e && root.nodeType === 11 ? root.host : null
  }
  return null
}

/**
 * The nearest `aria-label`, else `title`, else the control's own text (one line, 40 characters at most), else `''`. The
 * search stops at the control. A text field or a list gives no text of its own.
 */
export function aimName(el: Element | null): string {
  if (!el) return ''
  const control = closest(el, CONTROLS)
  const chain: Element[] = []
  for (let e: any = el; e; e = parentOf(e)) chain.push(e)
  const end = control ? chain.indexOf(control) + 1 : chain.length
  const upTo = chain.slice(0, end > 0 ? end : chain.length)
  const short = (s: string | null | undefined): string => (s ?? '').replace(/\s+/g, ' ').trim().slice(0, 40).trim()
  for (const name of ['aria-label', 'title']) {
    for (const e of upTo) {
      const value = short(e.getAttribute?.(name))
      if (value) return value
    }
  }
  if (!control || control.matches('input, select, textarea')) return ''
  return short(control.textContent)
}
