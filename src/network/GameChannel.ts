import type { RealtimeChannel } from '@supabase/supabase-js'
import { getSupabaseClient } from './SupabaseClient'
import { useGameStore } from '../stores/gameStore'
import type { PlayerState } from '../types'

const CHANNEL_NAME = 'game-room'

let channel: RealtimeChannel | null = null
let syncInterval: number | null = null

export function joinGameChannel() {
  const supabase = getSupabaseClient()
  if (!supabase) {
    console.log('Running in offline mode - multiplayer disabled')
    return
  }

  channel = supabase.channel(CHANNEL_NAME, {
    config: {
      presence: { key: useGameStore.getState().playerId || 'unknown' },
    },
  })

  // Listen for all state broadcasts (including our own for latency measurement)
  channel.on('broadcast', { event: 'player_state' }, (event) => {
    const state = event.payload as PlayerState
    const { playerId } = useGameStore.getState()
    const now = Date.now()

    // 简化：只用“自己消息回声(echo)”测 RTT，然后用 RTT/2 作为单程延时估计。
    // Supabase Realtime 的 broadcast 不保证提供可靠的服务端时间戳字段，
    // 直接探测字段会让逻辑变复杂且不稳定。
    if (state.id === playerId && state.sentAt) {
      const rtt = now - state.sentAt
      const oneWay = rtt / 2

      const store = useGameStore.getState()
      const alpha = 0.1

      const smoothedTo = store.latencyToServer === 0
        ? oneWay
        : store.latencyToServer * (1 - alpha) + oneWay * alpha

      // 没有服务端时间戳时，fromServer 同样用 RTT/2 估计（假设链路近似对称）
      const smoothedFrom = store.latencyFromServer === 0
        ? oneWay
        : store.latencyFromServer * (1 - alpha) + oneWay * alpha

      const smoothedTotal = store.networkLatency === 0
        ? rtt
        : store.networkLatency * (1 - alpha) + rtt * alpha

      useGameStore.setState({
        latencyToServer: Math.round(smoothedTo),
        latencyFromServer: Math.round(smoothedFrom),
        networkLatency: Math.round(smoothedTotal),
      })

      return // 不用自己的状态更新其他玩家
    }

    // 其他玩家的状态：只更新，不在这里推导“对方->你”的网络延时（需要对方时钟/服务端时间戳）
    useGameStore.getState().updateOtherPlayer(state)
  })

  // Listen for player leave
  channel.on('presence', { event: 'leave' }, ({ leftPresences }) => {
    for (const presence of leftPresences) {
      const id = (presence as { player_id?: string }).player_id
      if (id) {
        useGameStore.getState().removePlayer(id)
      }
    }
  })

  channel.subscribe(async (status) => {
    if (status === 'SUBSCRIBED') {
      console.log('Joined game channel')
      startSyncing()
    }
  })
}

export function leaveGameChannel() {
  stopSyncing()

  if (channel) {
    channel.unsubscribe()
    channel = null
  }
}

function startSyncing() {
  // Clear any existing sync interval
  if (syncInterval) {
    clearTimeout(syncInterval)
    syncInterval = null
  }

  const syncLoop = () => {
    // Clear the interval reference before checking state
    syncInterval = null

    const { cells, playerId, playerName, status, isAFK, broadcastDelay } = useGameStore.getState()

    // Only sync if game is active
    if (cells.length > 0 && status === 'playing' && channel) {
      // Get largest cell as main cell for sync
      const mainCell = cells.reduce((largest, cell) =>
        cell.radius > largest.radius ? cell : largest
      )

      // Calculate total mass radius (for display size)
      const totalMass = cells.reduce((sum, cell) => {
        const mass = Math.PI * cell.radius * cell.radius
        return sum + mass
      }, 0)
      const totalRadius = Math.sqrt(totalMass / Math.PI)

      const state: PlayerState = {
        id: playerId,
        name: playerName,
        x: mainCell.x,
        y: mainCell.y,
        radius: totalRadius,
        color: mainCell.color,
        spawnTime: mainCell.spawnTime,
        isAFK,
        sentAt: Date.now(), // Add timestamp for latency measurement
      }

      channel.send({
        type: 'broadcast',
        event: 'player_state',
        payload: state,
      })
    }

    // Schedule next sync with current delay (continue even if not playing)
    syncInterval = window.setTimeout(syncLoop, broadcastDelay)
  }

  syncLoop()
}

function stopSyncing() {
  if (syncInterval) {
    clearTimeout(syncInterval)
    syncInterval = null
  }
}

// Broadcast player death
export function broadcastDeath() {
  const { playerId } = useGameStore.getState()
  if (!playerId || !channel) return

  channel.send({
    type: 'broadcast',
    event: 'player_death',
    payload: { id: playerId },
  })
}
