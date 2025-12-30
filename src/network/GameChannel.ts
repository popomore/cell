import type { RealtimeChannel } from '@supabase/supabase-js'
import { getSupabaseClient } from './SupabaseClient'
import { useGameStore } from '../stores/gameStore'
import type { PlayerState } from '../types'
import { NETWORK } from '../constants'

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

  // 监听其他玩家的状态广播
  channel.on('broadcast', { event: 'player_state' }, ({ payload }) => {
    const state = payload as PlayerState
    useGameStore.getState().updateOtherPlayer(state)
  })

  // 监听玩家离开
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
  if (syncInterval) return

  syncInterval = window.setInterval(() => {
    const { cells, playerId, playerName, status, isAFK } = useGameStore.getState()
    if (cells.length === 0 || status !== 'playing' || !channel) return

    // 获取最大的细胞作为主细胞进行同步
    const mainCell = cells.reduce((largest, cell) =>
      cell.radius > largest.radius ? cell : largest
    )

    // 计算总质量对应的半径（用于显示总体大小）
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
    }

    channel.send({
      type: 'broadcast',
      event: 'player_state',
      payload: state,
    })
  }, NETWORK.SYNC_RATE)
}

function stopSyncing() {
  if (syncInterval) {
    clearInterval(syncInterval)
    syncInterval = null
  }
}

// 广播玩家死亡
export function broadcastDeath() {
  const { playerId } = useGameStore.getState()
  if (!playerId || !channel) return

  channel.send({
    type: 'broadcast',
    event: 'player_death',
    payload: { id: playerId },
  })
}
