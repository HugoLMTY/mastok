/** What names a screen of another account: its holder (`user`, when the relay vouches for it) or else the screen. */
export interface BridgeNamed {
  name: string
  user?: string
}

/**
 * `user ?? name` of a bridge peer, a request's `from`, or anything shaped like them: the holder's display name when there
 * is one, else the screen's name. A blank `user` counts as absent. For an app that writes its own line ("Project of …").
 */
export function bridgeLabel(who: BridgeNamed): string {
  const user = typeof who.user === 'string' ? who.user.trim() : ''
  return user || who.name
}

/** The screen's name when it is not the label itself (the secondary line, a `title`), else ''. */
export function bridgeScreen(who: BridgeNamed): string {
  return bridgeLabel(who) === who.name ? '' : who.name
}

/** Where the request cards of `MBridgeRequests` are, wherever they are rendered: the dialog's Tab loop goes through them. */
export const MBRIDGE_REQUEST_SELECTOR = '.mhb-requests [data-request]'
