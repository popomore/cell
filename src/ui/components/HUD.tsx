import { useEffect, useState } from 'react'
import { useGameStore } from '../../stores/gameStore'
import { radiusToMass } from '../../constants'

export function HUD() {
  const cells = useGameStore((s) => s.cells)
  const playerName = useGameStore((s) => s.playerName)
  const players = useGameStore((s) => s.players)
  const startTime = useGameStore((s) => s.startTime)
  const [survivalTime, setSurvivalTime] = useState(0)

  // Update survival time
  useEffect(() => {
    if (!startTime) return

    const interval = setInterval(() => {
      setSurvivalTime(Math.floor((Date.now() - startTime) / 1000))
    }, 1000)

    return () => clearInterval(interval)
  }, [startTime])

  if (cells.length === 0) return null

  // Calculate player total mass
  const totalMass = cells.reduce((sum, cell) => sum + radiusToMass(cell.radius), 0)

  // Build leaderboard data
  const leaderboard = [
    { name: playerName, mass: Math.floor(totalMass), isPlayer: true },
    ...Array.from(players.values()).map((p) => ({
      name: p.name,
      mass: Math.floor(radiusToMass(p.radius)),
      isPlayer: false,
    })),
  ]
    .sort((a, b) => b.mass - a.mass)
    .slice(0, 10)

  // Format time
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  return (
    <div style={styles.container}>
      {/* Survival time */}
      <div style={styles.survivalTime}>
        <span style={styles.label}>Survival</span>
        <span style={styles.time}>{formatTime(survivalTime)}</span>
      </div>

      {/* Leaderboard */}
      <div style={styles.leaderboard}>
        <div style={styles.leaderboardTitle}>Leaderboard</div>
        {leaderboard.map((entry, index) => (
          <div
            key={entry.name + index}
            style={{
              ...styles.leaderboardItem,
              ...(entry.isPlayer ? styles.playerItem : {}),
            }}
          >
            <span style={styles.rank}>{index + 1}.</span>
            <span style={styles.name}>{entry.name}</span>
            <span style={styles.mass}>{entry.mass}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    padding: '15px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    pointerEvents: 'none',
    zIndex: 50,
  },
  survivalTime: {
    background: 'rgba(0, 0, 0, 0.6)',
    borderRadius: '8px',
    padding: '10px 15px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
  },
  label: {
    color: '#888',
    fontSize: '12px',
    marginBottom: '2px',
  },
  time: {
    color: '#fff',
    fontSize: '24px',
    fontWeight: 'bold',
    fontFamily: 'monospace',
  },
  leaderboard: {
    background: 'rgba(0, 0, 0, 0.6)',
    borderRadius: '8px',
    padding: '10px 15px',
    minWidth: '150px',
  },
  leaderboardTitle: {
    color: '#fff',
    fontSize: '14px',
    fontWeight: 'bold',
    marginBottom: '8px',
    textAlign: 'center',
  },
  leaderboardItem: {
    display: 'flex',
    alignItems: 'center',
    padding: '3px 0',
    fontSize: '13px',
    color: '#ccc',
  },
  playerItem: {
    color: '#4ade80',
    fontWeight: 'bold',
  },
  rank: {
    width: '20px',
    color: '#888',
  },
  name: {
    flex: 1,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    marginRight: '10px',
  },
  mass: {
    fontFamily: 'monospace',
  },
}
