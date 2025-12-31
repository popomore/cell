import { useGameStore } from '../../stores/gameStore'
import { leaveGameChannel, joinGameChannel } from '../../network/GameChannel'

export function GameOver() {
  const startGame = useGameStore((s) => s.startGame)
  const playerName = useGameStore((s) => s.playerName)

  const handleRestart = () => {
    leaveGameChannel()
    startGame(playerName)
    joinGameChannel()
  }

  return (
    <div style={styles.container}>
      <div style={styles.modal}>
        <h1 style={styles.title}>Game Over</h1>
        <p style={styles.message}>You were eaten!</p>

        <button onClick={handleRestart} style={styles.button}>
          Play Again
        </button>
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
    color: '#e74c3c',
    fontSize: '36px',
    margin: '0 0 10px 0',
    fontWeight: 'bold',
  },
  message: {
    color: '#888',
    fontSize: '18px',
    margin: '0 0 30px 0',
  },
  button: {
    padding: '15px 50px',
    fontSize: '18px',
    fontWeight: 'bold',
    border: 'none',
    borderRadius: '8px',
    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    color: '#fff',
    cursor: 'pointer',
    transition: 'transform 0.2s',
  },
}
