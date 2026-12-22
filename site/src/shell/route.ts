import { shallowRef } from 'vue'
import { pageByName, type Page } from './registry'

export type Route = { view: 'home' } | { view: 'component'; page: Page } | { view: 'missing' }

function parse(hash: string): Route {
  const path = hash.replace(/^#\/?/, '')
  if (!path) return { view: 'home' }
  const [entry, name, rest] = path.split('/')
  const page = name && rest === undefined ? pageByName.get(decodeSafe(name)) : undefined
  return page && page.entry === entry ? { view: 'component', page } : { view: 'missing' }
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
