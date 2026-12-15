# 宠物打卡（pet-habit）

手机端本地优先的打卡养成 App。当前为 **M0 工程骨架**：四 Tab 路由、domain 类型与规则、IndexedDB 事件存储、platform 适配层入口与工程化链路已就绪，业务主流程待 M1 接入。

架构依据：[docs/技术架构方案.md](docs/技术架构方案.md)。

## 技术栈

- Vue 3 + TypeScript + Composition API
- Vant 4（按需引入）+ Pinia + Vue Router 4
- Vite + pnpm + Vitest
- Dexie（IndexedDB）
- Capacitor 7（原生外壳，M0 仅预留配置）

## 目录结构

```text
.
├── docs/技术架构方案.md        # 架构定稿，M0/M1 验收依据
├── capacitor.config.ts          # Capacitor 7 外壳配置（webDir: dist）
├── vitest.config.ts
├── src
│   ├── App.vue                  # 应用外壳：内容区 + 底部 TabBar
│   ├── main.ts                  # 注册 Pinia / Router
│   ├── router/index.ts          # hash 路由骨架
│   ├── constants/tabs.ts        # 路由路径与 Tab 配置
│   ├── domain                   # 纯 TS，零框架依赖
│   │   ├── types.ts             # LocalDate / AppEvent / Settings 等唯一数据契约
│   │   ├── economy.ts           # ECONOMY 常量 + 打卡计算 + 喂养规则
│   │   ├── growth.ts            # 天数 + 亲密度双门槛阶段判定
│   │   ├── calendar.ts          # 本地日期键
│   │   └── __tests__/
│   ├── data
│   │   ├── db.ts                # Dexie schema（events / snapshot / backups / meta）
│   │   └── repositories/eventRepo.ts
│   ├── platform                 # 系统能力适配层唯一入口
│   │   ├── index.ts
│   │   └── clock.ts             # 可注入时钟
│   ├── stores/useBootstrap.ts   # 启动流程占位
│   ├── ui
│   │   ├── layout/TabBar.vue
│   │   └── views/{home,pet,stats,settings}/
│   ├── config/gameplay.ts       # 喂养消耗运行时配置（待商城定价）
│   └── styles/index.scss
└── .github/workflows/web-ci.yml # lint / typecheck / test / build
```

## 启动与构建

```bash
pnpm install
pnpm dev          # http://localhost:5173
pnpm test
pnpm typecheck
pnpm lint
pnpm format
pnpm build
pnpm preview
```

## 经济规则（已定稿）

| 规则         | 数值                                                  |
| ------------ | ----------------------------------------------------- |
| 每日打卡结算 | 基础 15 + 全勤 10 + 连续 ≥ 7 天 10，单日上限 35       |
| 养成阶段     | 累计 3 / 10 / 30 / 100 天，对应亲密度 90/300/900/2900 |
| 喂养次数     | 每日上限 3 次                                         |

喂养消耗正在调整为「积分在商城兑换食物」，因此 `domain/economy.ts` 只定义规则与配置结构，食物价格由 `config/gameplay.ts` 的 `foodCost` 注入，当前为 `null`（未定价），domain 内不写死。

## 原生外壳（后续）

```bash
pnpm add @capacitor/android && pnpm exec cap add android
pnpm add @capacitor/ios && pnpm exec cap add ios
pnpm cap:sync
```

M0 不执行原生打包，仅保留 `capacitor.config.ts` 与 `cap:sync` 脚本。M1 前不引入通知 / 文件 / PWA 插件。
