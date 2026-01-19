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
  spawnTime: number // Spawn time for protection
  // Split related
  vx?: number // Ejection velocity x
  vy?: number // Ejection velocity y
  mergeTime?: number // Merge available time
}

export interface Food {
  id: string
  x: number
  y: number
  color: string
  radius?: number // Fragments may have different sizes
  value?: number // Fragments may have different values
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
  sentAt?: number // Timestamp when broadcast was sent (for latency measurement)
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

// Stage type (0-3)
export type Stage = 0 | 1 | 2 | 3

// Stage state for tracking transitions
export interface StageState {
  current: Stage
  previous: Stage
  transitionProgress: number // 0-1, for interpolation
  transitionStart: number // Transition start timestamp
  justUpgraded: boolean // Just upgraded flag (for pulse effect)
}

// Pulse ring effect
export interface PulseRing {
  id: string
  x: number
  y: number
  startRadius: number
  color: string
  startTime: number
}

// Screen shake state
export interface ScreenShake {
  x: number
  y: number
  endTime: number
}
