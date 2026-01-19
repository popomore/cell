import type { Cell, Food, PlayerState, Hotspot, Virus, StageState, PulseRing, ScreenShake, Stage } from '../types'
import { WORLD, FOOD, COLORS, CELL, STAGE, STAGE_EFFECTS, radiusToMass } from '../constants'

export class Renderer {
  private canvas: HTMLCanvasElement
  private ctx: CanvasRenderingContext2D

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Failed to get 2d context')
    this.ctx = ctx
  }

  resize() {
    this.canvas.width = window.innerWidth
    this.canvas.height = window.innerHeight
  }

  clear() {
    this.ctx.fillStyle = COLORS.BACKGROUND
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height)
  }

  // Calculate camera offset (player always at screen center)
  private getCamera(player: Cell, zoom: number = 1, shake?: ScreenShake | null) {
    const shakeX = shake ? shake.x : 0
    const shakeY = shake ? shake.y : 0
    return {
      x: player.x - (this.canvas.width / 2) / zoom + shakeX,
      y: player.y - (this.canvas.height / 2) / zoom + shakeY,
      zoom,
    }
  }

  // Get stage from mass
  private getStageFromMass(mass: number): Stage {
    if (mass < STAGE.S0_MAX) return 0
    if (mass < STAGE.S1_MAX) return 1
    if (mass < STAGE.S2_MAX) return 2
    return 3
  }

  // Easing function for smooth transitions
  private easeOutCubic(t: number): number {
    return 1 - Math.pow(1 - t, 3)
  }

  // Get interpolated stage effect value
  private getInterpolatedValue(values: readonly number[], stageState: StageState): number {
    const fromValue = values[stageState.previous] ?? values[0]!
    const toValue = values[stageState.current] ?? values[0]!
    const progress = this.easeOutCubic(stageState.transitionProgress)
    return fromValue + (toValue - fromValue) * progress
  }

  // Parse color to RGB
  private parseColor(color: string): { r: number; g: number; b: number } {
    const num = parseInt(color.replace('#', ''), 16)
    return {
      r: (num >> 16) & 0xff,
      g: (num >> 8) & 0xff,
      b: num & 0xff,
    }
  }

  // World coordinates to screen coordinates
  private worldToScreen(worldX: number, worldY: number, camera: { x: number; y: number; zoom?: number }) {
    const zoom = camera.zoom ?? 1
    return {
      x: (worldX - camera.x) * zoom,
      y: (worldY - camera.y) * zoom,
    }
  }

  // Draw grid background
  drawGrid(player: Cell) {
    const camera = this.getCamera(player)
    const gridSize = 50

    this.ctx.strokeStyle = COLORS.GRID
    this.ctx.lineWidth = 1

    // Calculate visible grid range
    const startX = Math.floor(camera.x / gridSize) * gridSize
    const startY = Math.floor(camera.y / gridSize) * gridSize
    const endX = camera.x + this.canvas.width + gridSize
    const endY = camera.y + this.canvas.height + gridSize

    this.ctx.beginPath()

    // Vertical lines
    for (let x = startX; x < endX; x += gridSize) {
      if (x < 0 || x > WORLD.WIDTH) continue
      const screenX = x - camera.x
      this.ctx.moveTo(screenX, Math.max(0, -camera.y))
      this.ctx.lineTo(screenX, Math.min(this.canvas.height, WORLD.HEIGHT - camera.y))
    }

    // Horizontal lines
    for (let y = startY; y < endY; y += gridSize) {
      if (y < 0 || y > WORLD.HEIGHT) continue
      const screenY = y - camera.y
      this.ctx.moveTo(Math.max(0, -camera.x), screenY)
      this.ctx.lineTo(Math.min(this.canvas.width, WORLD.WIDTH - camera.x), screenY)
    }

    this.ctx.stroke()

    // Draw world boundary
    this.ctx.strokeStyle = '#444'
    this.ctx.lineWidth = 3
    this.ctx.strokeRect(-camera.x, -camera.y, WORLD.WIDTH, WORLD.HEIGHT)
  }

  // Draw foods
  drawFoods(foods: Food[], player: Cell) {
    const camera = this.getCamera(player)

    for (const food of foods) {
      const radius = food.radius ?? FOOD.RADIUS
      const screen = this.worldToScreen(food.x, food.y, camera)

      // View frustum culling
      if (
        screen.x < -radius ||
        screen.x > this.canvas.width + radius ||
        screen.y < -radius ||
        screen.y > this.canvas.height + radius
      ) {
        continue
      }

      this.ctx.beginPath()
      this.ctx.arc(screen.x, screen.y, radius, 0, Math.PI * 2)
      this.ctx.fillStyle = food.color
      this.ctx.fill()

      // Fragments have extra glow effect
      if (food.value) {
        this.ctx.shadowColor = food.color
        this.ctx.shadowBlur = 8
        this.ctx.fill()
        this.ctx.shadowBlur = 0
      }
    }
  }

  // Check if in spawn protection
  private isProtected(cell: Cell | PlayerState): boolean {
    return Date.now() - cell.spawnTime < CELL.SPAWN_PROTECT_TIME
  }

  // Draw cell with stage effects
  drawCell(
    cell: Cell | PlayerState,
    player: Cell,
    camera: { x: number; y: number; zoom?: number },
    isCurrentPlayer = false,
    forceAFK = false,
    stageState?: StageState
  ) {
    const zoom = camera.zoom ?? 1
    const screen = this.worldToScreen(cell.x, cell.y, camera)
    const scaledRadius = cell.radius * zoom

    // View frustum culling
    const margin = scaledRadius + 50
    if (
      screen.x < -margin ||
      screen.x > this.canvas.width + margin ||
      screen.y < -margin ||
      screen.y > this.canvas.height + margin
    ) {
      return
    }

    const isProtected = this.isProtected(cell)

    // Calculate stage effects for current player
    let strokeWidth = 3
    let glowAlpha = 0
    let glowWidth = 0

    if (isCurrentPlayer && stageState) {
      strokeWidth = this.getInterpolatedValue(STAGE_EFFECTS.STROKE_WIDTH, stageState)
      glowAlpha = this.getInterpolatedValue(STAGE_EFFECTS.GLOW_ALPHA, stageState)
      glowWidth = this.getInterpolatedValue(STAGE_EFFECTS.GLOW_WIDTH, stageState) * zoom
    }

    // Draw glow layer (before cell, only for stages with glow)
    if (glowAlpha > 0 && glowWidth > 0) {
      const rgb = this.parseColor(cell.color)
      const glowGradient = this.ctx.createRadialGradient(
        screen.x, screen.y, scaledRadius,
        screen.x, screen.y, scaledRadius + glowWidth
      )
      glowGradient.addColorStop(0, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${glowAlpha})`)
      glowGradient.addColorStop(1, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0)`)

      this.ctx.beginPath()
      this.ctx.arc(screen.x, screen.y, scaledRadius + glowWidth, 0, Math.PI * 2)
      this.ctx.fillStyle = glowGradient
      this.ctx.fill()
    }

    // If in protection, draw shield first
    if (isProtected) {
      this.ctx.beginPath()
      this.ctx.arc(screen.x, screen.y, scaledRadius + 8 * zoom, 0, Math.PI * 2)
      this.ctx.strokeStyle = 'rgba(100, 200, 255, 0.6)'
      this.ctx.lineWidth = 4 * zoom
      this.ctx.setLineDash([10 * zoom, 5 * zoom])
      this.ctx.stroke()
      this.ctx.setLineDash([])
    }

    // Draw cell body
    this.ctx.beginPath()
    this.ctx.arc(screen.x, screen.y, scaledRadius, 0, Math.PI * 2)

    // Gradient fill
    const gradient = this.ctx.createRadialGradient(
      screen.x - scaledRadius * 0.3,
      screen.y - scaledRadius * 0.3,
      0,
      screen.x,
      screen.y,
      scaledRadius
    )
    gradient.addColorStop(0, this.lightenColor(cell.color, 30))
    gradient.addColorStop(1, cell.color)
    this.ctx.fillStyle = gradient

    // Semi-transparent when protected, also lower opacity when AFK
    const isOtherAFK = !isCurrentPlayer && 'isAFK' in cell && (cell as PlayerState).isAFK
    if (isProtected || isOtherAFK || forceAFK) {
      this.ctx.globalAlpha = isOtherAFK || forceAFK ? 0.5 : 0.7
    }
    this.ctx.fill()
    this.ctx.globalAlpha = 1

    // Border with stage-based stroke width
    this.ctx.strokeStyle = isProtected ? 'rgba(100, 200, 255, 0.8)' : this.darkenColor(cell.color, 20)
    this.ctx.lineWidth = strokeWidth * zoom
    this.ctx.stroke()

    // Draw name
    this.ctx.fillStyle = '#fff'
    this.ctx.font = `bold ${Math.max(12, scaledRadius / 3)}px sans-serif`
    this.ctx.textAlign = 'center'
    this.ctx.textBaseline = 'middle'

    // Text shadow
    this.ctx.shadowColor = 'rgba(0, 0, 0, 0.5)'
    this.ctx.shadowBlur = 4
    this.ctx.fillText(cell.name, screen.x, screen.y)
    this.ctx.shadowBlur = 0

    // If current player, show mass
    if (isCurrentPlayer) {
      const mass = Math.floor(Math.PI * cell.radius * cell.radius)
      this.ctx.font = `${Math.max(10, scaledRadius / 4)}px sans-serif`
      this.ctx.fillText(String(mass), screen.x, screen.y + scaledRadius / 2.5)

      // Show protection countdown
      if (isProtected) {
        const remaining = Math.ceil((CELL.SPAWN_PROTECT_TIME - (Date.now() - cell.spawnTime)) / 1000)
        this.ctx.fillStyle = 'rgba(100, 200, 255, 1)'
        this.ctx.font = `bold ${Math.max(10, scaledRadius / 4)}px sans-serif`
        this.ctx.fillText(`🛡️ ${remaining}s`, screen.x, screen.y - scaledRadius - 15 * zoom)
      }
    }

    // Show AFK icon for other players when AFK
    if (isOtherAFK) {
      this.ctx.fillStyle = 'rgba(255, 100, 100, 0.9)'
      this.ctx.font = `bold ${Math.max(12, scaledRadius / 3)}px sans-serif`
      this.ctx.fillText('💤', screen.x, screen.y - scaledRadius - 15 * zoom)
    }
  }

  // Draw pulse rings (stage upgrade effect)
  private drawPulseRings(pulseRings: PulseRing[], camera: { x: number; y: number; zoom?: number }) {
    const now = Date.now()
    const zoom = camera.zoom ?? 1

    for (const ring of pulseRings) {
      const elapsed = now - ring.startTime
      const progress = elapsed / STAGE_EFFECTS.PULSE_DURATION

      if (progress >= 1) continue

      const screen = this.worldToScreen(ring.x, ring.y, camera)
      const currentRadius = ring.startRadius * (1 + progress * (STAGE_EFFECTS.PULSE_MAX_SCALE - 1)) * zoom
      const alpha = 0.6 * (1 - progress) // Fade out

      const rgb = this.parseColor(ring.color)

      this.ctx.beginPath()
      this.ctx.arc(screen.x, screen.y, currentRadius, 0, Math.PI * 2)
      this.ctx.strokeStyle = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`
      this.ctx.lineWidth = 3 * zoom * (1 - progress * 0.5) // Thinner as it expands
      this.ctx.stroke()
    }
  }

  // Lighten color
  private lightenColor(color: string, percent: number): string {
    const num = parseInt(color.replace('#', ''), 16)
    const amt = Math.round(2.55 * percent)
    const R = Math.min(255, (num >> 16) + amt)
    const G = Math.min(255, ((num >> 8) & 0x00ff) + amt)
    const B = Math.min(255, (num & 0x0000ff) + amt)
    return `#${(0x1000000 + R * 0x10000 + G * 0x100 + B).toString(16).slice(1)}`
  }

  // Darken color
  private darkenColor(color: string, percent: number): string {
    const num = parseInt(color.replace('#', ''), 16)
    const amt = Math.round(2.55 * percent)
    const R = Math.max(0, (num >> 16) - amt)
    const G = Math.max(0, ((num >> 8) & 0x00ff) - amt)
    const B = Math.max(0, (num & 0x0000ff) - amt)
    return `#${(0x1000000 + R * 0x10000 + G * 0x100 + B).toString(16).slice(1)}`
  }

  // Draw hotspots
  drawHotspots(hotspots: Hotspot[], player: Cell) {
    const camera = this.getCamera(player)

    for (const hotspot of hotspots) {
      const screen = this.worldToScreen(hotspot.x, hotspot.y, camera)

      // View frustum culling
      if (
        screen.x < -hotspot.radius ||
        screen.x > this.canvas.width + hotspot.radius ||
        screen.y < -hotspot.radius ||
        screen.y > this.canvas.height + hotspot.radius
      ) {
        continue
      }

      // Draw hotspot background (semi-transparent gradient circle)
      const gradient = this.ctx.createRadialGradient(
        screen.x, screen.y, 0,
        screen.x, screen.y, hotspot.radius
      )
      gradient.addColorStop(0, 'rgba(255, 215, 0, 0.15)')
      gradient.addColorStop(0.7, 'rgba(255, 215, 0, 0.05)')
      gradient.addColorStop(1, 'rgba(255, 215, 0, 0)')

      this.ctx.beginPath()
      this.ctx.arc(screen.x, screen.y, hotspot.radius, 0, Math.PI * 2)
      this.ctx.fillStyle = gradient
      this.ctx.fill()

      // Draw hotspot edge
      this.ctx.strokeStyle = 'rgba(255, 215, 0, 0.3)'
      this.ctx.lineWidth = 2
      this.ctx.setLineDash([15, 10])
      this.ctx.stroke()
      this.ctx.setLineDash([])
    }
  }

  // Draw viruses
  drawViruses(viruses: Virus[], camera: Cell) {
    const cam = this.getCamera(camera)

    for (const virus of viruses) {
      const screen = this.worldToScreen(virus.x, virus.y, cam)

      // View frustum culling
      if (
        screen.x < -virus.radius ||
        screen.x > this.canvas.width + virus.radius ||
        screen.y < -virus.radius ||
        screen.y > this.canvas.height + virus.radius
      ) {
        continue
      }

      // Draw virus body (spiky ball)
      const spikeCount = 12
      this.ctx.beginPath()

      for (let i = 0; i < spikeCount * 2; i++) {
        const angle = (i / (spikeCount * 2)) * Math.PI * 2
        const radius = i % 2 === 0 ? virus.radius * 1.3 : virus.radius * 0.8
        const x = screen.x + Math.cos(angle) * radius
        const y = screen.y + Math.sin(angle) * radius

        if (i === 0) {
          this.ctx.moveTo(x, y)
        } else {
          this.ctx.lineTo(x, y)
        }
      }

      this.ctx.closePath()

      // Gradient fill
      const gradient = this.ctx.createRadialGradient(
        screen.x, screen.y, 0,
        screen.x, screen.y, virus.radius * 1.3
      )
      gradient.addColorStop(0, 'rgba(50, 200, 50, 0.9)')
      gradient.addColorStop(0.7, 'rgba(30, 150, 30, 0.8)')
      gradient.addColorStop(1, 'rgba(20, 100, 20, 0.6)')

      this.ctx.fillStyle = gradient
      this.ctx.fill()

      this.ctx.strokeStyle = 'rgba(20, 80, 20, 0.8)'
      this.ctx.lineWidth = 2
      this.ctx.stroke()
    }
  }

  // Draw AFK indicator
  private drawAFKIndicator(cell: Cell, camera: { x: number; y: number; zoom?: number }, isWarning: boolean, isAFK: boolean) {
    if (!isWarning && !isAFK) return

    const zoom = camera.zoom ?? 1
    const screen = this.worldToScreen(cell.x, cell.y, camera)

    // AFK icon position (above cell)
    const iconY = screen.y - cell.radius * zoom - 30

    // Draw AFK text and icon
    this.ctx.textAlign = 'center'
    this.ctx.textBaseline = 'middle'

    if (isAFK) {
      // Full AFK state
      this.ctx.font = 'bold 16px sans-serif'
      this.ctx.fillStyle = 'rgba(255, 100, 100, 0.9)'
      this.ctx.shadowColor = 'rgba(0, 0, 0, 0.5)'
      this.ctx.shadowBlur = 4
      this.ctx.fillText('💤 AFK', screen.x, iconY)
      this.ctx.shadowBlur = 0
    } else if (isWarning) {
      // Warning state
      this.ctx.font = 'bold 14px sans-serif'
      this.ctx.fillStyle = 'rgba(255, 200, 100, 0.9)'
      this.ctx.shadowColor = 'rgba(0, 0, 0, 0.5)'
      this.ctx.shadowBlur = 4
      this.ctx.fillText('⚠️ Move!', screen.x, iconY)
      this.ctx.shadowBlur = 0
    }
  }

  // Draw grid with camera support
  private drawGridWithCamera(player: Cell, camera: { x: number; y: number; zoom?: number }) {
    const zoom = camera.zoom ?? 1
    const gridSize = 50

    this.ctx.strokeStyle = COLORS.GRID
    this.ctx.lineWidth = 1

    // Calculate visible grid range (accounting for zoom)
    const startX = Math.floor(camera.x / gridSize) * gridSize
    const startY = Math.floor(camera.y / gridSize) * gridSize
    const endX = camera.x + this.canvas.width / zoom + gridSize
    const endY = camera.y + this.canvas.height / zoom + gridSize

    this.ctx.beginPath()

    // Vertical lines
    for (let x = startX; x < endX; x += gridSize) {
      if (x < 0 || x > WORLD.WIDTH) continue
      const screen = this.worldToScreen(x, 0, camera)
      const screenTop = this.worldToScreen(x, 0, camera)
      const screenBottom = this.worldToScreen(x, WORLD.HEIGHT, camera)
      this.ctx.moveTo(screen.x, Math.max(0, screenTop.y))
      this.ctx.lineTo(screen.x, Math.min(this.canvas.height, screenBottom.y))
    }

    // Horizontal lines
    for (let y = startY; y < endY; y += gridSize) {
      if (y < 0 || y > WORLD.HEIGHT) continue
      const screenLeft = this.worldToScreen(0, y, camera)
      const screenRight = this.worldToScreen(WORLD.WIDTH, y, camera)
      this.ctx.moveTo(Math.max(0, screenLeft.x), screenLeft.y)
      this.ctx.lineTo(Math.min(this.canvas.width, screenRight.x), screenLeft.y)
    }

    this.ctx.stroke()

    // Draw world boundary
    const topLeft = this.worldToScreen(0, 0, camera)
    const bottomRight = this.worldToScreen(WORLD.WIDTH, WORLD.HEIGHT, camera)
    this.ctx.strokeStyle = '#444'
    this.ctx.lineWidth = 3
    this.ctx.strokeRect(topLeft.x, topLeft.y, (bottomRight.x - topLeft.x), (bottomRight.y - topLeft.y))
  }

  // Draw foods with camera support
  private drawFoodsWithCamera(foods: Food[], camera: { x: number; y: number; zoom?: number }) {
    const zoom = camera.zoom ?? 1

    for (const food of foods) {
      const radius = (food.radius ?? FOOD.RADIUS) * zoom
      const screen = this.worldToScreen(food.x, food.y, camera)

      // View frustum culling
      if (
        screen.x < -radius ||
        screen.x > this.canvas.width + radius ||
        screen.y < -radius ||
        screen.y > this.canvas.height + radius
      ) {
        continue
      }

      this.ctx.beginPath()
      this.ctx.arc(screen.x, screen.y, radius, 0, Math.PI * 2)
      this.ctx.fillStyle = food.color
      this.ctx.fill()

      // Fragments have extra glow effect
      if (food.value) {
        this.ctx.shadowColor = food.color
        this.ctx.shadowBlur = 8
        this.ctx.fill()
        this.ctx.shadowBlur = 0
      }
    }
  }

  // Draw hotspots with camera support
  private drawHotspotsWithCamera(hotspots: Hotspot[], camera: { x: number; y: number; zoom?: number }) {
    const zoom = camera.zoom ?? 1

    for (const hotspot of hotspots) {
      const screen = this.worldToScreen(hotspot.x, hotspot.y, camera)
      const radius = hotspot.radius * zoom

      // View frustum culling
      if (
        screen.x < -radius ||
        screen.x > this.canvas.width + radius ||
        screen.y < -radius ||
        screen.y > this.canvas.height + radius
      ) {
        continue
      }

      // Draw hotspot background (semi-transparent gradient circle)
      const gradient = this.ctx.createRadialGradient(
        screen.x, screen.y, 0,
        screen.x, screen.y, radius
      )
      gradient.addColorStop(0, 'rgba(255, 215, 0, 0.15)')
      gradient.addColorStop(0.7, 'rgba(255, 215, 0, 0.05)')
      gradient.addColorStop(1, 'rgba(255, 215, 0, 0)')

      this.ctx.beginPath()
      this.ctx.arc(screen.x, screen.y, radius, 0, Math.PI * 2)
      this.ctx.fillStyle = gradient
      this.ctx.fill()

      // Draw hotspot edge
      this.ctx.strokeStyle = 'rgba(255, 215, 0, 0.3)'
      this.ctx.lineWidth = 2 * zoom
      this.ctx.setLineDash([15 * zoom, 10 * zoom])
      this.ctx.stroke()
      this.ctx.setLineDash([])
    }
  }

  // Draw viruses with camera support
  private drawVirusesWithCamera(viruses: Virus[], camera: { x: number; y: number; zoom?: number }) {
    const zoom = camera.zoom ?? 1

    for (const virus of viruses) {
      const screen = this.worldToScreen(virus.x, virus.y, camera)
      const radius = virus.radius * zoom

      // View frustum culling
      if (
        screen.x < -radius ||
        screen.x > this.canvas.width + radius ||
        screen.y < -radius ||
        screen.y > this.canvas.height + radius
      ) {
        continue
      }

      // Draw virus body (spiky ball)
      const spikeCount = 12
      this.ctx.beginPath()

      for (let i = 0; i < spikeCount * 2; i++) {
        const angle = (i / (spikeCount * 2)) * Math.PI * 2
        const r = i % 2 === 0 ? radius * 1.3 : radius * 0.8
        const x = screen.x + Math.cos(angle) * r
        const y = screen.y + Math.sin(angle) * r

        if (i === 0) {
          this.ctx.moveTo(x, y)
        } else {
          this.ctx.lineTo(x, y)
        }
      }

      this.ctx.closePath()

      // Gradient fill
      const gradient = this.ctx.createRadialGradient(
        screen.x, screen.y, 0,
        screen.x, screen.y, radius * 1.3
      )
      gradient.addColorStop(0, 'rgba(50, 200, 50, 0.9)')
      gradient.addColorStop(0.7, 'rgba(30, 150, 30, 0.8)')
      gradient.addColorStop(1, 'rgba(20, 100, 20, 0.6)')

      this.ctx.fillStyle = gradient
      this.ctx.fill()

      this.ctx.strokeStyle = 'rgba(20, 80, 20, 0.8)'
      this.ctx.lineWidth = 2 * zoom
      this.ctx.stroke()
    }
  }

  // Render a frame with stage effects
  render(
    cells: Cell[],
    foods: Food[],
    players: Map<string, PlayerState>,
    hotspots: Hotspot[] = [],
    viruses: Virus[] = [],
    isAFK: boolean = false,
    afkWarning: boolean = false,
    stageState?: StageState,
    pulseRings: PulseRing[] = [],
    screenShake?: ScreenShake | null
  ) {
    this.clear()

    if (cells.length === 0) return

    // Use largest cell as camera center
    const mainCell = cells.reduce((largest, cell) =>
      cell.radius > largest.radius ? cell : largest
    )

    // Calculate zoom based on stage (with transition)
    let zoom = 1
    if (stageState) {
      zoom = this.getInterpolatedValue(STAGE_EFFECTS.CAMERA_ZOOM, stageState)
    }

    const camera = this.getCamera(mainCell, zoom, screenShake)

    // Draw grid
    this.drawGridWithCamera(mainCell, camera)

    // Draw hotspots (before food)
    this.drawHotspotsWithCamera(hotspots, camera)

    // Draw food
    this.drawFoodsWithCamera(foods, camera)

    // Draw viruses
    this.drawVirusesWithCamera(viruses, camera)

    // Draw other players
    for (const [, other] of players) {
      this.drawCell(other, mainCell, camera)
    }

    // Draw all own cells (last, on top)
    for (const cell of cells) {
      this.drawCell(cell, mainCell, camera, true, isAFK, stageState)
    }

    // Draw pulse rings (on top of cells)
    if (pulseRings.length > 0) {
      this.drawPulseRings(pulseRings, camera)
    }

    // Draw AFK indicator (on top)
    if (afkWarning || isAFK) {
      this.drawAFKIndicator(mainCell, camera, afkWarning, isAFK)
    }
  }
}
