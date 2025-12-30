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
  spawnTime: number // 出生时间，用于新手保护
  // 分裂相关
  vx?: number // 弹射速度 x
  vy?: number // 弹射速度 y
  mergeTime?: number // 可合并时间
}

export interface Food {
  id: string
  x: number
  y: number
  color: string
  radius?: number // 碎片可能有不同大小
  value?: number // 碎片可能有不同价值
}

export interface PlayerState {
  id: string
  name: string
  x: number
  y: number
  radius: number
  color: string
  spawnTime: number
  isAFK?: boolean
}

export type GameStatus = 'start' | 'playing' | 'gameover'

export interface Hotspot {
  id: string
  x: number
  y: number
  radius: number
}

export interface Virus {
  id: string
  x: number
  y: number
  radius: number
}
