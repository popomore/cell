import { Renderer } from './Renderer'
import { useGameStore } from '../stores/gameStore'

export class Engine {
  private renderer: Renderer
  private animationId: number | null = null

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new Renderer(canvas)
    this.renderer.resize()

    // 监听窗口大小变化
    window.addEventListener('resize', () => {
      this.renderer.resize()
    })

    // 监听鼠标移动
    window.addEventListener('mousemove', (e) => {
      useGameStore.getState().updateMousePosition(e.clientX, e.clientY)
    })

    // 监听触屏（以触摸起始点为控制中心）
    canvas.addEventListener('touchstart', (e) => {
      e.preventDefault()
      const touch = e.touches[0]
      if (touch) {
        useGameStore.getState().setTouchStart(touch.clientX, touch.clientY)
      }
    }, { passive: false })

    canvas.addEventListener('touchmove', (e) => {
      e.preventDefault()
      const touch = e.touches[0]
      if (touch) {
        useGameStore.getState().updateMousePosition(touch.clientX, touch.clientY)
      }
    }, { passive: false })

    canvas.addEventListener('touchend', () => {
      useGameStore.getState().setTouchEnd()
    })
  }

  start() {
    this.loop()
  }

  stop() {
    if (this.animationId !== null) {
      cancelAnimationFrame(this.animationId)
      this.animationId = null
    }
  }

  private loop = () => {
    const state = useGameStore.getState()

    if (state.status === 'playing') {
      // 更新玩家位置
      state.updatePlayer()

      // 检查食物碰撞
      state.checkFoodCollision()

      // 检查玩家碰撞
      state.checkPlayerCollision()
    }

    // 渲染
    this.renderer.render(state.player, state.foods, state.players)

    this.animationId = requestAnimationFrame(this.loop)
  }
}
