import { useEffect, useRef } from 'react'
import { useGameStore } from '../stores/gameStore'
import { Engine } from '../game/Engine'
import { StartScreen } from './components/StartScreen'
import { GameOver } from './components/GameOver'
import { HUD } from './components/HUD'

export function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const engineRef = useRef<Engine | null>(null)
  const status = useGameStore((s) => s.status)

  useEffect(() => {
    if (!canvasRef.current) return

    engineRef.current = new Engine(canvasRef.current)
    engineRef.current.start()

    return () => {
      engineRef.current?.stop()
    }
  }, [])

  return (
    <>
      <canvas
        ref={canvasRef}
        style={{
          display: 'block',
          width: '100%',
          height: '100%',
        }}
      />
      {status === 'playing' && <HUD />}
      {status === 'start' && <StartScreen />}
      {status === 'gameover' && <GameOver />}
    </>
  )
}
