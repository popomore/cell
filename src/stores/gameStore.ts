import { create } from 'zustand'
import type { Cell, Food, PlayerState, GameStatus, Hotspot, Virus } from '../types'
import { WORLD, FOOD, COLORS, CELL, DEATH, DECAY, HOTSPOT, SKILL, VIRUS, AFK, radiusToMass, massToRadius, getSpeed } from '../constants'

interface GameState {
  // 游戏状态
  status: GameStatus
  playerName: string
  playerId: string

  // 玩家细胞（分裂后可能有多个）
  cells: Cell[]

  // 其他玩家
  players: Map<string, PlayerState>

  // 食物
  foods: Food[]

  // 资源热区
  hotspots: Hotspot[]
  nextHotspotMove: number

  // 病毒
  viruses: Virus[]

  // 鼠标/触摸位置（屏幕坐标）
  mouseX: number
  mouseY: number

  // 触屏控制中心点
  touchCenterX: number
  touchCenterY: number
  isTouching: boolean

  // 存活时间
  startTime: number
  survivalTime: number

  // 上一局数据（用于复活继承）
  lastMass: number

  // AFK 状态
  lastInputTime: number
  isAFK: boolean
  afkWarning: boolean

  // 操作
  setPlayerName: (name: string) => void
  startGame: (name: string) => void
  endGame: () => void
  spawnFragments: (x: number, y: number, mass: number) => void
  updateMousePosition: (x: number, y: number) => void
  setTouchStart: (x: number, y: number) => void
  setTouchEnd: () => void
  updatePlayer: () => void
  checkFoodCollision: () => void
  checkPlayerCollision: () => void
  updateOtherPlayer: (state: PlayerState) => void
  removePlayer: (id: string) => void
  initFoods: () => void
  respawnFood: (id: string) => void
  applyDecay: () => void
  initHotspots: () => void
  updateHotspots: () => void
  // 技能
  split: () => void
  ejectMass: () => void
  mergeCells: () => void
  updateCellVelocity: () => void
  // 兼容性：获取主细胞
  getMainCell: () => Cell | null
  // 病毒
  initViruses: () => void
  checkVirusCollision: () => void
  respawnVirus: (id: string) => void
  // AFK
  resetAFK: () => void
  checkAFK: () => void
}

function generateId(): string {
  return Math.random().toString(36).substring(2, 9)
}

function randomPosition() {
  return {
    x: Math.random() * WORLD.WIDTH,
    y: Math.random() * WORLD.HEIGHT,
  }
}

function randomColor(colors: readonly string[]): string {
  return colors[Math.floor(Math.random() * colors.length)] ?? colors[0] ?? '#ffffff'
}

function generateHotspots(): Hotspot[] {
  const hotspots: Hotspot[] = []
  const margin = HOTSPOT.RADIUS + 100 // 离边界的距离

  for (let i = 0; i < HOTSPOT.COUNT; i++) {
    hotspots.push({
      id: generateId(),
      x: margin + Math.random() * (WORLD.WIDTH - margin * 2),
      y: margin + Math.random() * (WORLD.HEIGHT - margin * 2),
      radius: HOTSPOT.RADIUS,
    })
  }
  return hotspots
}

function getNextHotspotMoveTime(): number {
  const variance = (Math.random() - 0.5) * 2 * HOTSPOT.MOVE_INTERVAL_VARIANCE
  return Date.now() + HOTSPOT.MOVE_INTERVAL + variance
}

function generateViruses(): Virus[] {
  const viruses: Virus[] = []
  const margin = VIRUS.RADIUS + 50

  for (let i = 0; i < VIRUS.COUNT; i++) {
    viruses.push({
      id: generateId(),
      x: margin + Math.random() * (WORLD.WIDTH - margin * 2),
      y: margin + Math.random() * (WORLD.HEIGHT - margin * 2),
      radius: VIRUS.RADIUS,
    })
  }
  return viruses
}

// 生成食物位置，偏向热区
function generateFoodPosition(hotspots: Hotspot[]): { x: number; y: number } {
  // 有一定概率在热区内生成
  if (hotspots.length > 0 && Math.random() < 0.6) {
    // 60% 概率在热区内
    const hotspot = hotspots[Math.floor(Math.random() * hotspots.length)]!
    const angle = Math.random() * Math.PI * 2
    const distance = Math.random() * hotspot.radius
    return {
      x: Math.max(0, Math.min(WORLD.WIDTH, hotspot.x + Math.cos(angle) * distance)),
      y: Math.max(0, Math.min(WORLD.HEIGHT, hotspot.y + Math.sin(angle) * distance)),
    }
  }
  // 40% 概率在普通位置
  return randomPosition()
}

function generateFoods(): Food[] {
  const foods: Food[] = []
  for (let i = 0; i < FOOD.COUNT; i++) {
    const pos = randomPosition()
    foods.push({
      id: generateId(),
      x: pos.x,
      y: pos.y,
      color: randomColor(COLORS.FOOD),
    })
  }
  return foods
}

export const useGameStore = create<GameState>((set, get) => ({
  status: 'start',
  playerName: '',
  playerId: '',
  cells: [],
  players: new Map(),
  foods: [],
  hotspots: [],
  nextHotspotMove: 0,
  viruses: [],
  mouseX: 0,
  mouseY: 0,
  touchCenterX: 0,
  touchCenterY: 0,
  isTouching: false,
  startTime: 0,
  survivalTime: 0,
  lastMass: 0,
  lastInputTime: 0,
  isAFK: false,
  afkWarning: false,

  // 获取主细胞（最大的那个）
  getMainCell: () => {
    const { cells } = get()
    if (cells.length === 0) return null
    return cells.reduce((largest, cell) =>
      cell.radius > largest.radius ? cell : largest
    )
  },

  setPlayerName: (name) => set({ playerName: name }),

  startGame: (name) => {
    const { lastMass } = get()
    const pos = randomPosition()
    const now = Date.now()
    const playerId = generateId()
    const playerColor = randomColor(COLORS.PLAYER)

    // 复活继承：继承上一局质量的一部分
    const inheritedMass = lastMass * DEATH.RESPAWN_INHERIT_RATIO
    const initialMass = radiusToMass(CELL.INITIAL_RADIUS) + inheritedMass
    const initialRadius = massToRadius(initialMass)

    const initialCell: Cell = {
      id: generateId(),
      name,
      x: pos.x,
      y: pos.y,
      radius: initialRadius,
      color: playerColor,
      spawnTime: now,
    }
    set({
      status: 'playing',
      playerName: name,
      playerId,
      cells: [initialCell],
      foods: generateFoods(),
      hotspots: generateHotspots(),
      nextHotspotMove: getNextHotspotMoveTime(),
      viruses: generateViruses(),
      startTime: now,
      survivalTime: 0,
      lastInputTime: now,
      isAFK: false,
      afkWarning: false,
    })
  },

  endGame: () => {
    const { cells } = get()
    // 保存死亡时的总质量，用于下次复活继承
    const totalMass = cells.reduce((sum, cell) => sum + radiusToMass(cell.radius), 0)
    set({
      status: 'gameover',
      cells: [],
      lastMass: totalMass,
    })
  },

  // 生成死亡碎片
  spawnFragments: (x, y, mass) => {
    const { foods } = get()
    const fragmentMass = mass / DEATH.FRAGMENT_COUNT
    const fragmentRadius = massToRadius(fragmentMass) * 0.5 // 碎片半径
    const newFragments: Food[] = []

    for (let i = 0; i < DEATH.FRAGMENT_COUNT; i++) {
      const angle = (i / DEATH.FRAGMENT_COUNT) * Math.PI * 2
      const distance = 30 + Math.random() * 50 // 随机散开距离
      newFragments.push({
        id: generateId(),
        x: x + Math.cos(angle) * distance,
        y: y + Math.sin(angle) * distance,
        color: randomColor(COLORS.FOOD),
        radius: Math.max(FOOD.RADIUS, fragmentRadius),
        value: fragmentMass / 10, // 碎片价值
      })
    }

    set({ foods: [...foods, ...newFragments] })
  },

  updateMousePosition: (x, y) => set({ mouseX: x, mouseY: y }),

  setTouchStart: (x, y) => set({
    touchCenterX: x,
    touchCenterY: y,
    mouseX: x,
    mouseY: y,
    isTouching: true
  }),

  setTouchEnd: () => set({ isTouching: false }),

  updatePlayer: () => {
    const { cells, mouseX, mouseY, touchCenterX, touchCenterY, isTouching, status, isAFK } = get()
    if (cells.length === 0 || status !== 'playing') return

    // 计算控制中心点
    // 触屏模式：以触摸起始点为中心
    // 鼠标模式：以屏幕中心为中心
    const centerX = isTouching ? touchCenterX : window.innerWidth / 2
    const centerY = isTouching ? touchCenterY : window.innerHeight / 2

    // 计算从中心到当前位置的方向向量
    const dx = mouseX - centerX
    const dy = mouseY - centerY
    const distance = Math.sqrt(dx * dx + dy * dy)

    // 更新所有细胞
    const updatedCells = cells.map(cell => {
      // 根据质量计算速度
      const mass = radiusToMass(cell.radius)
      const speed = getSpeed(mass)

      let newX = cell.x
      let newY = cell.y

      // 处理弹射速度（分裂后的惯性）
      if (cell.vx || cell.vy) {
        newX += cell.vx ?? 0
        newY += cell.vy ?? 0
      }

      // AFK 时不响应移动输入，只保留惯性
      if (!isAFK && distance >= 10) {
        const nx = dx / distance
        const ny = dy / distance
        newX += nx * speed
        newY += ny * speed
      }

      // 边界限制
      newX = Math.max(cell.radius, Math.min(WORLD.WIDTH - cell.radius, newX))
      newY = Math.max(cell.radius, Math.min(WORLD.HEIGHT - cell.radius, newY))

      return {
        ...cell,
        x: newX,
        y: newY,
      }
    })

    set({ cells: updatedCells })
  },

  checkFoodCollision: () => {
    const { cells, foods, hotspots } = get()
    if (cells.length === 0) return

    let newFoods = [...foods]
    const updatedCells = cells.map(cell => {
      let massGained = 0
      const remainingFoods: Food[] = []

      for (const food of newFoods) {
        const dx = cell.x - food.x
        const dy = cell.y - food.y
        const distance = Math.sqrt(dx * dx + dy * dy)
        const foodRadius = food.radius ?? FOOD.RADIUS

        if (distance < cell.radius + foodRadius * 0.5) {
          // 吃到食物/碎片
          const foodValue = food.value ?? FOOD.VALUE
          massGained += foodValue

          // 如果是碎片（有 value 属性），不生成新食物
          if (!food.value) {
            const pos = generateFoodPosition(hotspots)
            remainingFoods.push({
              id: generateId(),
              x: pos.x,
              y: pos.y,
              color: randomColor(COLORS.FOOD),
            })
          }
        } else {
          remainingFoods.push(food)
        }
      }

      newFoods = remainingFoods

      if (massGained > 0) {
        const currentMass = radiusToMass(cell.radius)
        const newMass = currentMass + massGained * 50
        const newRadius = massToRadius(newMass)
        return { ...cell, radius: newRadius }
      }
      return cell
    })

    set({ cells: updatedCells, foods: newFoods })
  },

  checkPlayerCollision: () => {
    const { cells, players, endGame, spawnFragments } = get()
    if (cells.length === 0) return

    const now = Date.now()
    let updatedCells = [...cells]
    const playersToRemove: string[] = []

    for (const cell of updatedCells) {
      // 检查此细胞是否在新手保护期内
      const isCellProtected = now - cell.spawnTime < CELL.SPAWN_PROTECT_TIME

      for (const [id, other] of players) {
        const dx = cell.x - other.x
        const dy = cell.y - other.y
        const distance = Math.sqrt(dx * dx + dy * dy)

        // 检查是否发生碰撞
        if (distance < cell.radius + other.radius) {
          // 检查对方是否在新手保护期内
          const isOtherProtected = now - other.spawnTime < CELL.SPAWN_PROTECT_TIME

          if (cell.radius > other.radius * CELL.EAT_RATIO && !isOtherProtected) {
            // 我方吃掉对方（对方不在保护期内）
            const currentMass = radiusToMass(cell.radius)
            const otherMass = radiusToMass(other.radius)

            // 只获得 70% 质量，30% 爆散成碎片
            const gainedMass = otherMass * DEATH.GAIN_RATIO
            const fragmentMass = otherMass * DEATH.SPLIT_RATIO

            const newMass = currentMass + gainedMass
            const newRadius = massToRadius(newMass)

            // 生成死亡碎片
            spawnFragments(other.x, other.y, fragmentMass)

            // 更新吃到的细胞
            updatedCells = updatedCells.map(c =>
              c.id === cell.id ? { ...c, radius: newRadius } : c
            )
            playersToRemove.push(id)
          } else if (other.radius > cell.radius * CELL.EAT_RATIO && !isCellProtected) {
            // 此细胞被吃掉（不在保护期内）
            // 生成死亡碎片
            const cellMass = radiusToMass(cell.radius)
            spawnFragments(cell.x, cell.y, cellMass * DEATH.SPLIT_RATIO)

            // 移除此细胞
            updatedCells = updatedCells.filter(c => c.id !== cell.id)

            // 如果所有细胞都被吃掉，游戏结束
            if (updatedCells.length === 0) {
              endGame()
              return
            }
          }
        }
      }
    }

    // 移除被吃掉的玩家
    if (playersToRemove.length > 0) {
      const newPlayers = new Map(players)
      for (const id of playersToRemove) {
        newPlayers.delete(id)
      }
      set({ players: newPlayers, cells: updatedCells })
    } else {
      set({ cells: updatedCells })
    }
  },

  updateOtherPlayer: (state) => {
    const { players, playerId } = get()
    // 不要添加自己
    if (state.id === playerId) return

    const newPlayers = new Map(players)
    newPlayers.set(state.id, state)
    set({ players: newPlayers })
  },

  removePlayer: (id) => {
    const { players } = get()
    const newPlayers = new Map(players)
    newPlayers.delete(id)
    set({ players: newPlayers })
  },

  initFoods: () => {
    set({ foods: generateFoods() })
  },

  respawnFood: (id) => {
    const { foods } = get()
    const pos = randomPosition()
    const newFood: Food = {
      id,
      x: pos.x,
      y: pos.y,
      color: randomColor(COLORS.FOOD),
    }
    set({ foods: [...foods.filter(f => f.id !== id), newFood] })
  },

  // 质量衰减
  applyDecay: () => {
    const { cells, status } = get()
    if (cells.length === 0 || status !== 'playing') return

    const updatedCells = cells.map(cell => {
      const mass = radiusToMass(cell.radius)

      // 小体型不衰减
      if (mass < DECAY.START_MASS) return cell

      // 计算衰减率
      let decayRate = 0
      if (mass >= DECAY.HIGH_MASS) {
        decayRate = DECAY.RATE_HIGH
      } else {
        decayRate = DECAY.RATE_MID
      }

      // 应用衰减
      const newMass = Math.max(DECAY.MIN_MASS, mass * (1 - decayRate))
      const newRadius = massToRadius(newMass)

      return { ...cell, radius: newRadius }
    })

    set({ cells: updatedCells })
  },

  // 初始化热区
  initHotspots: () => {
    set({
      hotspots: generateHotspots(),
      nextHotspotMove: getNextHotspotMoveTime(),
    })
  },

  // 更新热区（迁移）
  updateHotspots: () => {
    const { nextHotspotMove, status } = get()
    if (status !== 'playing') return

    const now = Date.now()
    if (now >= nextHotspotMove) {
      // 迁移热区
      set({
        hotspots: generateHotspots(),
        nextHotspotMove: getNextHotspotMoveTime(),
      })
    }
  },

  // 分裂技能 (Space)
  split: () => {
    const { cells, mouseX, mouseY, touchCenterX, touchCenterY, isTouching, status } = get()
    if (cells.length === 0 || status !== 'playing') return
    if (cells.length >= SKILL.SPLIT_MAX_COUNT) return

    const now = Date.now()

    // 计算分裂方向
    const centerX = isTouching ? touchCenterX : window.innerWidth / 2
    const centerY = isTouching ? touchCenterY : window.innerHeight / 2
    const dx = mouseX - centerX
    const dy = mouseY - centerY
    const distance = Math.sqrt(dx * dx + dy * dy)

    if (distance < 1) return

    const nx = dx / distance
    const ny = dy / distance

    const newCells: Cell[] = []

    for (const cell of cells) {
      const mass = radiusToMass(cell.radius)

      // 质量太小不能分裂
      if (mass < SKILL.SPLIT_MIN_MASS * 2) {
        newCells.push(cell)
        continue
      }

      // 分裂后的质量
      const halfMass = mass / 2
      const newRadius = massToRadius(halfMass)

      // 原细胞变小
      newCells.push({
        ...cell,
        radius: newRadius,
        mergeTime: now + SKILL.MERGE_DELAY,
      })

      // 新细胞弹射出去
      newCells.push({
        id: generateId(),
        name: cell.name,
        x: cell.x + nx * cell.radius,
        y: cell.y + ny * cell.radius,
        radius: newRadius,
        color: cell.color,
        spawnTime: cell.spawnTime, // 继承出生时间
        vx: nx * SKILL.SPLIT_SPEED,
        vy: ny * SKILL.SPLIT_SPEED,
        mergeTime: now + SKILL.MERGE_DELAY,
      })
    }

    set({ cells: newCells })
  },

  // 喷射质量 (W)
  ejectMass: () => {
    const { cells, foods, mouseX, mouseY, touchCenterX, touchCenterY, isTouching, status } = get()
    if (cells.length === 0 || status !== 'playing') return

    // 获取最大的细胞
    const mainCell = cells.reduce((largest, cell) =>
      cell.radius > largest.radius ? cell : largest
    )

    const mass = radiusToMass(mainCell.radius)
    if (mass < SKILL.EJECT_MIN_MASS) return

    // 计算喷射方向
    const centerX = isTouching ? touchCenterX : window.innerWidth / 2
    const centerY = isTouching ? touchCenterY : window.innerHeight / 2
    const dx = mouseX - centerX
    const dy = mouseY - centerY
    const distance = Math.sqrt(dx * dx + dy * dy)

    if (distance < 1) return

    const nx = dx / distance
    const ny = dy / distance

    // 创建喷射物
    const ejectRadius = massToRadius(SKILL.EJECT_MASS)
    const ejectedFood: Food = {
      id: generateId(),
      x: mainCell.x + nx * (mainCell.radius + ejectRadius),
      y: mainCell.y + ny * (mainCell.radius + ejectRadius),
      color: mainCell.color,
      radius: ejectRadius,
      value: SKILL.EJECT_MASS / 10,
    }

    // 减少细胞质量
    const newMass = mass - SKILL.EJECT_MASS
    const newRadius = massToRadius(newMass)

    const updatedCells = cells.map(cell =>
      cell.id === mainCell.id ? { ...cell, radius: newRadius } : cell
    )

    set({
      cells: updatedCells,
      foods: [...foods, ejectedFood],
    })
  },

  // 合并自己的细胞
  mergeCells: () => {
    const { cells, status } = get()
    if (cells.length <= 1 || status !== 'playing') return

    const now = Date.now()
    let mergedCells = [...cells]
    let hasChange = true

    while (hasChange) {
      hasChange = false

      for (let i = 0; i < mergedCells.length; i++) {
        const cellA = mergedCells[i]
        if (!cellA) continue

        for (let j = i + 1; j < mergedCells.length; j++) {
          const cellB = mergedCells[j]
          if (!cellB) continue

          // 检查是否都过了合并延迟
          if (cellA.mergeTime && cellA.mergeTime > now) continue
          if (cellB.mergeTime && cellB.mergeTime > now) continue

          // 检查是否碰撞
          const dx = cellA.x - cellB.x
          const dy = cellA.y - cellB.y
          const distance = Math.sqrt(dx * dx + dy * dy)

          if (distance < (cellA.radius + cellB.radius) * 0.8) {
            // 合并
            const massA = radiusToMass(cellA.radius)
            const massB = radiusToMass(cellB.radius)
            const newMass = massA + massB
            const newRadius = massToRadius(newMass)

            // 保留较大的那个
            const bigger = cellA.radius >= cellB.radius ? cellA : cellB
            const merged: Cell = {
              ...bigger,
              radius: newRadius,
              x: (cellA.x * massA + cellB.x * massB) / newMass,
              y: (cellA.y * massA + cellB.y * massB) / newMass,
              mergeTime: undefined,
            }

            // 移除被合并的，更新合并后的
            mergedCells = mergedCells.filter((_, idx) => idx !== i && idx !== j)
            mergedCells.push(merged)
            hasChange = true
            break
          }
        }

        if (hasChange) break
      }
    }

    if (mergedCells.length !== cells.length) {
      set({ cells: mergedCells })
    }
  },

  // 更新细胞弹射速度（衰减）
  updateCellVelocity: () => {
    const { cells, status } = get()
    if (cells.length === 0 || status !== 'playing') return

    const updatedCells = cells.map(cell => {
      if (!cell.vx && !cell.vy) return cell

      const vx = (cell.vx ?? 0) * SKILL.SPLIT_DECAY
      const vy = (cell.vy ?? 0) * SKILL.SPLIT_DECAY

      // 速度太小就停止
      if (Math.abs(vx) < 0.1 && Math.abs(vy) < 0.1) {
        return { ...cell, vx: undefined, vy: undefined }
      }

      return { ...cell, vx, vy }
    })

    set({ cells: updatedCells })
  },

  // 初始化病毒
  initViruses: () => {
    set({ viruses: generateViruses() })
  },

  // 检查病毒碰撞
  checkVirusCollision: () => {
    const { cells, viruses, status } = get()
    if (cells.length === 0 || status !== 'playing') return

    const now = Date.now()
    let newCells = [...cells]
    const virusesToRemove: string[] = []

    for (const virus of viruses) {
      for (let i = 0; i < newCells.length; i++) {
        const cell = newCells[i]
        if (!cell) continue

        const dx = cell.x - virus.x
        const dy = cell.y - virus.y
        const distance = Math.sqrt(dx * dx + dy * dy)

        // 检查碰撞
        if (distance < cell.radius + virus.radius * 0.5) {
          const mass = radiusToMass(cell.radius)

          // 质量足够大才会被病毒分裂
          if (mass >= VIRUS.SPLIT_MASS) {
            // 细胞被分裂
            const splitMass = mass / VIRUS.SPLIT_COUNT
            const splitRadius = massToRadius(splitMass)

            // 移除原细胞
            newCells = newCells.filter((_, idx) => idx !== i)

            // 创建分裂后的细胞
            for (let j = 0; j < VIRUS.SPLIT_COUNT; j++) {
              const angle = (j / VIRUS.SPLIT_COUNT) * Math.PI * 2
              const speed = SKILL.SPLIT_SPEED * 0.8

              newCells.push({
                id: generateId(),
                name: cell.name,
                x: cell.x + Math.cos(angle) * splitRadius,
                y: cell.y + Math.sin(angle) * splitRadius,
                radius: splitRadius,
                color: cell.color,
                spawnTime: cell.spawnTime,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                mergeTime: now + SKILL.MERGE_DELAY,
              })
            }

            // 标记病毒需要移除
            virusesToRemove.push(virus.id)
            break
          } else if (cell.radius > virus.radius) {
            // 小细胞吃掉病毒
            virusesToRemove.push(virus.id)
          }
        }
      }
    }

    // 移除被碰到的病毒（稍后重生）
    if (virusesToRemove.length > 0) {
      const newViruses = viruses.filter(v => !virusesToRemove.includes(v.id))

      // 延迟重生病毒
      for (const id of virusesToRemove) {
        setTimeout(() => {
          useGameStore.getState().respawnVirus(id)
        }, VIRUS.RESPAWN_TIME)
      }

      set({ cells: newCells, viruses: newViruses })
    } else if (newCells.length !== cells.length) {
      set({ cells: newCells })
    }
  },

  // 重生病毒
  respawnVirus: (id) => {
    const { viruses, status } = get()
    if (status !== 'playing') return

    const margin = VIRUS.RADIUS + 50
    const newVirus: Virus = {
      id,
      x: margin + Math.random() * (WORLD.WIDTH - margin * 2),
      y: margin + Math.random() * (WORLD.HEIGHT - margin * 2),
      radius: VIRUS.RADIUS,
    }

    set({ viruses: [...viruses, newVirus] })
  },

  // 重置 AFK 状态（用户有输入时调用）
  resetAFK: () => {
    set({
      lastInputTime: Date.now(),
      isAFK: false,
      afkWarning: false,
    })
  },

  // 检查 AFK 状态
  checkAFK: () => {
    const { status, lastInputTime, isAFK, afkWarning, endGame } = get()
    if (status !== 'playing') return

    const now = Date.now()
    const idleTime = now - lastInputTime

    // 超过踢出时间，结束游戏
    if (idleTime >= AFK.KICK_TIME) {
      endGame()
      return
    }

    // 超过 AFK 时间，标记为 AFK
    if (idleTime >= AFK.TIMEOUT && !isAFK) {
      set({ isAFK: true })
      return
    }

    // 超过警告时间，显示警告
    if (idleTime >= AFK.WARN_TIME && !afkWarning) {
      set({ afkWarning: true })
      return
    }
  },
}))
