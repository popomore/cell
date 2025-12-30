# Cell.io - 多人细胞吞噬游戏设计文档

## 游戏概述

一款类似 Agar.io 的多人联网游戏，玩家控制细胞，通过吞噬食物和其他玩家来成长。

## 核心玩法

### 基础机制
- 玩家控制一个细胞在地图上移动
- 吞噬散落的小点（食物）增大体积
- 吞噬比自己小的玩家获得其质量
- 被比自己大的玩家吞噬则游戏结束

### 操作方式
- **鼠标移动**: 控制细胞移动方向

### 游戏规则
- 细胞越大，移动速度越慢
- 最小吞噬条件：质量 > 目标质量 * 1.25
- 地图有边界限制 (4000 x 4000)

## 技术架构

### 前端技术栈
- **框架**: React + TypeScript
- **游戏渲染**: HTML5 Canvas
- **状态管理**: Zustand
- **网络通信**: Supabase Realtime (Broadcast + Presence)
- **构建工具**: Vite
- **部署**: Cloudflare Pages

### 后端 (Supabase)
- **实时通信**: Supabase Realtime

## 项目结构

```
cell/
├── src/
│   ├── game/
│   │   ├── Engine.ts          # 游戏引擎主循环
│   │   └── Renderer.ts        # Canvas 渲染器
│   ├── network/
│   │   ├── SupabaseClient.ts  # Supabase 客户端
│   │   └── GameChannel.ts     # Realtime 游戏频道
│   ├── ui/
│   │   ├── components/
│   │   │   ├── GameOver.tsx   # 游戏结束
│   │   │   └── StartScreen.tsx # 开始界面
│   │   └── App.tsx
│   ├── stores/
│   │   └── gameStore.ts       # Zustand 状态管理
│   ├── types/
│   │   └── index.ts           # 类型定义
│   ├── constants.ts           # 游戏常量
│   └── main.tsx
├── index.html
├── vite.config.ts
├── package.json
└── tsconfig.json
```

## 开发指南

### 本地开发

```bash
# 安装依赖
npm install

# 启动开发服务器
npm run dev

# 构建
npm run build
```

### 配置 Supabase（可选，用于多人游戏）

1. 创建 Supabase 项目
2. 复制 `.env.example` 为 `.env`
3. 填入 Supabase URL 和 Anon Key

```
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

## MVP 功能

- [x] 匿名游玩（输入用户名即可）
- [x] 单房间多人游戏
- [x] 鼠标控制移动
- [x] 吞噬食物和其他玩家
- [x] 开始界面
- [x] 游戏结束界面

## 扩展玩法（后续迭代）

- [ ] 实时排行榜
- [ ] 分裂 (Space) 和喷射质量 (W)
- [ ] 小地图
- [ ] 团队模式
- [ ] 大逃杀模式（地图缩圈）
- [ ] 特殊道具/技能
- [ ] 皮肤系统
- [ ] AI 机器人
