/**
 * 信令通道 - 使用 Supabase Realtime
 *
 * 职责：
 * - WebRTC 信令交换（offer/answer/ICE candidate）
 * - 玩家加入/离开通知
 * - Presence 在线状态管理
 */

import type { RealtimeChannel } from '@supabase/supabase-js'
import { getSupabaseClient } from './SupabaseClient'
import type { SignalingMessage } from './types'

const SIGNALING_CHANNEL_NAME = 'webrtc-signaling'

export class SignalingChannel {
  private channel: RealtimeChannel | null = null
  private localId: string = ''
  private connectedPeers: Set<string> = new Set()

  // 回调：收到信令消息
  public onSignalingMessage?: (message: SignalingMessage) => void

  // 回调：连接状态
  public onConnected?: (existingPeers: string[]) => void
  public onDisconnected?: () => void

  /**
   * 加入信令通道
   */
  async join(playerId: string): Promise<boolean> {
    const supabase = getSupabaseClient()
    if (!supabase) {
      console.log('Supabase not configured - signaling disabled')
      return false
    }

    this.localId = playerId

    this.channel = supabase.channel(SIGNALING_CHANNEL_NAME, {
      config: {
        presence: { key: playerId },
      },
    })

    // 监听信令消息（定向消息，只处理发给自己的）
    this.channel.on('broadcast', { event: 'signaling' }, (event: { payload: SignalingMessage }) => {
      const message = event.payload as SignalingMessage
      // 只处理发给自己的信令
      if ('toId' in message && message.toId === this.localId) {
        this.onSignalingMessage?.(message)
      }
    })

    // 监听玩家加入
    this.channel.on('presence', { event: 'join' }, ({ newPresences }: { newPresences: Array<{ presence_ref?: string }> }) => {
      for (const presence of newPresences) {
        const peerId = presence.presence_ref
        if (peerId && peerId !== this.localId && !this.connectedPeers.has(peerId)) {
          this.connectedPeers.add(peerId)
          this.onSignalingMessage?.({
            type: 'player_joined',
            playerId: peerId,
          })
        }
      }
    })

    // 监听玩家离开
    this.channel.on('presence', { event: 'leave' }, ({ leftPresences }: { leftPresences: Array<{ presence_ref?: string }> }) => {
      for (const presence of leftPresences) {
        const peerId = presence.presence_ref
        if (peerId && this.connectedPeers.has(peerId)) {
          this.connectedPeers.delete(peerId)
          this.onSignalingMessage?.({
            type: 'player_left',
            playerId: peerId,
          })
        }
      }
    })

    // 同步 presence 状态
    this.channel.on('presence', { event: 'sync' }, () => {
      const state = this.channel?.presenceState() || {}
      const currentPeers = new Set<string>()

      for (const presences of Object.values(state)) {
        for (const presence of presences as Array<{ presence_ref?: string }>) {
          const peerId = presence.presence_ref
          if (peerId && peerId !== this.localId) {
            currentPeers.add(peerId)
          }
        }
      }

      // 检测新加入的玩家
      for (const peerId of currentPeers) {
        if (!this.connectedPeers.has(peerId)) {
          this.connectedPeers.add(peerId)
        }
      }

      // 检测离开的玩家
      for (const peerId of this.connectedPeers) {
        if (!currentPeers.has(peerId)) {
          this.connectedPeers.delete(peerId)
          this.onSignalingMessage?.({
            type: 'player_left',
            playerId: peerId,
          })
        }
      }
    })

    return new Promise((resolve) => {
      this.channel!.subscribe(async (status: string) => {
        if (status === 'SUBSCRIBED') {
          // 追踪 presence
          await this.channel!.track({ player_id: playerId })

          // 获取当前在线的玩家
          const state = this.channel!.presenceState()
          const existingPeers: string[] = []

          for (const presences of Object.values(state)) {
            for (const presence of presences as Array<{ presence_ref?: string }>) {
              const peerId = presence.presence_ref
              if (peerId && peerId !== this.localId) {
                existingPeers.push(peerId)
                this.connectedPeers.add(peerId)
              }
            }
          }

          console.log(`Signaling joined, existing peers: ${existingPeers.length}`)
          this.onConnected?.(existingPeers)
          resolve(true)
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.error('Signaling channel error:', status)
          resolve(false)
        }
      })
    })
  }

  /**
   * 发送信令消息
   */
  send(message: SignalingMessage): void {
    if (!this.channel) {
      console.warn('Signaling channel not connected')
      return
    }

    this.channel.send({
      type: 'broadcast',
      event: 'signaling',
      payload: message,
    })
  }

  /**
   * 离开信令通道
   */
  leave(): void {
    if (this.channel) {
      this.channel.unsubscribe()
      this.channel = null
    }
    this.connectedPeers.clear()
    this.onDisconnected?.()
  }

  /**
   * 获取当前在线的玩家 ID 列表
   */
  getOnlinePeers(): string[] {
    return Array.from(this.connectedPeers)
  }
}
