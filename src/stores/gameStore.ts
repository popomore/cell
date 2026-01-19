import { create } from 'zustand'
import type { Cell, Food, PlayerState, GameStatus, Hotspot, Virus, Stage, StageState, PulseRing, ScreenShake } from '../types'
import { WORLD, FOOD, COLORS, CELL, DEATH, DECAY, HOTSPOT, SKILL, VIRUS, AFK, STAGE, STAGE_EFFECTS, NETWORK, radiusToMass, massToRadius, getSpeed } from '../constants'

interface GameState {
  // Game state
  status: GameStatus
  playerName: string
  playerId: string

  // Player cells (can have multiple after split)
  cells: Cell[]

  // Other players
  players: Map<string, PlayerState>

  // Food
  foods: Food[]

  // Resource hotspots
  hotspots: Hotspot[]
  nextHotspotMove: number

  // Viruses
  viruses: Virus[]

  // Mouse/touch position (screen coordinates)
  mouseX: number
  mouseY: number

  // Touch control center point
  touchCenterX: number
  touchCenterY: number
  isTouching: boolean

  // Survival time
  startTime: number
  survivalTime: number

  // Last game data (for respawn inheritance)
  lastMass: number

  // AFK state
  lastInputTime: number
  isAFK: boolean
  afkWarning: boolean

  // Stage state
  stageState: StageState
  pulseRings: PulseRing[]
  screenShake: ScreenShake | null

  // Network
  broadcastDelay: number
  networkLatency: number // Average network latency in ms
  latencyToServer: number // Average latency from client to server (ms)
  latencyFromServer: number // Average latency from server to client (ms)

  // Actions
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
  // Skills
  split: () => void
  ejectMass: () => void
  mergeCells: () => void
  updateCellVelocity: () => void
  // Compatibility: get main cell
  getMainCell: () => Cell | null
  // Viruses
  initViruses: () => void
  checkVirusCollision: () => void
  respawnVirus: (id: string) => void
  // AFK
  resetAFK: () => void
  checkAFK: () => void
  // Stage
  updateStage: () => void
  triggerPulseRing: (x: number, y: number, radius: number, color: string) => void
  triggerScreenShake: () => void
  updatePulseRings: () => void
  updateScreenShake: () => void
}

function generateId(): string {
  return Math.random().toString(36).substring(2, 9)
}

// Calculate stage from mass
function getStageFromMass(mass: number): Stage {
  if (mass < STAGE.S0_MAX) return 0
  if (mass < STAGE.S1_MAX) return 1
  if (mass < STAGE.S2_MAX) return 2
  return 3
}

// Initial stage state
function createInitialStageState(): StageState {
  return {
    current: 0,
    previous: 0,
    transitionProgress: 1,
    transitionStart: 0,
    justUpgraded: false,
  }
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
  const margin = HOTSPOT.RADIUS + 100 // Distance from boundary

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

// Generate food position, biased towards hotspots
function generateFoodPosition(hotspots: Hotspot[]): { x: number; y: number } {
  // Chance to spawn inside hotspot
  if (hotspots.length > 0 && Math.random() < 0.6) {
    // 60% chance inside hotspot
    const hotspot = hotspots[Math.floor(Math.random() * hotspots.length)]!
    const angle = Math.random() * Math.PI * 2
    const distance = Math.random() * hotspot.radius
    return {
      x: Math.max(0, Math.min(WORLD.WIDTH, hotspot.x + Math.cos(angle) * distance)),
      y: Math.max(0, Math.min(WORLD.HEIGHT, hotspot.y + Math.sin(angle) * distance)),
    }
  }
  // 40% chance at random position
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
  stageState: createInitialStageState(),
  pulseRings: [],
  screenShake: null,
  broadcastDelay: NETWORK.SYNC_RATE,
  networkLatency: 0,
  latencyToServer: 0,
  latencyFromServer: 0,

  // Get main cell (the largest one)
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

    // Respawn inheritance: inherit part of last game's mass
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
      stageState: createInitialStageState(),
      pulseRings: [],
      screenShake: null,
    })
  },

  endGame: () => {
    const { cells } = get()
    // Save total mass at death for respawn inheritance
    const totalMass = cells.reduce((sum, cell) => sum + radiusToMass(cell.radius), 0)
    set({
      status: 'gameover',
      cells: [],
      lastMass: totalMass,
    })
  },

  // Spawn death fragments
  spawnFragments: (x, y, mass) => {
    const { foods } = get()
    const fragmentMass = mass / DEATH.FRAGMENT_COUNT
    const fragmentRadius = massToRadius(fragmentMass) * 0.5 // Fragment radius
    const newFragments: Food[] = []

    for (let i = 0; i < DEATH.FRAGMENT_COUNT; i++) {
      const angle = (i / DEATH.FRAGMENT_COUNT) * Math.PI * 2
      const distance = 30 + Math.random() * 50 // Random scatter distance
      newFragments.push({
        id: generateId(),
        x: x + Math.cos(angle) * distance,
        y: y + Math.sin(angle) * distance,
        color: randomColor(COLORS.FOOD),
        radius: Math.max(FOOD.RADIUS, fragmentRadius),
        value: fragmentMass / 10, // Fragment value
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

    // Calculate control center point
    // Touch mode: use touch start point as center
    // Mouse mode: use screen center
    const centerX = isTouching ? touchCenterX : window.innerWidth / 2
    const centerY = isTouching ? touchCenterY : window.innerHeight / 2

    // Calculate direction vector from center to current position
    const dx = mouseX - centerX
    const dy = mouseY - centerY
    const distance = Math.sqrt(dx * dx + dy * dy)

    // Update all cells
    const updatedCells = cells.map(cell => {
      // Calculate speed based on mass
      const mass = radiusToMass(cell.radius)
      const speed = getSpeed(mass)

      let newX = cell.x
      let newY = cell.y

      // Handle ejection velocity (inertia after split)
      if (cell.vx || cell.vy) {
        newX += cell.vx ?? 0
        newY += cell.vy ?? 0
      }

      // Don't respond to movement input when AFK, only keep inertia
      if (!isAFK && distance >= 10) {
        const nx = dx / distance
        const ny = dy / distance
        newX += nx * speed
        newY += ny * speed
      }

      // Boundary limit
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
          // Ate food/fragment
          const foodValue = food.value ?? FOOD.VALUE
          massGained += foodValue

          // If it's a fragment (has value property), don't spawn new food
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
    const { cells, players, endGame, spawnFragments, triggerScreenShake } = get()
    if (cells.length === 0) return

    const now = Date.now()
    let updatedCells = [...cells]
    const playersToRemove: string[] = []

    for (const cell of updatedCells) {
      // Check if this cell is in spawn protection
      const isCellProtected = now - cell.spawnTime < CELL.SPAWN_PROTECT_TIME

      for (const [id, other] of players) {
        const dx = cell.x - other.x
        const dy = cell.y - other.y
        const distance = Math.sqrt(dx * dx + dy * dy)

        // Check for collision
        if (distance < cell.radius + other.radius) {
          // Check if other is in spawn protection
          const isOtherProtected = now - other.spawnTime < CELL.SPAWN_PROTECT_TIME

          if (cell.radius > other.radius * CELL.EAT_RATIO && !isOtherProtected) {
            // We eat the other (other not protected)
            const currentMass = radiusToMass(cell.radius)
            const otherMass = radiusToMass(other.radius)

            // Only gain 70% mass, 30% scattered as fragments
            const gainedMass = otherMass * DEATH.GAIN_RATIO
            const fragmentMass = otherMass * DEATH.SPLIT_RATIO

            const newMass = currentMass + gainedMass
            const newRadius = massToRadius(newMass)

            // Spawn death fragments
            spawnFragments(other.x, other.y, fragmentMass)

            // Trigger screen shake on eating player
            triggerScreenShake()

            // Update the cell that ate
            updatedCells = updatedCells.map(c =>
              c.id === cell.id ? { ...c, radius: newRadius } : c
            )
            playersToRemove.push(id)
          } else if (other.radius > cell.radius * CELL.EAT_RATIO && !isCellProtected) {
            // This cell gets eaten (not protected)
            // Spawn death fragments
            const cellMass = radiusToMass(cell.radius)
            spawnFragments(cell.x, cell.y, cellMass * DEATH.SPLIT_RATIO)

            // Remove this cell
            updatedCells = updatedCells.filter(c => c.id !== cell.id)

            // If all cells eaten, game over
            if (updatedCells.length === 0) {
              endGame()
              return
            }
          }
        }
      }
    }

    // Remove eaten players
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
    // Don't add self
    if (state.id === playerId) return

    // Calculate network latency if timestamp is available
    if (state.sentAt) {
      const latency = Date.now() - state.sentAt
      // Update latency with exponential moving average (EMA)
      const { networkLatency } = get()
      const alpha = 0.1 // Smoothing factor
      const newLatency = networkLatency === 0
        ? latency
        : networkLatency * (1 - alpha) + latency * alpha
      set({ networkLatency: Math.round(newLatency) })
    }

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

  // Mass decay
  applyDecay: () => {
    const { cells, status } = get()
    if (cells.length === 0 || status !== 'playing') return

    const updatedCells = cells.map(cell => {
      const mass = radiusToMass(cell.radius)

      // Small cells don't decay
      if (mass < DECAY.START_MASS) return cell

      // Calculate decay rate
      let decayRate = 0
      if (mass >= DECAY.HIGH_MASS) {
        decayRate = DECAY.RATE_HIGH
      } else {
        decayRate = DECAY.RATE_MID
      }

      // Apply decay
      const newMass = Math.max(DECAY.MIN_MASS, mass * (1 - decayRate))
      const newRadius = massToRadius(newMass)

      return { ...cell, radius: newRadius }
    })

    set({ cells: updatedCells })
  },

  // Initialize hotspots
  initHotspots: () => {
    set({
      hotspots: generateHotspots(),
      nextHotspotMove: getNextHotspotMoveTime(),
    })
  },

  // Update hotspots (migration)
  updateHotspots: () => {
    const { nextHotspotMove, status } = get()
    if (status !== 'playing') return

    const now = Date.now()
    if (now >= nextHotspotMove) {
      // Migrate hotspots
      set({
        hotspots: generateHotspots(),
        nextHotspotMove: getNextHotspotMoveTime(),
      })
    }
  },

  // Split skill (Space)
  split: () => {
    const { cells, mouseX, mouseY, touchCenterX, touchCenterY, isTouching, status } = get()
    if (cells.length === 0 || status !== 'playing') return
    if (cells.length >= SKILL.SPLIT_MAX_COUNT) return

    const now = Date.now()

    // Calculate split direction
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

      // Too small to split
      if (mass < SKILL.SPLIT_MIN_MASS * 2) {
        newCells.push(cell)
        continue
      }

      // Mass after split
      const halfMass = mass / 2
      const newRadius = massToRadius(halfMass)

      // Original cell shrinks
      newCells.push({
        ...cell,
        radius: newRadius,
        mergeTime: now + SKILL.MERGE_DELAY,
      })

      // New cell ejects out
      newCells.push({
        id: generateId(),
        name: cell.name,
        x: cell.x + nx * cell.radius,
        y: cell.y + ny * cell.radius,
        radius: newRadius,
        color: cell.color,
        spawnTime: cell.spawnTime, // Inherit spawn time
        vx: nx * SKILL.SPLIT_SPEED,
        vy: ny * SKILL.SPLIT_SPEED,
        mergeTime: now + SKILL.MERGE_DELAY,
      })
    }

    set({ cells: newCells })
  },

  // Eject mass (W)
  ejectMass: () => {
    const { cells, foods, mouseX, mouseY, touchCenterX, touchCenterY, isTouching, status } = get()
    if (cells.length === 0 || status !== 'playing') return

    // Get the largest cell
    const mainCell = cells.reduce((largest, cell) =>
      cell.radius > largest.radius ? cell : largest
    )

    const mass = radiusToMass(mainCell.radius)
    if (mass < SKILL.EJECT_MIN_MASS) return

    // Calculate eject direction
    const centerX = isTouching ? touchCenterX : window.innerWidth / 2
    const centerY = isTouching ? touchCenterY : window.innerHeight / 2
    const dx = mouseX - centerX
    const dy = mouseY - centerY
    const distance = Math.sqrt(dx * dx + dy * dy)

    if (distance < 1) return

    const nx = dx / distance
    const ny = dy / distance

    // Create ejected mass
    const ejectRadius = massToRadius(SKILL.EJECT_MASS)
    const ejectedFood: Food = {
      id: generateId(),
      x: mainCell.x + nx * (mainCell.radius + ejectRadius),
      y: mainCell.y + ny * (mainCell.radius + ejectRadius),
      color: mainCell.color,
      radius: ejectRadius,
      value: SKILL.EJECT_MASS / 10,
    }

    // Reduce cell mass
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

  // Merge own cells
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

          // Check if both past merge delay
          if (cellA.mergeTime && cellA.mergeTime > now) continue
          if (cellB.mergeTime && cellB.mergeTime > now) continue

          // Check for collision
          const dx = cellA.x - cellB.x
          const dy = cellA.y - cellB.y
          const distance = Math.sqrt(dx * dx + dy * dy)

          if (distance < (cellA.radius + cellB.radius) * 0.8) {
            // Merge
            const massA = radiusToMass(cellA.radius)
            const massB = radiusToMass(cellB.radius)
            const newMass = massA + massB
            const newRadius = massToRadius(newMass)

            // Keep the larger one
            const bigger = cellA.radius >= cellB.radius ? cellA : cellB
            const merged: Cell = {
              ...bigger,
              radius: newRadius,
              x: (cellA.x * massA + cellB.x * massB) / newMass,
              y: (cellA.y * massA + cellB.y * massB) / newMass,
              mergeTime: undefined,
            }

            // Remove merged, update merged cell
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

  // Update cell ejection velocity (decay)
  updateCellVelocity: () => {
    const { cells, status } = get()
    if (cells.length === 0 || status !== 'playing') return

    const updatedCells = cells.map(cell => {
      if (!cell.vx && !cell.vy) return cell

      const vx = (cell.vx ?? 0) * SKILL.SPLIT_DECAY
      const vy = (cell.vy ?? 0) * SKILL.SPLIT_DECAY

      // Stop if velocity too small
      if (Math.abs(vx) < 0.1 && Math.abs(vy) < 0.1) {
        return { ...cell, vx: undefined, vy: undefined }
      }

      return { ...cell, vx, vy }
    })

    set({ cells: updatedCells })
  },

  // Initialize viruses
  initViruses: () => {
    set({ viruses: generateViruses() })
  },

  // Check virus collision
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

        // Check collision
        if (distance < cell.radius + virus.radius * 0.5) {
          const mass = radiusToMass(cell.radius)

          // Large enough to be split by virus
          if (mass >= VIRUS.SPLIT_MASS) {
            // Cell gets split
            const splitMass = mass / VIRUS.SPLIT_COUNT
            const splitRadius = massToRadius(splitMass)

            // Remove original cell
            newCells = newCells.filter((_, idx) => idx !== i)

            // Create split cells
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

            // Mark virus for removal
            virusesToRemove.push(virus.id)
            break
          } else if (cell.radius > virus.radius) {
            // Small cell eats virus
            virusesToRemove.push(virus.id)
          }
        }
      }
    }

    // Remove touched viruses (respawn later)
    if (virusesToRemove.length > 0) {
      const newViruses = viruses.filter(v => !virusesToRemove.includes(v.id))

      // Delayed virus respawn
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

  // Respawn virus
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

  // Reset AFK state (called on user input)
  resetAFK: () => {
    set({
      lastInputTime: Date.now(),
      isAFK: false,
      afkWarning: false,
    })
  },

  // Check AFK state
  checkAFK: () => {
    const { status, lastInputTime, isAFK, afkWarning, endGame } = get()
    if (status !== 'playing') return

    const now = Date.now()
    const idleTime = now - lastInputTime

    // Exceeded kick time, end game
    if (idleTime >= AFK.KICK_TIME) {
      endGame()
      return
    }

    // Exceeded AFK time, mark as AFK
    if (idleTime >= AFK.TIMEOUT && !isAFK) {
      set({ isAFK: true })
      return
    }

    // Exceeded warning time, show warning
    if (idleTime >= AFK.WARN_TIME && !afkWarning) {
      set({ afkWarning: true })
      return
    }
  },

  // Update stage based on current mass
  updateStage: () => {
    const { cells, stageState, status, triggerPulseRing } = get()
    if (cells.length === 0 || status !== 'playing') return

    const now = Date.now()

    // Calculate total mass
    const totalMass = cells.reduce((sum, cell) => sum + radiusToMass(cell.radius), 0)
    const newStage = getStageFromMass(totalMass)

    // Update transition progress
    let transitionProgress = stageState.transitionProgress
    if (stageState.transitionProgress < 1) {
      const elapsed = now - stageState.transitionStart
      transitionProgress = Math.min(1, elapsed / STAGE.TRANSITION_TIME)
    }

    // Check for stage upgrade
    if (newStage > stageState.current) {
      // Stage upgraded!
      const mainCell = cells.reduce((largest, cell) =>
        cell.radius > largest.radius ? cell : largest
      )

      // Trigger pulse ring effect
      triggerPulseRing(mainCell.x, mainCell.y, mainCell.radius, mainCell.color)

      set({
        stageState: {
          current: newStage,
          previous: stageState.current,
          transitionProgress: 0,
          transitionStart: now,
          justUpgraded: true,
        },
      })
    } else if (newStage < stageState.current) {
      // Stage downgrade (got smaller)
      set({
        stageState: {
          current: newStage,
          previous: stageState.current,
          transitionProgress: 0,
          transitionStart: now,
          justUpgraded: false,
        },
      })
    } else if (transitionProgress !== stageState.transitionProgress) {
      // Update transition progress
      set({
        stageState: {
          ...stageState,
          transitionProgress,
          justUpgraded: stageState.justUpgraded && transitionProgress < 1,
        },
      })
    }
  },

  // Trigger pulse ring effect (on stage upgrade)
  triggerPulseRing: (x, y, radius, color) => {
    const { pulseRings } = get()
    const newRing: PulseRing = {
      id: generateId(),
      x,
      y,
      startRadius: radius,
      color,
      startTime: Date.now(),
    }
    set({ pulseRings: [...pulseRings, newRing] })
  },

  // Trigger screen shake (on eating player)
  triggerScreenShake: () => {
    const now = Date.now()
    set({
      screenShake: {
        x: (Math.random() - 0.5) * 2 * STAGE_EFFECTS.SHAKE_AMPLITUDE,
        y: (Math.random() - 0.5) * 2 * STAGE_EFFECTS.SHAKE_AMPLITUDE,
        endTime: now + STAGE_EFFECTS.SHAKE_DURATION,
      },
    })
  },

  // Update pulse rings (remove expired ones)
  updatePulseRings: () => {
    const { pulseRings } = get()
    if (pulseRings.length === 0) return

    const now = Date.now()
    const activeRings = pulseRings.filter(
      (ring) => now - ring.startTime < STAGE_EFFECTS.PULSE_DURATION
    )

    if (activeRings.length !== pulseRings.length) {
      set({ pulseRings: activeRings })
    }
  },

  // Update screen shake
  updateScreenShake: () => {
    const { screenShake } = get()
    if (!screenShake) return

    const now = Date.now()
    if (now >= screenShake.endTime) {
      set({ screenShake: null })
    } else {
      // Decay shake
      const remaining = (screenShake.endTime - now) / STAGE_EFFECTS.SHAKE_DURATION
      set({
        screenShake: {
          ...screenShake,
          x: (Math.random() - 0.5) * 2 * STAGE_EFFECTS.SHAKE_AMPLITUDE * remaining,
          y: (Math.random() - 0.5) * 2 * STAGE_EFFECTS.SHAKE_AMPLITUDE * remaining,
        },
      })
    }
  },
}))
