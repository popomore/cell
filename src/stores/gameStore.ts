import { create } from 'zustand'
import type { Cell, Food, PlayerState, GameStatus } from '../types'
import { WORLD, FOOD, COLORS, CELL, radiusToMass, massToRadius, getSpeed } from '../constants'

interface GameState {
  // 游戏状态
  status: GameStatus
  playerName: string

  // 玩家细胞
  player: Cell | null

  // 其他玩家
  players: Map<string, PlayerState>

  // 食物
  foods: Food[]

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

  // 操作
  setPlayerName: (name: string) => void
  startGame: (name: string) => void
  endGame: () => void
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
  player: null,
  players: new Map(),
  foods: [],
  mouseX: 0,
  mouseY: 0,
  touchCenterX: 0,
  touchCenterY: 0,
  isTouching: false,
  startTime: 0,
  survivalTime: 0,

  setPlayerName: (name) => set({ playerName: name }),

  startGame: (name) => {
    const pos = randomPosition()
    const player: Cell = {
      id: generateId(),
      name,
      x: pos.x,
      y: pos.y,
      radius: CELL.INITIAL_RADIUS,
      color: randomColor(COLORS.PLAYER),
    }
    set({
      status: 'playing',
      playerName: name,
      player,
      foods: generateFoods(),
      startTime: Date.now(),
      survivalTime: 0,
    })
  },

  endGame: () => {
    set({
      status: 'gameover',
      player: null,
    })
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
    const { player, mouseX, mouseY, touchCenterX, touchCenterY, isTouching, status } = get()
    if (!player || status !== 'playing') return

    // 计算控制中心点
    // 触屏模式：以触摸起始点为中心
    // 鼠标模式：以屏幕中心为中心
    const centerX = isTouching ? touchCenterX : window.innerWidth / 2
    const centerY = isTouching ? touchCenterY : window.innerHeight / 2

    // 计算从中心到当前位置的方向向量
    const dx = mouseX - centerX
    const dy = mouseY - centerY
    const distance = Math.sqrt(dx * dx + dy * dy)

    if (distance < 10) return // 死区（触屏需要大一点）

    // 归一化方向
    const nx = dx / distance
    const ny = dy / distance

    // 根据质量计算速度
    const mass = radiusToMass(player.radius)
    const speed = getSpeed(mass)

    // 更新位置
    let newX = player.x + nx * speed
    let newY = player.y + ny * speed

    // 边界限制
    newX = Math.max(player.radius, Math.min(WORLD.WIDTH - player.radius, newX))
    newY = Math.max(player.radius, Math.min(WORLD.HEIGHT - player.radius, newY))

    set({
      player: {
        ...player,
        x: newX,
        y: newY,
      },
    })
  },

  checkFoodCollision: () => {
    const { player, foods } = get()
    if (!player) return

    const newFoods: Food[] = []
    let massGained = 0

    for (const food of foods) {
      const dx = player.x - food.x
      const dy = player.y - food.y
      const distance = Math.sqrt(dx * dx + dy * dy)

      if (distance < player.radius) {
        // 吃到食物
        massGained += FOOD.VALUE
        // 生成新食物替换
        const pos = randomPosition()
        newFoods.push({
          id: generateId(),
          x: pos.x,
          y: pos.y,
          color: randomColor(COLORS.FOOD),
        })
      } else {
        newFoods.push(food)
      }
    }

    if (massGained > 0) {
      const currentMass = radiusToMass(player.radius)
      const newMass = currentMass + massGained * 50 // 食物给予的质量
      const newRadius = massToRadius(newMass)

      set({
        player: {
          ...player,
          radius: newRadius,
        },
        foods: newFoods,
      })
    }
  },

  checkPlayerCollision: () => {
    const { player, players, endGame } = get()
    if (!player) return

    for (const [id, other] of players) {
      const dx = player.x - other.x
      const dy = player.y - other.y
      const distance = Math.sqrt(dx * dx + dy * dy)

      // 检查是否发生碰撞
      if (distance < player.radius + other.radius) {
        if (player.radius > other.radius * CELL.EAT_RATIO) {
          // 我方吃掉对方
          const currentMass = radiusToMass(player.radius)
          const otherMass = radiusToMass(other.radius)
          const newMass = currentMass + otherMass
          const newRadius = massToRadius(newMass)

          set({
            player: {
              ...player,
              radius: newRadius,
            },
          })
          // 移除被吃掉的玩家（实际会由服务器处理）
          const newPlayers = new Map(players)
          newPlayers.delete(id)
          set({ players: newPlayers })
        } else if (other.radius > player.radius * CELL.EAT_RATIO) {
          // 我方被吃掉
          endGame()
          return
        }
      }
    }
  },

  updateOtherPlayer: (state) => {
    const { players, player } = get()
    // 不要添加自己
    if (player && state.id === player.id) return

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
}))
