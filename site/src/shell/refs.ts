import type { TypeRef } from '../contract'
import type { Linker } from './highlight'
import { t } from './i18n'
import { hrefOf, pageByName } from './registry'

const GESTURE_OS_DOCS: string = import.meta.env.VITE_GESTURE_OS_DOCS

/** The linker of one page's type texts: its refs, then the components. `self` is that page, never linked to. */
export function linkerFor(refs: Record<string, TypeRef>, self: string): Linker {
  // Read now, so a `computed` that builds the linker follows the language.
  const hint = t.value.gestureRef
  return (name) => {
    if (name === self) return undefined
    // `hasOwn`: a type text may say `constructor`.
    const ref = Object.hasOwn(refs, name) ? refs[name] : undefined
    if (ref?.to === 'gesture-os') return { href: `${GESTURE_OS_DOCS}#/${ref.module}/${ref.name}`, hint }
    if (ref) return { href: hrefOf(ref) }
    const page = pageByName.get(name)
    return page && { href: hrefOf(page) }
  }
}
