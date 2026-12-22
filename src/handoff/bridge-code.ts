/** The alphabet of a bridge code (no `0 O 1 I L`), and its length: the same as gesture-os's `readBridgeCode`. */
export const BRIDGE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const BRIDGE_CODE_LENGTH = 6
const PARAM = 'gos-bridge'

/** `<baseUrl>#gos-bridge=<CODE>` (what a QR carries). Any hash of `baseUrl` is replaced. */
export function bridgeLink(baseUrl: string, code: string): string {
  return `${baseUrl.split('#')[0]}#${PARAM}=${code.toUpperCase()}`
}

/** A complete code from what a person typed, pasted or scanned (any case, spaces, dashes, a link), else null. */
export function readBridgeCode(text: string): string | null {
  const c = cleanBridgeCode(text)
  return c.length === BRIDGE_CODE_LENGTH ? c : null
}

/** What can be kept of a partial entry: a pasted link gives its code, the rest loses case, spaces, dashes and strangers. */
export function cleanBridgeCode(text: string): string {
  const link = new RegExp(`[#?&]${PARAM}=([^&#\\s]*)`).exec(text.trim())
  let raw = text
  if (!link && /^[a-z][a-z0-9+.-]*:\/\//i.test(text.trim())) return ''
  if (link) {
    try { raw = decodeURIComponent(link[1]!) } catch { raw = link[1]! }
  }
  let out = ''
  for (const ch of raw.toUpperCase()) if (BRIDGE_ALPHABET.includes(ch)) out += ch
  return out.slice(0, BRIDGE_CODE_LENGTH)
}

/** `ABC234` → `ABC 234`. */
export function groupBridgeCode(code: string): string {
  return code.length > 3 ? `${code.slice(0, 3)} ${code.slice(3)}` : code
}

/** Seconds → `m:ss`. */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
