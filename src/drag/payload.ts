import type { Directive } from 'vue'

// The payload of a source or a target: what the page means by the element, not a string read back from `dataset`.
// Kept in a WeakMap so a removed element takes it away with it; `MDrag` reads it for `data()` and `accept()`.
const payloads = new WeakMap<Element, unknown>()

/** What was bound to the element with `v-drag-source` / `v-drop-target` (or `setDragPayload`); else a copy of its `dataset`. */
export function dragPayload(el: Element): unknown {
  return payloads.has(el) ? payloads.get(el) : { ...((el as HTMLElement).dataset ?? {}) }
}

/** True when a payload was bound to the element. */
export function hasDragPayload(el: Element): boolean {
  return payloads.has(el)
}

/** Binds a payload to an element (the directives call it; use it for an element you mark yourself). `undefined` forgets it. */
export function setDragPayload(el: Element, payload: unknown): void {
  if (payload === undefined) payloads.delete(el)
  else payloads.set(el, payload)
}

function make(attr: string): Directive<HTMLElement, unknown> {
  return {
    created(el, binding) {
      el.setAttribute(attr, '')
      setDragPayload(el, binding.value)
    },
    beforeMount(el, binding) {
      el.setAttribute(attr, '')
      setDragPayload(el, binding.value)
    },
    updated(el, binding) {
      setDragPayload(el, binding.value)
    },
    unmounted(el) {
      el.removeAttribute(attr)
      setDragPayload(el, undefined)
    },
  }
}

/**
 * `v-drag-source="payload"`: the element can be taken (`data-gos-drag`), and `payload` is what the drag carries: `data`
 * of the events and the first argument of `accept`. Without a value the payload is the element's `dataset`.
 * A press on a button, a link or a field inside it is not a drag; mark a grip with `data-gos-handle`.
 */
export const vDragSource: Directive<HTMLElement, unknown> = make('data-gos-drag')

/** `v-drop-target="payload"`: the element can receive a drop (`data-gos-drop`); `payload` is the second argument of `accept` and `target` of the events. */
export const vDropTarget: Directive<HTMLElement, unknown> = make('data-gos-drop')
