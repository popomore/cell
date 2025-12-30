# Cell.io

一款多人联网细胞吞噬游戏。控制你的细胞，吞噬食物和其他玩家，成为最大的细胞！

Demo: https://main.cell-3ji.pages.dev

## 快速开始

```bash
npm install
npm run dev
```

## 游戏玩法

- **鼠标/触屏** - 控制细胞移动方向
- **吞噬食物** - 吃掉地图上的小点来增大体积
- **吞噬玩家** - 吃掉比你小的玩家（需比对方大 25%）

## 部署

```bash
npm run build
npm run deploy  # 部署到 Cloudflare Pages
```

## 多人游戏配置

1. 创建 [Supabase](https://supabase.com) 项目
2. 复制 `.env.example` 为 `.env`，填入凭据

## 文档

- [游戏设计文档](./docs/GAME_DESIGN.md)

## License

MIT
