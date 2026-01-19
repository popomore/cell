import { useEffect, useState } from 'react'
import { useGameStore } from '../../stores/gameStore'
import { radiusToMass, STAGE, STAGE_NAMES } from '../../constants'
import type { Stage } from '../../types'

// Stage colors for visual distinction
const STAGE_COLORS: Record<Stage, string> = {
  0: '#888888', // Newborn - gray
  1: '#4ade80', // Growth - green
  2: '#f59e0b', // Dominant - amber
  3: '#ef4444', // Giant - red
}

export function HUD() {
  const cells = useGameStore((s) => s.cells)
  const playerName = useGameStore((s) => s.playerName)
  const players = useGameStore((s) => s.players)
  const startTime = useGameStore((s) => s.startTime)
  const stageState = useGameStore((s) => s.stageState)
  const networkLatency = useGameStore((s) => s.networkLatency)
  const latencyToServer = useGameStore((s) => s.latencyToServer)
  const latencyFromServer = useGameStore((s) => s.latencyFromServer)
  const [survivalTime, setSurvivalTime] = useState(0)
  const [showUpgrade, setShowUpgrade] = useState(false)
  const [upgradeStage, setUpgradeStage] = useState<Stage>(0)

  // Update survival time
  useEffect(() => {
    if (!startTime) return

    const interval = setInterval(() => {
      setSurvivalTime(Math.floor((Date.now() - startTime) / 1000))
    }, 1000)

    return () => clearInterval(interval)
  }, [startTime])

  // Show upgrade notification
  useEffect(() => {
    if (stageState.justUpgraded) {
      setUpgradeStage(stageState.current)
      setShowUpgrade(true)
      const timer = setTimeout(() => setShowUpgrade(false), 1500)
      return () => clearTimeout(timer)
    }
  }, [stageState.justUpgraded, stageState.current])

  if (cells.length === 0) return null

  // Calculate player total mass
  const totalMass = cells.reduce((sum, cell) => sum + radiusToMass(cell.radius), 0)

  // Calculate stage progress
  const stage = stageState.current
  const stageThresholds = [0, STAGE.S0_MAX, STAGE.S1_MAX, STAGE.S2_MAX, Infinity]
  const currentThreshold = stageThresholds[stage]!
  const nextThreshold = stageThresholds[stage + 1] ?? Infinity
  const progress = stage === 3 ? 1 : Math.min(1, (totalMass - currentThreshold) / (nextThreshold - currentThreshold))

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

      {/* Network Latency Display */}
      <div style={styles.delayDisplay}>
        <div style={styles.delayLabel}>Network Latency: {networkLatency}ms</div>
        <div style={styles.delaySubLabel}>
          ↑ {latencyToServer}ms | ↓ {latencyFromServer}ms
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
    right: 0,
    bottom: 0,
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
  delayDisplay: {
    position: 'absolute',
    bottom: '15px',
    left: '15px',
    background: 'rgba(0, 0, 0, 0.6)',
    borderRadius: '8px',
    padding: '10px 15px',
  },
  delayLabel: {
    color: '#fff',
    fontSize: '12px',
    textAlign: 'center',
    marginBottom: '4px',
  },
  delaySubLabel: {
    color: '#888',
    fontSize: '10px',
    textAlign: 'center',
  },
}
