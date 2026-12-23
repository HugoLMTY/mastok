import { shallowRef } from 'vue'
import type { TypePage } from '../contract'
import { api, pageByName, type Page } from './registry'

export type Route =
  | { view: 'home' }
  | { view: 'component'; page: Page }
  | { view: 'type'; type: TypePage }
  | { view: 'missing' }

export function parse(hash: string): Route {
  const path = hash.replace(/^#\/?/, '')
  if (!path) return { view: 'home' }
  const [entry, name, rest] = path.split('/')
  if (!name || rest !== undefined) return { view: 'missing' }
  const wanted = decodeSafe(name)
  const page = pageByName.get(wanted)
  if (page?.entry === entry) return { view: 'component', page }
  const type = Object.hasOwn(api.types, wanted) ? api.types[wanted] : undefined
  return type?.entry === entry ? { view: 'type', type } : { view: 'missing' }
}

function decodeSafe(value: string) {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

export const route = shallowRef<Route>(parse(location.hash))

history.scrollRestoration = 'manual'
addEventListener('hashchange', () => (route.value = parse(location.hash)))
