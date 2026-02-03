/**
 * 游戏通道 - 统一接口
 *
 * 架构：
 * - 信令：Supabase Realtime（低频，WebRTC 握手）
 * - 数据：WebRTC DataChannel（高频，游戏状态同步）
 */

import { SignalingChannel } from './SignalingChannel'
import { WebRTCManager } from './WebRTCManager'
import { useGameStore } from '../stores/gameStore'
import type { PlayerState } from '../types'

// 网络模式
type NetworkMode = 'webrtc' | 'offline'

let signaling: SignalingChannel | null = null
let webrtc: WebRTCManager | null = null
let syncInterval: number | null = null
let networkMode: NetworkMode = 'offline'

/**
 * 加入游戏通道
 */
export async function joinGameChannel(): Promise<void> {
  const playerId = useGameStore.getState().playerId
  if (!playerId) {
    console.error('Player ID not set')
    return
  }

  // 初始化信令通道
  signaling = new SignalingChannel()

  // 初始化 WebRTC 管理器
  webrtc = new WebRTCManager({
    ordered: false,      // 无序，降低延时
    maxRetransmits: 0,   // 不重传，适合实时游戏
  })
  webrtc.setLocalId(playerId)

  // 连接信令和 WebRTC
  setupSignalingCallbacks()
  setupWebRTCCallbacks()

  // 加入信令通道
  const joined = await signaling.join(playerId)
  if (!joined) {
    console.log('Running in offline mode - multiplayer disabled')
    networkMode = 'offline'
    return
  }

  networkMode = 'webrtc'
  console.log('Joined game channel (WebRTC mode)')
}

/**
 * 离开游戏通道
 */
export function leaveGameChannel(): void {
  stopSyncing()

  webrtc?.disconnectAll()
  webrtc = null

  signaling?.leave()
  signaling = null

  networkMode = 'offline'
}

/**
 * 广播玩家死亡
 */
export function broadcastDeath(): void {
  const { playerId } = useGameStore.getState()
  if (!playerId || !webrtc) return

  const message = JSON.stringify({
    type: 'player_death',
    payload: { id: playerId },
  })

  webrtc.broadcast(message)
}

// ============ 内部实现 ============

function setupSignalingCallbacks(): void {
  if (!signaling || !webrtc) return

  // 收到信令消息，转发给 WebRTC
  signaling.onSignalingMessage = (message) => {
    webrtc?.handleSignaling(message)
  }

  // 信令连接成功，连接到现有玩家
  signaling.onConnected = async (existingPeers) => {
    console.log(`Found ${existingPeers.length} existing peers`)

    // 主动连接到所有现有玩家
    for (const peerId of existingPeers) {
      await webrtc?.connectToPeer(peerId)
    }

    // 开始同步
    startSyncing()
  }
}

function setupWebRTCCallbacks(): void {
  if (!webrtc || !signaling) return

  // WebRTC 需要发送信令时，通过 Supabase 发送
  webrtc.onSendSignaling = (message) => {
    signaling?.send(message)
  }

  // 收到数据（纯透传），在这里解析并处理
  webrtc.onData = (fromId, data) => {
    handleIncomingData(fromId, data)
  }

  // Peer 连接状态
  webrtc.onPeerConnected = (peerId) => {
    console.log(`Connected to peer: ${peerId}`)
  }

  webrtc.onPeerDisconnected = (peerId) => {
    console.log(`Disconnected from peer: ${peerId}`)
    useGameStore.getState().removePlayer(peerId)
  }
}

/**
 * 处理收到的数据（业务逻辑在这里）
 */
function handleIncomingData(_fromId: string, data: ArrayBuffer | string): void {
  try {
    const text = typeof data === 'string' ? data : new TextDecoder().decode(data)
    const message = JSON.parse(text) as {
      type: string
      payload: PlayerState | { id: string }
    }

    const { playerId } = useGameStore.getState()
    const now = Date.now()

    switch (message.type) {
      case 'player_state': {
        const state = message.payload as PlayerState

        // RTT 测量（如果收到自己的消息回声）
        if (state.id === playerId && state.sentAt) {
          const rtt = now - state.sentAt
          updateLatency(rtt)
          return
        }

        // 更新其他玩家状态
        useGameStore.getState().updateOtherPlayer(state)
        break
      }

      case 'player_death': {
        const { id } = message.payload as { id: string }
        if (id !== playerId) {
          useGameStore.getState().removePlayer(id)
        }
        break
      }
    }
  } catch (e) {
    console.warn('Failed to parse incoming data:', e)
  }
}

/**
 * 更新延时统计
 */
function updateLatency(rtt: number): void {
  const store = useGameStore.getState()
  const alpha = 0.1
  const oneWay = rtt / 2

  const smoothedTo =
    store.latencyToServer === 0
      ? oneWay
      : store.latencyToServer * (1 - alpha) + oneWay * alpha

  const smoothedFrom =
    store.latencyFromServer === 0
      ? oneWay
      : store.latencyFromServer * (1 - alpha) + oneWay * alpha

  const smoothedTotal =
    store.networkLatency === 0
      ? rtt
      : store.networkLatency * (1 - alpha) + rtt * alpha

  useGameStore.setState({
    latencyToServer: Math.round(smoothedTo),
    latencyFromServer: Math.round(smoothedFrom),
    networkLatency: Math.round(smoothedTotal),
  })
}

/**
 * 开始同步
 */
function startSyncing(): void {
  if (syncInterval) {
    clearTimeout(syncInterval)
    syncInterval = null
  }

  const syncLoop = () => {
    syncInterval = null

    const { cells, playerId, playerName, status, isAFK, broadcastDelay } =
      useGameStore.getState()

    // 只在游戏中且有 WebRTC 连接时同步
    if (cells.length > 0 && status === 'playing' && webrtc) {
      // 获取最大的细胞作为主细胞
      const mainCell = cells.reduce(
        (largest: typeof cells[0], cell: typeof cells[0]) =>
          cell.radius > largest.radius ? cell : largest
      )

      // 计算总质量半径
      const totalMass = cells.reduce((sum: number, cell: typeof cells[0]) => {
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
        sentAt: Date.now(),
      }

      // 通过 WebRTC 广播
      const message = JSON.stringify({
        type: 'player_state',
        payload: state,
      })
      webrtc.broadcast(message)
    }

    // 继续下一次同步
    syncInterval = window.setTimeout(syncLoop, broadcastDelay)
  }

  syncLoop()
}

/**
 * 停止同步
 */
function stopSyncing(): void {
  if (syncInterval) {
    clearTimeout(syncInterval)
    syncInterval = null
  }
}

/**
 * 获取当前网络模式
 */
export function getNetworkMode(): NetworkMode {
  return networkMode
}

/**
 * 获取已连接的玩家数量
 */
export function getConnectedPlayerCount(): number {
  return webrtc?.getConnectedPeerCount() ?? 0
}
