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
  SPAWN_PROTECT_TIME: 5000, // 新手保护时间 (ms)
} as const

// 死亡与复活配置
export const DEATH = {
  GAIN_RATIO: 0.70, // 吞噬者获得的质量比例
  SPLIT_RATIO: 0.30, // 爆散成碎片的比例
  FRAGMENT_COUNT: 8, // 碎片数量
  RESPAWN_INHERIT_RATIO: 0.10, // 复活继承质量比例
} as const

// 质量衰减配置
export const DECAY = {
  START_MASS: 100, // 开始衰减的质量阈值
  HIGH_MASS: 200, // 高衰减阈值
  RATE_MID: 0.0005, // 中体型衰减率 (每帧)
  RATE_HIGH: 0.0015, // 大体型衰减率 (每帧)
  MIN_MASS: 100, // 衰减到的最小质量 (不会低于起始阈值)
} as const

// 食物配置
export const FOOD = {
  RADIUS: 8,
  COUNT: 800,
  VALUE: 5, // 吃一个食物增加的质量
} as const

// 资源热区配置
export const HOTSPOT = {
  COUNT: 3, // 热区数量
  RADIUS: 400, // 热区半径
  FOOD_MULTIPLIER: 3, // 热区内食物密度倍数
  MOVE_INTERVAL: 90000, // 热区迁移间隔 (ms)
  MOVE_INTERVAL_VARIANCE: 30000, // 迁移间隔随机变化范围
} as const

// 技能配置
export const SKILL = {
  // 分裂
  SPLIT_MIN_MASS: 35, // 最小分裂质量
  SPLIT_SPEED: 15, // 分裂弹射速度
  SPLIT_DECAY: 0.95, // 弹射速度衰减
  SPLIT_MAX_COUNT: 16, // 最大分裂数量
  MERGE_DELAY: 15000, // 合并延迟 (ms)

  // 喷射质量
  EJECT_MASS: 15, // 喷射的质量
  EJECT_SPEED: 20, // 喷射速度
  EJECT_MIN_MASS: 40, // 最小喷射质量要求
} as const

// 病毒配置
export const VIRUS = {
  COUNT: 10, // 病毒数量
  RADIUS: 40, // 病毒半径
  SPLIT_MASS: 150, // 触发分裂的最小质量
  SPLIT_COUNT: 4, // 分裂成几个
  RESPAWN_TIME: 30000, // 重生时间 (ms)
} as const

// AFK 检测配置
export const AFK = {
  WARN_TIME: 10000, // 10秒无输入显示警告
  TIMEOUT: 30000, // 30秒无输入标记为 AFK
  KICK_TIME: 120000, // 120秒踢出房间
  DECEL_RATE: 0.95, // AFK 时的减速率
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
