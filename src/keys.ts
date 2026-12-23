/*
 * Which key events Mastok's window-level shortcuts leave alone. A component that holds the focus so that keys do not act
 * elsewhere (a sticky note's card) marks its root with `KEEPS_KEYS`. Internal.
 */
export const KEEPS_KEYS = 'data-mkeys'

/** A field that takes text or a value: input, textarea, select, contenteditable, `role="textbox"`. */
export const editable = (target: EventTarget | null): boolean => {
  const el = target as HTMLElement | null
  if (!el || typeof el.tagName !== 'string') return false
  const tag = el.tagName.toLowerCase()
  return tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable === true || el.getAttribute('contenteditable') === '' || el.getAttribute('contenteditable') === 'true' || el.getAttribute('role') === 'textbox'
}

/** The target of a key event keeps the key for itself: it is `editable`, or it is inside an element marked `KEEPS_KEYS`. */
export const keepsKeys = (target: EventTarget | null): boolean =>
  editable(target) || (target instanceof Element && target.closest(`[${KEEPS_KEYS}]`) !== null)
