/**
 * WebRTC 管理器 - 纯数据转发，无业务逻辑
 *
 * 职责：
 * - 管理与其他玩家的 P2P 连接
 * - 通过 DataChannel 发送/接收数据
 * - 不处理任何游戏逻辑，只做数据透传
 */

import {
  type SignalingMessage,
  type WebRTCConfig,
  DEFAULT_ICE_SERVERS,
} from './types'

export interface PeerConnection {
  pc: RTCPeerConnection
  dc: RTCDataChannel | null
  state: 'connecting' | 'connected' | 'failed'
}

export class WebRTCManager {
  private localId: string = ''
  private peers: Map<string, PeerConnection> = new Map()
  private config: WebRTCConfig

  // 回调：发送信令消息（由外部实现，通过 Supabase 发送）
  public onSendSignaling?: (message: SignalingMessage) => void

  // 回调：收到数据（纯透传，不解析）
  public onData?: (fromId: string, data: ArrayBuffer | string) => void

  // 回调：连接状态变化
  public onPeerConnected?: (peerId: string) => void
  public onPeerDisconnected?: (peerId: string) => void

  constructor(config: WebRTCConfig = {}) {
    this.config = {
      iceServers: config.iceServers || DEFAULT_ICE_SERVERS,
      ordered: config.ordered ?? false,
      maxRetransmits: config.maxRetransmits ?? 0,
    }
  }

  /**
   * 设置本地玩家 ID
   */
  setLocalId(id: string): void {
    this.localId = id
  }

  /**
   * 主动连接到一个 peer（作为 initiator 发起 offer）
   */
  async connectToPeer(peerId: string): Promise<void> {
    if (this.peers.has(peerId)) {
      console.log(`Already connected/connecting to ${peerId}`)
      return
    }

    console.log(`Initiating connection to ${peerId}`)
    const pc = this.createPeerConnection(peerId)
    this.peers.set(peerId, { pc, dc: null, state: 'connecting' })

    // 作为 initiator，创建 DataChannel
    const dc = pc.createDataChannel('game', {
      ordered: this.config.ordered,
      maxRetransmits: this.config.maxRetransmits,
    })
    this.setupDataChannel(dc, peerId)

    // 创建 offer
    const offer = await pc.createOffer()
    await pc.setLocalDescription(offer)

    this.onSendSignaling?.({
      type: 'offer',
      fromId: this.localId,
      toId: peerId,
      sdp: offer,
    })
  }

  /**
   * 处理收到的信令消息
   */
  async handleSignaling(message: SignalingMessage): Promise<void> {
    switch (message.type) {
      case 'offer':
        await this.handleOffer(message.fromId, message.sdp)
        break
      case 'answer':
        await this.handleAnswer(message.fromId, message.sdp)
        break
      case 'ice_candidate':
        await this.handleIceCandidate(message.fromId, message.candidate)
        break
      case 'player_joined':
        // 新玩家加入，主动连接
        await this.connectToPeer(message.playerId)
        break
      case 'player_left':
        this.disconnectPeer(message.playerId)
        break
    }
  }

  /**
   * 发送数据给所有已连接的 peer（纯透传）
   */
  broadcast(data: ArrayBuffer | string): void {
    for (const [peerId, peer] of this.peers) {
      if (peer.dc && peer.dc.readyState === 'open') {
        try {
          if (typeof data === 'string') {
            peer.dc.send(data)
          } else {
            peer.dc.send(data)
          }
        } catch (e) {
          console.warn(`Failed to send to ${peerId}:`, e)
        }
      }
    }
  }

  /**
   * 发送数据给指定 peer（纯透传）
   */
  sendTo(peerId: string, data: ArrayBuffer | string): void {
    const peer = this.peers.get(peerId)
    if (peer?.dc?.readyState === 'open') {
      if (typeof data === 'string') {
        peer.dc.send(data)
      } else {
        peer.dc.send(data)
      }
    }
  }

  /**
   * 获取已连接的 peer 数量
   */
  getConnectedPeerCount(): number {
    let count = 0
    for (const peer of this.peers.values()) {
      if (peer.state === 'connected') {
        count++
      }
    }
    return count
  }

  /**
   * 获取所有已连接的 peer ID
   */
  getConnectedPeerIds(): string[] {
    const ids: string[] = []
    for (const [id, peer] of this.peers) {
      if (peer.state === 'connected') {
        ids.push(id)
      }
    }
    return ids
  }

  /**
   * 断开指定 peer
   */
  disconnectPeer(peerId: string): void {
    const peer = this.peers.get(peerId)
    if (peer) {
      peer.dc?.close()
      peer.pc.close()
      this.peers.delete(peerId)
      this.onPeerDisconnected?.(peerId)
    }
  }

  /**
   * 断开所有连接
   */
  disconnectAll(): void {
    for (const peerId of this.peers.keys()) {
      this.disconnectPeer(peerId)
    }
  }

  // ============ 私有方法 ============

  private createPeerConnection(peerId: string): RTCPeerConnection {
    const pc = new RTCPeerConnection({
      iceServers: this.config.iceServers,
    })

    // ICE candidate 处理
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        this.onSendSignaling?.({
          type: 'ice_candidate',
          fromId: this.localId,
          toId: peerId,
          candidate: event.candidate.toJSON(),
        })
      }
    }

    // 连接状态变化
    pc.onconnectionstatechange = () => {
      const peer = this.peers.get(peerId)
      if (!peer) return

      switch (pc.connectionState) {
        case 'connected':
          peer.state = 'connected'
          this.onPeerConnected?.(peerId)
          break
        case 'disconnected':
        case 'failed':
        case 'closed':
          this.disconnectPeer(peerId)
          break
      }
    }

    // 接收 DataChannel（作为 answerer）
    pc.ondatachannel = (event) => {
      this.setupDataChannel(event.channel, peerId)
    }

    return pc
  }

  private setupDataChannel(dc: RTCDataChannel, peerId: string): void {
    dc.binaryType = 'arraybuffer'

    dc.onopen = () => {
      console.log(`DataChannel opened with ${peerId}`)
      const peer = this.peers.get(peerId)
      if (peer) {
        peer.dc = dc
        peer.state = 'connected'
        this.onPeerConnected?.(peerId)
      }
    }

    dc.onmessage = (event) => {
      // 纯透传，不解析数据
      this.onData?.(peerId, event.data)
    }

    dc.onclose = () => {
      console.log(`DataChannel closed with ${peerId}`)
      this.disconnectPeer(peerId)
    }

    dc.onerror = (error) => {
      console.error(`DataChannel error with ${peerId}:`, error)
    }

    // 保存 DataChannel 引用
    const peer = this.peers.get(peerId)
    if (peer) {
      peer.dc = dc
    }
  }

  private async handleOffer(
    fromId: string,
    sdp: RTCSessionDescriptionInit
  ): Promise<void> {
    console.log(`Received offer from ${fromId}`)

    // 如果已存在连接，先关闭
    if (this.peers.has(fromId)) {
      this.disconnectPeer(fromId)
    }

    const pc = this.createPeerConnection(fromId)
    this.peers.set(fromId, { pc, dc: null, state: 'connecting' })

    await pc.setRemoteDescription(sdp)
    const answer = await pc.createAnswer()
    await pc.setLocalDescription(answer)

    this.onSendSignaling?.({
      type: 'answer',
      fromId: this.localId,
      toId: fromId,
      sdp: answer,
    })
  }

  private async handleAnswer(
    fromId: string,
    sdp: RTCSessionDescriptionInit
  ): Promise<void> {
    console.log(`Received answer from ${fromId}`)
    const peer = this.peers.get(fromId)
    if (peer) {
      await peer.pc.setRemoteDescription(sdp)
    }
  }

  private async handleIceCandidate(
    fromId: string,
    candidate: RTCIceCandidateInit
  ): Promise<void> {
    const peer = this.peers.get(fromId)
    if (peer) {
      try {
        await peer.pc.addIceCandidate(candidate)
      } catch (e) {
        console.warn(`Failed to add ICE candidate from ${fromId}:`, e)
      }
    }
  }
}
