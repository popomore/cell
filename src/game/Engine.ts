import { Renderer } from './Renderer'
import { useGameStore } from '../stores/gameStore'

export class Engine {
  private renderer: Renderer
  private animationId: number | null = null

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new Renderer(canvas)
    this.renderer.resize()

    // Listen for window resize
    window.addEventListener('resize', () => {
      this.renderer.resize()
    })

    // Listen for mouse movement
    window.addEventListener('mousemove', (e) => {
      const state = useGameStore.getState()
      state.updateMousePosition(e.clientX, e.clientY)
      state.resetAFK()
    })

    // Listen for touch (use touch start point as control center)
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

    // Listen for keyboard events
    window.addEventListener('keydown', (e) => {
      const state = useGameStore.getState()
      if (state.status !== 'playing') return

      // Any key press resets AFK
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
      // Check AFK state
      state.checkAFK()

      // Update player position
      state.updatePlayer()

      // Update cell ejection velocity
      state.updateCellVelocity()

      // Check food collision
      state.checkFoodCollision()

      // Check player collision
      state.checkPlayerCollision()

      // Merge own cells
      state.mergeCells()

      // Check virus collision
      state.checkVirusCollision()

      // Apply mass decay
      state.applyDecay()

      // Update hotspots
      state.updateHotspots()

      // Update stage state
      state.updateStage()

      // Update stage effects
      state.updatePulseRings()
      state.updateScreenShake()
    }

    // Render with stage effects
    this.renderer.render(
      state.cells,
      state.foods,
      state.players,
      state.hotspots,
      state.viruses,
      state.isAFK,
      state.afkWarning,
      state.stageState,
      state.pulseRings,
      state.screenShake
    )

    this.animationId = requestAnimationFrame(this.loop)
  }
}
