import type { Component } from 'vue'
import type { Entry } from '../../contract'
import type { Score } from '../beats'
import AppsScene from './AppsScene.vue'
import DragScene from './DragScene.vue'
import HandoffScene from './HandoffScene.vue'
import HandsScene from './HandsScene.vue'
import HomeScene from './HomeScene.vue'
import LayoutScene from './LayoutScene.vue'
import MainScene from './MainScene.vue'
import PagesScene from './PagesScene.vue'
import PresenceScene from './PresenceScene.vue'
import SpaceScene from './SpaceScene.vue'

const score = (rest: string, beats: string): Score => ({ rest, beats: beats.trim().split(/\s+/) })

/** Every component of an entry has at least one beat in its scene. */
export const SCENES: Record<Entry, { scene: Component; score: Score }> = {
  main: {
    scene: MainScene,
    score: score('v-float-obstacle:2', `MFloat MFloat:2 MFloat:3 MResizeHandle MResizeHandle:2
      v-float-obstacle v-float-obstacle:2 v-float-opener v-float-opener:2 v-float-opener:3`),
  },
  layout: {
    scene: LayoutScene,
    score: score('MLayoutLauncher', `MLayout MLayoutDock MLayoutItem MLayoutRail MLayoutStrip MLayoutPanels MLayoutLauncher
      MContextMenu MContextMenu:2 MMenuBar MLayoutSheet MLayoutSheet:2`),
  },
  pages: { scene: PagesScene, score: score('MPages:3', 'MPages MPages:2 MPages:3 MPagesNav MPagesNav:2 MPagesNav:3') },
  home: {
    scene: HomeScene,
    score: score('MHome', 'MGridView MGridView:2 MGridView:3 MHome MHome:2 MHomeOverview MHomeOverview:2 MHomeOverview:3'),
  },
  apps: {
    scene: AppsScene,
    score: score('MAppSwitcher', 'MAppIcon MAppIcon:2 MAppStage MAppStage:2 MAppSwitcher MAppSwitcher:2 MAppSwitcher:3'),
  },
  space: {
    scene: SpaceScene,
    score: score('MSpacePage:2', 'MSpacePage MSpacePage:2 MSpacePage:3 MSpaceDrawer MSpaceDrawer:2 MSpaceDrawer:3'),
  },
  drag: {
    scene: DragScene,
    score: score('v-drop-target', 'v-drag-source MDrag v-drop-target v-drop-target:2 MFlipGroup MMoveSheet MMoveSheet:2 MMoveSheet:3'),
  },
  presence: {
    scene: PresenceScene,
    score: score('MPresence', `MPresenceCursors MPresenceCursors:2 MCursorChat MCursorChat:2 MPresencePings MPresenceAvatars
      MPresenceFollowBar MPresence`),
  },
  handoff: {
    scene: HandoffScene,
    score: score('MHandoffEdges', `MHandoffPlacement MHandoffPlacement:2 MHandoffPairing MHandoffHandle MHandoffTargets
      MHandoffActions MHandoffBar MHandoff MHandoffCard MHandoffEdges MHandoffRipple MHandoffArrive MHandoffNotice
      MHandoffSpatial MHandoffSpatial:2 MHandoffSpatial:3 MBridgeDialog MBridgePanel MBridgeRequests MBridgeMark`),
  },
  hands: {
    scene: HandsScene,
    score: score('MHandsAim:2', 'MHandsChip MHandsChip:2 MHandsPreview MHandsPreview:2 MHandsAim MHandsAim:2 MHandsHud MHandsHud:2 MHandsHud:3'),
  },
}
