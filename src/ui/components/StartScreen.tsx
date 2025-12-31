import { useState } from 'react'
import { useGameStore } from '../../stores/gameStore'
import { joinGameChannel } from '../../network/GameChannel'

export function StartScreen() {
  const [name, setName] = useState('')
  const startGame = useGameStore((s) => s.startGame)

  const handleStart = () => {
    const playerName = name.trim() || 'Player'
    startGame(playerName)
    joinGameChannel()
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleStart()
    }
  }

  return (
    <div style={styles.container}>
      <div style={styles.modal}>
        <h1 style={styles.title}>Cell</h1>
        <p style={styles.subtitle}>Consume other players and become the largest cell!</p>

        <input
          type="text"
          placeholder="Enter your name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={handleKeyDown}
          style={styles.input}
          maxLength={15}
          autoFocus
        />

        <button onClick={handleStart} style={styles.button}>
          Start Game
        </button>

        <div style={styles.instructions}>
          <p>🖱️ Mouse controls direction</p>
          <p>🟢 Eat food and smaller players</p>
          <p>🔴 Avoid larger players</p>
        </div>
      </div>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'rgba(0, 0, 0, 0.8)',
    zIndex: 100,
  },
  modal: {
    background: '#1a1a2e',
    borderRadius: '16px',
    padding: '40px',
    textAlign: 'center',
    boxShadow: '0 20px 60px rgba(0, 0, 0, 0.5)',
    maxWidth: '400px',
    width: '90%',
  },
  title: {
    color: '#fff',
    fontSize: '48px',
    margin: '0 0 10px 0',
    fontWeight: 'bold',
  },
  subtitle: {
    color: '#888',
    fontSize: '16px',
    margin: '0 0 30px 0',
  },
  input: {
    width: '100%',
    padding: '15px 20px',
    fontSize: '18px',
    border: 'none',
    borderRadius: '8px',
    background: '#16213e',
    color: '#fff',
    marginBottom: '20px',
    outline: 'none',
    boxSizing: 'border-box',
  },
  button: {
    width: '100%',
    padding: '15px 30px',
    fontSize: '20px',
    fontWeight: 'bold',
    border: 'none',
    borderRadius: '8px',
    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    color: '#fff',
    cursor: 'pointer',
    transition: 'transform 0.2s, box-shadow 0.2s',
  },
  instructions: {
    marginTop: '30px',
    color: '#666',
    fontSize: '14px',
    lineHeight: '2',
  },
}
