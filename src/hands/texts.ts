import { computed, inject, provide, toValue, type ComputedRef, type InjectionKey, type MaybeRefOrGetter } from 'vue'
import { useMastokLocale, type MastokLocale } from '../locale'

/** Every text the hands components show or read out. `{n}` is replaced by a number. In the language chosen with `createMastok` / `provideMastokLocale`, else the browser's. */
export interface MHandsTexts {
  // chip
  chipOff: string
  chipStarting: string
  chipOn: string
  chipError: string
  chipToggleOn: string
  chipToggleOff: string
  dominantLabel: string
  dominantAuto: string
  dominantLeft: string
  dominantRight: string
  // preview
  previewTitle: string
  previewWaiting: string
  previewNoHand: string
  previewHandOne: string
  previewHandMany: string
  previewFps: string
  previewPaused: string
  // hud
  hudToggle: string
  hudCameraOn: string
  hudCameraOff: string
  hudCameraStarting: string
  hudStreamOn: string
  hudStreamStarting: string
  hudPhoneOn: string
  hudClickOff: string
  hudClickOn: string
  hintFist: string
  hintPinch: string
  // aim
  aimLabel: string
}

export const DEFAULT_HANDS_TEXTS: MHandsTexts = {
  chipOff: 'Gestes éteints',
  chipStarting: 'Démarrage…',
  chipOn: 'Mains suivies',
  chipError: 'Suivi des mains indisponible',
  chipToggleOn: 'Allumer les gestes de la main',
  chipToggleOff: 'Éteindre les gestes de la main',
  dominantLabel: 'Main principale',
  dominantAuto: 'Auto',
  dominantLeft: 'Gauche',
  dominantRight: 'Droite',
  previewTitle: 'Caméra des gestes',
  previewWaiting: 'En attente de la caméra…',
  previewNoHand: 'Aucune main',
  previewHandOne: '1 main',
  previewHandMany: '{n} mains',
  previewFps: '{n} img/s',
  previewPaused: 'en pause',
  hudToggle: 'Gestes de la main',
  hudCameraOn: 'Caméra active',
  hudCameraOff: 'Gestes éteints',
  hudCameraStarting: 'Démarrage de la caméra…',
  hudStreamOn: 'Caméra du mur',
  hudStreamStarting: 'Connexion à la caméra du mur…',
  hudPhoneOn: 'iPhone',
  hudClickOff: 'Cliquer pour éteindre',
  hudClickOn: 'Cliquer pour allumer',
  hintFist: 'Poing : bouger pour faire défiler',
  hintPinch: 'Pincement : bouger pour tirer',
  aimLabel: 'Viseur des gestes',
}

/** The French table (the same as `DEFAULT_HANDS_TEXTS`). */
export const MHANDS_TEXTS_FR: MHandsTexts = DEFAULT_HANDS_TEXTS

/** The English table. */
export const MHANDS_TEXTS_EN: MHandsTexts = {
  chipOff: 'Gestures off',
  chipStarting: 'Starting…',
  chipOn: 'Tracking hands',
  chipError: 'Hand tracking unavailable',
  chipToggleOn: 'Turn on hand gestures',
  chipToggleOff: 'Turn off hand gestures',
  dominantLabel: 'Main hand',
  dominantAuto: 'Auto',
  dominantLeft: 'Left',
  dominantRight: 'Right',
  previewTitle: 'Gesture camera',
  previewWaiting: 'Waiting for the camera…',
  previewNoHand: 'No hand',
  previewHandOne: '1 hand',
  previewHandMany: '{n} hands',
  previewFps: '{n} fps',
  previewPaused: 'paused',
  hudToggle: 'Hand gestures',
  hudCameraOn: 'Camera on',
  hudCameraOff: 'Gestures off',
  hudCameraStarting: 'Starting the camera…',
  hudStreamOn: 'Wall camera',
  hudStreamStarting: 'Connecting to the wall camera…',
  hudPhoneOn: 'iPhone',
  hudClickOff: 'Click to turn off',
  hudClickOn: 'Click to turn on',
  hintFist: 'Fist: move to scroll',
  hintPinch: 'Pinch: move to drag',
  aimLabel: 'Gesture pointer',
}

const MHANDS_TEXTS_BY: Record<MastokLocale, MHandsTexts> = { fr: MHANDS_TEXTS_FR, en: MHANDS_TEXTS_EN }

const textsKey: InjectionKey<MaybeRefOrGetter<Partial<MHandsTexts>>> = Symbol('mastok.hands.texts')

/** Sets the texts of every hands component below the calling component (merged over the ones provided above it). */
export function provideMHandsTexts(texts: MaybeRefOrGetter<Partial<MHandsTexts>>): void {
  const parent = inject(textsKey, null)
  provide(textsKey, () => ({ ...(parent ? toValue(parent) : {}), ...toValue(texts) }))
}

/** The texts of a component: the language's texts, then the provided ones, then its own `texts` prop. */
export function useMHandsTexts(own: () => Partial<MHandsTexts> | undefined): ComputedRef<MHandsTexts> {
  const provided = inject(textsKey, null)
  const locale = useMastokLocale()
  return computed(() => ({ ...(MHANDS_TEXTS_BY[locale.value]), ...(provided ? toValue(provided) : {}), ...(own() ?? {}) }))
}

/** `{n}` → the number. */
export const fillN = (text: string, n: number): string => text.replaceAll('{n}', String(n))
