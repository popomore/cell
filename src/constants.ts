// World configuration
export const WORLD = {
  WIDTH: 4000,
  HEIGHT: 4000,
} as const

// Cell configuration
export const CELL = {
  INITIAL_RADIUS: 20,
  MIN_RADIUS: 10,
  MAX_SPEED: 8,
  MIN_SPEED: 2,
  EAT_RATIO: 1.25, // Must be 25% larger to eat target
  SPAWN_PROTECT_TIME: 5000, // Spawn protection time (ms)
} as const

// Death and respawn configuration
export const DEATH = {
  GAIN_RATIO: 0.70, // Mass gained by eater
  SPLIT_RATIO: 0.30, // Mass scattered as fragments
  FRAGMENT_COUNT: 12, // Number of fragments (more second chances)
  RESPAWN_INHERIT_RATIO: 0.12, // Respawn mass inheritance ratio
} as const

// Mass decay configuration (only limits giants, not punishing newbies)
export const DECAY = {
  START_MASS: 2500, // Mass threshold to start decay (initial ~1256 won't decay)
  HIGH_MASS: 8000, // High decay threshold
  RATE_MID: 0.00005, // Medium size decay rate (per frame, ~0.3%/sec)
  RATE_HIGH: 0.00015, // Large size decay rate (per frame, ~0.9%/sec)
  MIN_MASS: 1200, // Minimum mass after decay (near initial mass)
} as const

// Food configuration (abundant resources for longer sessions)
export const FOOD = {
  RADIUS: 8,
  COUNT: 1500, // Increased food count
  VALUE: 5, // Mass gained per food
} as const

// Resource hotspot configuration
export const HOTSPOT = {
  COUNT: 3, // Number of hotspots
  RADIUS: 500, // Hotspot radius
  FOOD_MULTIPLIER: 3, // Food density multiplier in hotspot
  MOVE_INTERVAL: 70000, // Hotspot migration interval (ms)
  MOVE_INTERVAL_VARIANCE: 20000, // Migration interval variance
} as const

// Skill configuration (skills as decisions, not free buttons)
export const SKILL = {
  // Split
  SPLIT_MIN_MASS: 1000, // Minimum mass to split (requires growth)
  SPLIT_SPEED: 15, // Split ejection speed
  SPLIT_DECAY: 0.95, // Ejection speed decay
  SPLIT_MAX_COUNT: 16, // Maximum split count
  MERGE_DELAY: 15000, // Merge delay (ms)

  // Eject mass
  EJECT_MASS: 25, // Mass ejected (higher cost)
  EJECT_SPEED: 20, // Ejection speed
  EJECT_MIN_MASS: 1400, // Minimum mass to eject
} as const

// Virus configuration (counter to large cells, safe for newbies)
export const VIRUS = {
  COUNT: 20, // Number of viruses (more map control)
  RADIUS: 40, // Virus radius
  SPLIT_MASS: 3000, // Minimum mass to trigger split (targets large cells only)
  SPLIT_COUNT: 4, // Split into how many
  RESPAWN_TIME: 25000, // Respawn time (ms)
} as const

// AFK detection configuration
export const AFK = {
  WARN_TIME: 30000, // Show warning after 30s no input
  TIMEOUT: 60000, // Mark as AFK after 60s no input
  KICK_TIME: 180000, // Kick after 3 minutes
  DECEL_RATE: 0.95, // AFK deceleration rate
} as const

// Stage configuration (growth phases)
export const STAGE = {
  S0_MAX: 1500, // Newborn stage max mass
  S1_MAX: 3500, // Growth stage max mass
  S2_MAX: 8000, // Dominant stage max mass
  TRANSITION_TIME: 400, // Transition animation duration (ms)
} as const

// Stage visual effects
export const STAGE_EFFECTS = {
  // Stroke width per stage (S0-S3)
  STROKE_WIDTH: [2, 3, 4, 5],
  // Glow alpha per stage (S0-S3)
  GLOW_ALPHA: [0, 0.15, 0.25, 0.4],
  // Glow width per stage (S0-S3)
  GLOW_WIDTH: [0, 8, 12, 18],
  // Camera zoom per stage (1 = normal, >1 = zoom out)
  CAMERA_ZOOM: [1, 1, 1, 1.08],
  // Pulse ring duration (ms)
  PULSE_DURATION: 500,
  // Pulse ring max radius multiplier
  PULSE_MAX_SCALE: 1.5,
  // Screen shake amplitude (pixels)
  SHAKE_AMPLITUDE: 3,
  // Screen shake duration (ms)
  SHAKE_DURATION: 100,
} as const

// Stage names for UI
export const STAGE_NAMES = ['Newborn', 'Growth', 'Dominant', 'Giant'] as const

// Network configuration
export const NETWORK = {
  SYNC_RATE: 10, // State sync frequency (ms)
} as const

// Colors
export const COLORS = {
  BACKGROUND: '#111111',
  GRID: '#222222',
  FOOD: [
    '#ff6b6b', '#feca57', '#48dbfb', '#ff9ff3', '#54a0ff',
    '#5f27cd', '#00d2d3', '#1dd1a1', '#ff9f43', '#ee5a24',
  ],
  PLAYER: [
    '#e74c3c', '#3498db', '#2ecc71', '#f39c12', '#9b59b6',
    '#1abc9c', '#e67e22', '#34495e', '#16a085', '#c0392b',
  ],
} as const

// Calculate mass from radius
export function radiusToMass(radius: number): number {
  return Math.PI * radius * radius
}

// Calculate radius from mass
export function massToRadius(mass: number): number {
  return Math.sqrt(mass / Math.PI)
}

// Calculate speed from mass (larger = slower)
export function getSpeed(mass: number): number {
  const speed = CELL.MAX_SPEED - (mass / 1000)
  return Math.max(CELL.MIN_SPEED, Math.min(CELL.MAX_SPEED, speed))
}
