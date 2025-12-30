// 游戏世界配置
export const WORLD = {
  WIDTH: 4000,
  HEIGHT: 4000,
} as const

// 细胞配置
export const CELL = {
  INITIAL_RADIUS: 20,
  MIN_RADIUS: 10,
  MAX_SPEED: 8,
  MIN_SPEED: 2,
  EAT_RATIO: 1.25, // 需要比目标大 25% 才能吞噬
} as const

// 食物配置
export const FOOD = {
  RADIUS: 8,
  COUNT: 800,
  VALUE: 5, // 吃一个食物增加的质量
} as const

// 网络配置
export const NETWORK = {
  SYNC_RATE: 50, // ms, 状态同步频率
} as const

// 颜色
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

// 计算半径对应的质量
export function radiusToMass(radius: number): number {
  return Math.PI * radius * radius
}

// 计算质量对应的半径
export function massToRadius(mass: number): number {
  return Math.sqrt(mass / Math.PI)
}

// 根据质量计算速度（质量越大速度越慢）
export function getSpeed(mass: number): number {
  const speed = CELL.MAX_SPEED - (mass / 1000)
  return Math.max(CELL.MIN_SPEED, Math.min(CELL.MAX_SPEED, speed))
}
