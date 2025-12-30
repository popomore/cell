import type { Cell, Food, PlayerState } from '../types'
import { WORLD, FOOD, COLORS } from '../constants'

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
      const screen = this.worldToScreen(food.x, food.y, camera)

      // 视野裁剪
      if (
        screen.x < -FOOD.RADIUS ||
        screen.x > this.canvas.width + FOOD.RADIUS ||
        screen.y < -FOOD.RADIUS ||
        screen.y > this.canvas.height + FOOD.RADIUS
      ) {
        continue
      }

      this.ctx.beginPath()
      this.ctx.arc(screen.x, screen.y, FOOD.RADIUS, 0, Math.PI * 2)
      this.ctx.fillStyle = food.color
      this.ctx.fill()
    }
  }

  // 绘制细胞
  drawCell(cell: Cell | PlayerState, player: Cell, isCurrentPlayer = false) {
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
    this.ctx.fill()

    // 边框
    this.ctx.strokeStyle = this.darkenColor(cell.color, 20)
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

  // 渲染一帧
  render(
    player: Cell | null,
    foods: Food[],
    players: Map<string, PlayerState>
  ) {
    this.clear()

    if (!player) return

    // 绘制网格
    this.drawGrid(player)

    // 绘制食物
    this.drawFoods(foods, player)

    // 绘制其他玩家
    for (const [, other] of players) {
      this.drawCell(other, player)
    }

    // 绘制当前玩家（最后绘制，在最上层）
    this.drawCell(player, player, true)
  }
}
