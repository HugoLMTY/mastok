import { Calendar, Camera, Check, Eye, GripVertical, Plus, X, House, Image, LayoutGrid, Mail, Map, Moon, Music, NotebookPen, Settings } from '@lucide/vue'
import type { Component } from 'vue'

const ICONS: Record<string, Component> = {
  calendar: Calendar, camera: Camera, house: House, image: Image, 'layout-grid': LayoutGrid, mail: Mail,
  check: Check, eye: Eye, 'grip-vertical': GripVertical, plus: Plus, x: X, map: Map, moon: Moon, music: Music, 'notebook-pen': NotebookPen, settings: Settings,
}
export const icons = (name: string): Component | undefined => ICONS[name]
