export interface Position {
  x: number
  y: number
}

export interface Cell {
  id: string
  name: string
  x: number
  y: number
  radius: number
  color: string
}

export interface Food {
  id: string
  x: number
  y: number
  color: string
}

export interface PlayerState {
  id: string
  name: string
  x: number
  y: number
  radius: number
  color: string
}

export type GameStatus = 'start' | 'playing' | 'gameover'
