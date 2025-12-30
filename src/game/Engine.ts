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
      const state = useGameStore.getState()
      state.updateMousePosition(e.clientX, e.clientY)
      state.resetAFK()
    })

    // 监听触屏（以触摸起始点为控制中心）
    canvas.addEventListener('touchstart', (e) => {
      e.preventDefault()
      const touch = e.touches[0]
      if (touch) {
        const state = useGameStore.getState()
        state.setTouchStart(touch.clientX, touch.clientY)
        state.resetAFK()
      }
    }, { passive: false })

    canvas.addEventListener('touchmove', (e) => {
      e.preventDefault()
      const touch = e.touches[0]
      if (touch) {
        const state = useGameStore.getState()
        state.updateMousePosition(touch.clientX, touch.clientY)
        state.resetAFK()
      }
    }, { passive: false })

    canvas.addEventListener('touchend', () => {
      useGameStore.getState().setTouchEnd()
    })

    // 监听键盘事件
    window.addEventListener('keydown', (e) => {
      const state = useGameStore.getState()
      if (state.status !== 'playing') return

      // 任何按键都重置 AFK
      state.resetAFK()

      switch (e.code) {
        case 'Space':
          e.preventDefault()
          state.split()
          break
        case 'KeyW':
          e.preventDefault()
          state.ejectMass()
          break
      }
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
      // 检查 AFK 状态
      state.checkAFK()

      // 更新玩家位置
      state.updatePlayer()

      // 更新细胞弹射速度
      state.updateCellVelocity()

      // 检查食物碰撞
      state.checkFoodCollision()

      // 检查玩家碰撞
      state.checkPlayerCollision()

      // 合并自己的细胞
      state.mergeCells()

      // 检查病毒碰撞
      state.checkVirusCollision()

      // 质量衰减
      state.applyDecay()

      // 更新热区
      state.updateHotspots()
    }

    // 渲染
    this.renderer.render(state.cells, state.foods, state.players, state.hotspots, state.viruses, state.isAFK, state.afkWarning)

    this.animationId = requestAnimationFrame(this.loop)
  }
}
