import type { Cell, Food, PlayerState, Hotspot, Virus } from '../types'
import { WORLD, FOOD, COLORS, CELL } from '../constants'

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

  // 计算相机偏移（玩家始终在屏幕中心）
  private getCamera(player: Cell) {
    return {
      x: player.x - this.canvas.width / 2,
      y: player.y - this.canvas.height / 2,
    }
  }

  // 世界坐标转屏幕坐标
  private worldToScreen(worldX: number, worldY: number, camera: { x: number; y: number }) {
    return {
      x: worldX - camera.x,
      y: worldY - camera.y,
    }
  }

  // 绘制网格背景
  drawGrid(player: Cell) {
    const camera = this.getCamera(player)
    const gridSize = 50

    this.ctx.strokeStyle = COLORS.GRID
    this.ctx.lineWidth = 1

    // 计算可见网格范围
    const startX = Math.floor(camera.x / gridSize) * gridSize
    const startY = Math.floor(camera.y / gridSize) * gridSize
    const endX = camera.x + this.canvas.width + gridSize
    const endY = camera.y + this.canvas.height + gridSize

    this.ctx.beginPath()

    // 垂直线
    for (let x = startX; x < endX; x += gridSize) {
      if (x < 0 || x > WORLD.WIDTH) continue
      const screenX = x - camera.x
      this.ctx.moveTo(screenX, Math.max(0, -camera.y))
      this.ctx.lineTo(screenX, Math.min(this.canvas.height, WORLD.HEIGHT - camera.y))
    }

    // 水平线
    for (let y = startY; y < endY; y += gridSize) {
      if (y < 0 || y > WORLD.HEIGHT) continue
      const screenY = y - camera.y
      this.ctx.moveTo(Math.max(0, -camera.x), screenY)
      this.ctx.lineTo(Math.min(this.canvas.width, WORLD.WIDTH - camera.x), screenY)
    }

    this.ctx.stroke()

    // 绘制世界边界
    this.ctx.strokeStyle = '#444'
    this.ctx.lineWidth = 3
    this.ctx.strokeRect(-camera.x, -camera.y, WORLD.WIDTH, WORLD.HEIGHT)
  }

  // 绘制食物
  drawFoods(foods: Food[], player: Cell) {
    const camera = this.getCamera(player)

    for (const food of foods) {
      const radius = food.radius ?? FOOD.RADIUS
      const screen = this.worldToScreen(food.x, food.y, camera)

      // 视野裁剪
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

      // 碎片有额外的发光效果
      if (food.value) {
        this.ctx.shadowColor = food.color
        this.ctx.shadowBlur = 8
        this.ctx.fill()
        this.ctx.shadowBlur = 0
      }
    }
  }

  // 检查是否在新手保护期内
  private isProtected(cell: Cell | PlayerState): boolean {
    return Date.now() - cell.spawnTime < CELL.SPAWN_PROTECT_TIME
  }

  // 绘制细胞
  drawCell(cell: Cell | PlayerState, player: Cell, isCurrentPlayer = false, forceAFK = false) {
    const camera = this.getCamera(player)
    const screen = this.worldToScreen(cell.x, cell.y, camera)

    // 视野裁剪
    const margin = cell.radius + 50
    if (
      screen.x < -margin ||
      screen.x > this.canvas.width + margin ||
      screen.y < -margin ||
      screen.y > this.canvas.height + margin
    ) {
      return
    }

    const isProtected = this.isProtected(cell)

    // 如果在保护期内，先绘制保护盾
    if (isProtected) {
      this.ctx.beginPath()
      this.ctx.arc(screen.x, screen.y, cell.radius + 8, 0, Math.PI * 2)
      this.ctx.strokeStyle = 'rgba(100, 200, 255, 0.6)'
      this.ctx.lineWidth = 4
      this.ctx.setLineDash([10, 5])
      this.ctx.stroke()
      this.ctx.setLineDash([])
    }

    // 绘制细胞身体
    this.ctx.beginPath()
    this.ctx.arc(screen.x, screen.y, cell.radius, 0, Math.PI * 2)

    // 渐变填充
    const gradient = this.ctx.createRadialGradient(
      screen.x - cell.radius * 0.3,
      screen.y - cell.radius * 0.3,
      0,
      screen.x,
      screen.y,
      cell.radius
    )
    gradient.addColorStop(0, this.lightenColor(cell.color, 30))
    gradient.addColorStop(1, cell.color)
    this.ctx.fillStyle = gradient

    // 保护期内半透明，AFK 也降低透明度
    const isOtherAFK = !isCurrentPlayer && 'isAFK' in cell && (cell as PlayerState).isAFK
    if (isProtected || isOtherAFK || forceAFK) {
      this.ctx.globalAlpha = isOtherAFK || forceAFK ? 0.5 : 0.7
    }
    this.ctx.fill()
    this.ctx.globalAlpha = 1

    // 边框
    this.ctx.strokeStyle = isProtected ? 'rgba(100, 200, 255, 0.8)' : this.darkenColor(cell.color, 20)
    this.ctx.lineWidth = 3
    this.ctx.stroke()

    // 绘制名字
    this.ctx.fillStyle = '#fff'
    this.ctx.font = `bold ${Math.max(12, cell.radius / 3)}px sans-serif`
    this.ctx.textAlign = 'center'
    this.ctx.textBaseline = 'middle'

    // 文字阴影
    this.ctx.shadowColor = 'rgba(0, 0, 0, 0.5)'
    this.ctx.shadowBlur = 4
    this.ctx.fillText(cell.name, screen.x, screen.y)
    this.ctx.shadowBlur = 0

    // 如果是当前玩家，显示质量
    if (isCurrentPlayer) {
      const mass = Math.floor(Math.PI * cell.radius * cell.radius)
      this.ctx.font = `${Math.max(10, cell.radius / 4)}px sans-serif`
      this.ctx.fillText(String(mass), screen.x, screen.y + cell.radius / 2.5)

      // 显示保护倒计时
      if (isProtected) {
        const remaining = Math.ceil((CELL.SPAWN_PROTECT_TIME - (Date.now() - cell.spawnTime)) / 1000)
        this.ctx.fillStyle = 'rgba(100, 200, 255, 1)'
        this.ctx.font = `bold ${Math.max(10, cell.radius / 4)}px sans-serif`
        this.ctx.fillText(`🛡️ ${remaining}s`, screen.x, screen.y - cell.radius - 15)
      }
    }

    // 其他玩家 AFK 时显示图标
    if (isOtherAFK) {
      this.ctx.fillStyle = 'rgba(255, 100, 100, 0.9)'
      this.ctx.font = `bold ${Math.max(12, cell.radius / 3)}px sans-serif`
      this.ctx.fillText('💤', screen.x, screen.y - cell.radius - 15)
    }
  }

  // 颜色变亮
  private lightenColor(color: string, percent: number): string {
    const num = parseInt(color.replace('#', ''), 16)
    const amt = Math.round(2.55 * percent)
    const R = Math.min(255, (num >> 16) + amt)
    const G = Math.min(255, ((num >> 8) & 0x00ff) + amt)
    const B = Math.min(255, (num & 0x0000ff) + amt)
    return `#${(0x1000000 + R * 0x10000 + G * 0x100 + B).toString(16).slice(1)}`
  }

  // 颜色变暗
  private darkenColor(color: string, percent: number): string {
    const num = parseInt(color.replace('#', ''), 16)
    const amt = Math.round(2.55 * percent)
    const R = Math.max(0, (num >> 16) - amt)
    const G = Math.max(0, ((num >> 8) & 0x00ff) - amt)
    const B = Math.max(0, (num & 0x0000ff) - amt)
    return `#${(0x1000000 + R * 0x10000 + G * 0x100 + B).toString(16).slice(1)}`
  }

  // 绘制热区
  drawHotspots(hotspots: Hotspot[], player: Cell) {
    const camera = this.getCamera(player)

    for (const hotspot of hotspots) {
      const screen = this.worldToScreen(hotspot.x, hotspot.y, camera)

      // 视野裁剪
      if (
        screen.x < -hotspot.radius ||
        screen.x > this.canvas.width + hotspot.radius ||
        screen.y < -hotspot.radius ||
        screen.y > this.canvas.height + hotspot.radius
      ) {
        continue
      }

      // 绘制热区背景（半透明渐变圆形）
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

      // 绘制热区边缘
      this.ctx.strokeStyle = 'rgba(255, 215, 0, 0.3)'
      this.ctx.lineWidth = 2
      this.ctx.setLineDash([15, 10])
      this.ctx.stroke()
      this.ctx.setLineDash([])
    }
  }

  // 绘制病毒
  drawViruses(viruses: Virus[], camera: Cell) {
    const cam = this.getCamera(camera)

    for (const virus of viruses) {
      const screen = this.worldToScreen(virus.x, virus.y, cam)

      // 视野裁剪
      if (
        screen.x < -virus.radius ||
        screen.x > this.canvas.width + virus.radius ||
        screen.y < -virus.radius ||
        screen.y > this.canvas.height + virus.radius
      ) {
        continue
      }

      // 绘制病毒主体（尖刺球）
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

      // 渐变填充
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

  // 绘制 AFK 指示器
  private drawAFKIndicator(cell: Cell, camera: { x: number; y: number }, isWarning: boolean, isAFK: boolean) {
    if (!isWarning && !isAFK) return

    const screen = this.worldToScreen(cell.x, cell.y, camera)

    // AFK 图标位置（在细胞上方）
    const iconY = screen.y - cell.radius - 30

    // 绘制 AFK 文字和图标
    this.ctx.textAlign = 'center'
    this.ctx.textBaseline = 'middle'

    if (isAFK) {
      // 完全 AFK 状态
      this.ctx.font = 'bold 16px sans-serif'
      this.ctx.fillStyle = 'rgba(255, 100, 100, 0.9)'
      this.ctx.shadowColor = 'rgba(0, 0, 0, 0.5)'
      this.ctx.shadowBlur = 4
      this.ctx.fillText('💤 AFK', screen.x, iconY)
      this.ctx.shadowBlur = 0
    } else if (isWarning) {
      // 警告状态
      this.ctx.font = 'bold 14px sans-serif'
      this.ctx.fillStyle = 'rgba(255, 200, 100, 0.9)'
      this.ctx.shadowColor = 'rgba(0, 0, 0, 0.5)'
      this.ctx.shadowBlur = 4
      this.ctx.fillText('⚠️ 移动一下!', screen.x, iconY)
      this.ctx.shadowBlur = 0
    }
  }

  // 渲染一帧
  render(
    cells: Cell[],
    foods: Food[],
    players: Map<string, PlayerState>,
    hotspots: Hotspot[] = [],
    viruses: Virus[] = [],
    isAFK: boolean = false,
    afkWarning: boolean = false
  ) {
    this.clear()

    if (cells.length === 0) return

    // 使用最大细胞作为相机中心
    const mainCell = cells.reduce((largest, cell) =>
      cell.radius > largest.radius ? cell : largest
    )

    const camera = this.getCamera(mainCell)

    // 绘制网格
    this.drawGrid(mainCell)

    // 绘制热区（在食物之前绘制）
    this.drawHotspots(hotspots, mainCell)

    // 绘制食物
    this.drawFoods(foods, mainCell)

    // 绘制病毒
    this.drawViruses(viruses, mainCell)

    // 绘制其他玩家
    for (const [, other] of players) {
      this.drawCell(other, mainCell)
    }

    // 绘制所有自己的细胞（最后绘制，在最上层）
    for (const cell of cells) {
      this.drawCell(cell, mainCell, true, isAFK)
    }

    // 绘制 AFK 指示器（在最上层）
    if (afkWarning || isAFK) {
      this.drawAFKIndicator(mainCell, camera, afkWarning, isAFK)
    }
  }
}
