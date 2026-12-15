# 每日打卡（daily-habit）

手机端本地优先的每日打卡 / 习惯养成 App。当前为 **M0 工程骨架**：四 Tab 路由、domain 纯函数规则、IndexedDB 事件存储与工程化链路已就绪，业务主流程待后续里程碑接入。

## 技术栈

- Vue 3 + TypeScript + Composition API
- Vant 4 + Pinia + Vue Router 4
- Vite + pnpm + Vitest
- Dexie（IndexedDB）
- Capacitor 7（原生外壳，M0 仅预留配置）

## 目录结构

```text
.
├── capacitor.config.ts        # Capacitor 7 外壳配置（webDir: dist）
├── src
│   ├── App.vue                # 应用外壳：内容区 + 底部 TabBar
│   ├── main.ts                # 注册 Pinia / Router / Vant
│   ├── components/TabBar.vue  # 今日 / 养成 / 数据 / 我的
│   ├── router/index.ts        # hash 路由骨架
│   ├── views/                 # 四个 Tab 占位页
│   ├── stores/app.ts          # Pinia 应用状态
│   ├── config/gameplay.ts     # 玩法运行时配置（喂养消耗等）
│   ├── domain
│   │   ├── constants/economy.ts  # 经济规则常量入口
│   │   ├── rules/                # 打卡 / 养成 / 亲密度 / 喂养纯函数
│   │   ├── time.ts               # 本地日期工具
│   │   └── index.ts              # domain 统一出口
│   ├── db
│   │   ├── schema.ts             # Dexie 事件表结构
│   │   └── eventRepository.ts    # 事件最小读写封装
│   └── styles/index.css
├── eslint.config.js
├── vite.config.ts             # Vite + Vitest 配置
└── tsconfig.json
```

## 启动与构建

```bash
pnpm install      # 安装依赖
pnpm dev          # 本地开发，默认 http://localhost:5173
pnpm test         # Vitest 单元测试
pnpm typecheck    # 类型检查
pnpm lint         # ESLint
pnpm format       # Prettier 格式化
pnpm build        # 类型检查 + 产物构建到 dist/
pnpm preview      # 预览构建产物
```

## 经济规则（已定稿）

| 规则         | 数值                                            |
| ------------ | ----------------------------------------------- |
| 每日打卡结算 | 基础 15 + 全勤 10 + 连续 ≥ 7 天 10，单日上限 35 |
| 养成阶段     | 累计 3 / 10 / 30 / 100 天，共 4 阶段            |
| 亲密度门槛   | 90 / 300 / 900 / 2900（初始 1 级，最高 5 级）   |
| 喂养次数     | 每日上限 3 次                                   |

喂养消耗正在调整为「积分在商城兑换食物」，因此 `src/domain/rules/feeding.ts` 只定义规则与配置结构，食物价格由 `src/config/gameplay.ts` 的 `foodCost` 注入，当前为 `null`（未定价），domain 内不写死。

## 原生外壳（后续）

```bash
pnpm add @capacitor/android && pnpm exec cap add android
pnpm add @capacitor/ios && pnpm exec cap add ios
pnpm cap:sync
```

M0 不执行原生打包，仅保留 `capacitor.config.ts` 与 `cap:sync` 脚本。
