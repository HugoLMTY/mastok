export interface HomeState {
  lit: boolean
  level: number
  playing: boolean
  degrees: number
  done: boolean[]
}
export const initialState = (): HomeState => ({ lit: true, level: 45, playing: true, degrees: 19.5, done: [true, false, false] })
