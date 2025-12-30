# Cell.io

一款类似 Agar.io 的多人联网细胞吞噬游戏。控制你的细胞，吞噬食物和其他玩家，成为最大的细胞！

## 游戏玩法

- 🖱️ **鼠标移动** - 控制细胞移动方向
- 🟢 **吞噬食物** - 吃掉地图上的小点来增大体积
- 🔴 **吞噬玩家** - 吃掉比你小的玩家（需要比对方大 25%）
- ⚠️ **躲避危险** - 避开比你大的玩家，否则会被吃掉

## 技术栈

- **前端**: React + TypeScript + Vite
- **游戏渲染**: HTML5 Canvas
- **状态管理**: Zustand
- **多人同步**: Supabase Realtime
- **部署**: Cloudflare Pages

## 快速开始

```bash
# 安装依赖
npm install

# 启动开发服务器
npm run dev

# 构建生产版本
npm run build

# 部署到 Cloudflare Pages
npm run deploy
```

## 配置多人游戏（可选）

默认为单机模式。如需启用多人功能：

1. 创建 [Supabase](https://supabase.com) 项目
2. 复制 `.env.example` 为 `.env`
3. 填入 Supabase 凭据：

```env
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

## 项目结构

```
src/
├── game/
│   ├── Engine.ts       # 游戏主循环
│   └── Renderer.ts     # Canvas 渲染器
├── network/
│   ├── SupabaseClient.ts
│   └── GameChannel.ts  # 多人同步
├── stores/
│   └── gameStore.ts    # 状态管理
├── ui/
│   ├── App.tsx
│   └── components/
│       ├── StartScreen.tsx
│       └── GameOver.tsx
├── types/index.ts
└── constants.ts
```

## 扩展玩法（计划中）

- [ ] 实时排行榜
- [ ] 分裂 (Space) 和喷射质量 (W)
- [ ] 小地图
- [ ] 团队模式
- [ ] 大逃杀模式
- [ ] 皮肤系统
- [ ] AI 机器人

## License

MIT
