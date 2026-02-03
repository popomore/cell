// WebRTC 信令消息类型
export interface SignalingOffer {
  type: 'offer'
  fromId: string
  toId: string
  sdp: RTCSessionDescriptionInit
}

export interface SignalingAnswer {
  type: 'answer'
  fromId: string
  toId: string
  sdp: RTCSessionDescriptionInit
}

export interface SignalingIceCandidate {
  type: 'ice_candidate'
  fromId: string
  toId: string
  candidate: RTCIceCandidateInit
}

export interface SignalingPlayerJoined {
  type: 'player_joined'
  playerId: string
}

export interface SignalingPlayerLeft {
  type: 'player_left'
  playerId: string
}

export type SignalingMessage =
  | SignalingOffer
  | SignalingAnswer
  | SignalingIceCandidate
  | SignalingPlayerJoined
  | SignalingPlayerLeft

// WebRTC 数据通道消息（纯转发，无业务逻辑）
export interface DataChannelMessage {
  type: 'player_state' | 'player_death'
  payload: unknown
}

// WebRTC 连接状态
export type PeerConnectionState =
  | 'new'
  | 'connecting'
  | 'connected'
  | 'disconnected'
  | 'failed'
  | 'closed'

// WebRTC 配置
export interface WebRTCConfig {
  iceServers?: RTCIceServer[]
  // DataChannel 配置
  ordered?: boolean        // 是否有序（默认 false，降低延时）
  maxRetransmits?: number  // 最大重传次数（默认 0，不重传）
}

// 默认 ICE 服务器配置
export const DEFAULT_ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.cloudflare.com:3478' },
  { urls: 'stun:stun.l.google.com:19302' },
]
