import type { ParticipantLike } from './types'

/**
 * The name to show for a participant: for another account (`kind: 'bridge'`) the `user` its server vouches for (a blank one
 * counts as absent), because a screen's own name can be anything; else `name` (the screens of my own account share one person,
 * so the screen's name is the useful label).
 */
export function participantLabel(p: ParticipantLike): string {
  const user = p.kind === 'bridge' && typeof p.user === 'string' ? p.user.trim() : ''
  return user || p.name
}
