# 日日喂（pet-habit）

手机端本地优先的打卡养成 App「日日喂」（宠物默认名「糯米」）。当前为 **M1 核心循环 + 商城与喂养 + 本地通知提醒 + 习惯类型扩展 + 首次引导**：新用户五步引导、习惯创建与管理（每日一次 / 每日计数 / 每周目标）、每日打卡结算、宠物成长与外观、统计月历、每日本地通知、JSON 导出导入、食物兑换与喂养、装饰兑换全部可用，数据只存在本机。

架构依据：[docs/技术架构方案.md](docs/技术架构方案.md)。

## 技术栈

- Vue 3 + TypeScript + Composition API
- Vant 4（按需引入）+ Pinia + Vue Router 4
- Vite + pnpm + Vitest
- Dexie（IndexedDB，事件表 append-only + 投影计算）
- Capacitor 7 + `@capacitor/local-notifications`（原生外壳与本地通知）

## 已实现功能（M1）

| 页面 | 能力                                                                                                              |
| ---- | ----------------------------------------------------------------------------------------------------------------- |
| 引导 | 首次启动五步走：欢迎 → 给宠物起名 → 选模板或自定义第一个习惯 → 设置提醒（可跳过）→ 完成页（说明已赠送 2 份干粮、怎么喂养、商城在哪） |
| 今日 | 创建/编辑习惯（上限 3）、每日一次 / 每日计数 / 每周目标三种类型、逐个打卡与进度展示、每日结算与可解释得分明细、库存有粮时原地喂完、库存为空时的单次补货提示、漏卡提示条补签 |
| 养成 | 四阶段可见形态（SVG 占位可替换）、双门槛进度、3/10/30/100 天节点、已佩戴装饰、图鉴与商城入口        |
| 图鉴 | 四阶段形态（已解锁/未解锁）、装饰收集与佩戴切换、进化与里程碑赠送的特别料理                            |
| 商城 | 一键补货（按今日剩余喂养次数自动组合）、四种食物兑换与限购 / 解锁提示、库存汇总、3 个基础装饰（星星购买、可佩戴） |
| 数据 | 累计/当前/最长连续天数、本月打卡、累计次数与亲密度、月历热力（漏卡日期可点击补签）                                 |
| 我的 | 宠物改名（免费）、习惯管理（编辑类型 / 目标 / 归档）、提醒开关与时间（驱动每日本地通知）、JSON 导出/导入（校验和 + 预览 + 自动备份）、版本信息 |

商城与图鉴都是养成页的子页（`/shop`、`/codex`，进入后隐藏底部 Tab，不新增底部 Tab）。食物与装饰价格、星星产出集中在 `src/config/commerce.ts`，补签规则集中在 `src/config/makeup.ts`，domain 层只做规则计算。

## 养成表现层（V1.2）

- **四阶段形态（A 方向「麻薯团子」）**：同一只无定形糯米团长大——奶团（豆点耳 / 无尾）→ 糯米团（豆点耳长高 / 1 颗绒球尾）→ 长耳糯米（圆角猫耳 / 2 颗绒球尾）→ 灵猫糯米（大猫耳 / 3 颗绒球尾 + 柔光星屑）。几何、五官比例、心情姿态、装饰锚点全部集中在 `src/ui/theme/petLook.ts`，配色与情绪滤镜在 `src/ui/theme/tokens.ts`；`PetStageArt.vue` 只负责绘制，仅随 `stageIndex` 变化，不参与任何数值或阶段判定。
- **心情差异**：happy 睁眼上扬、normal 睁眼平嘴、down 半闭眼耷耳、sad 上弯闭眼收尾；只降饱和与明度（sad `saturate(.38)`，不用 grayscale），不出现泪滴、伤口等惩罚性符号。
- **图鉴**：养成页「查看图鉴」进入 `/codex`，展示 4 个阶段形态（未解锁置灰并标注条件）、3 个装饰（拥有/佩戴状态）、特别料理收集进度与里程碑。
- **装饰佩戴**：`decorationEquip` 事件记录佩戴（`null` 为摘下），投影取最后一条，因此同时只戴一件；图鉴与商城都可佩戴/摘下，宠物形象实时显示围巾、草帽或星星挂饰。纯外观，不改天数、亲密度、积分与阶段。
- **特别料理来源**：只在进化与里程碑时赠送，按「已达成 - 已发放」幂等补发——每解锁一个阶段赠 1 份，累计打卡 7 / 30 / 100 天各赠 1 份（配置在 `FEAST_GRANTS`）。

## 习惯类型（V1.3）

| 类型 | 完成判定 | 今日页交互 |
| ---- | -------- | ---------- |
| 每日一次（默认） | 当天有一次 `checkin` | 点一次打卡 |
| 每日计数（1-20 次） | 当天累计次数达到目标，最后一次同时写入 `checkin` | 每次点 `+1`，显示 `今天 x / N 次` 与进度条 |
| 每周目标（1-7 次） | 本周（周一至周日）有 N 天完成；达标后本周剩余天数不再是待办 | 显示 `本周 x / N 次`，达标当天记一次 |

- **积分口径完全不变**：仍按 `buildScoreBreakdown` 计算，基础 15 + 全勤 10 + 连续 ≥ 7 天 10、单日上限 35；计数型的 `+1` 只写 `habitProgress` 事件（无亲密度、无积分、不算打卡天数），只有达到目标写成 `checkin` 的那一次才触发每日结算。
- **全勤只看每日类习惯（V1.8 修正）**：全勤分母 = 今天的每日一次 + 每日计数习惯，周目标习惯不进分母；周目标今天不做不会扣全勤，当天完成也照旧按原公式结算。周目标已在昨天之前达标的，今天不计入待办。今天没有任何每日类习惯时（只有周目标 / 每日类习惯全部归档），全勤视为不设门槛，当天有打卡即照发 10 分，不减少原收益。
- **明细解释**：今日得分明细在「今日全勤」下直接写清缺口（哪条习惯、还差几次）与周目标的本周进度，`AllHabitsStatus` 由 `src/domain/allHabits.ts` 统一产出。
- **不改成长规则**：阶段（3/10/30/100 天 + 亲密度）与喂养、补签、装饰逻辑完全没有改动，`habitProgress` 不进累计天数与连续天数。
- 类型与目标存在 `Habit.type` / `Habit.target`，规则常量在 `src/domain/habits.ts`（`HABIT_TARGET_RANGE` / `DEFAULT_HABIT_TARGET`），进度判定在 `src/domain/habitProgress.ts`。

## 首次引导（V1.4）

- **入口**：启动后若事件表里没有 `onboardingComplete`、且没有任何使用痕迹（没建过习惯、也没有打卡 / 计数进度 / 补签），`App.vue` 自动把路由替换到 `/onboarding`（全屏、隐藏底部 Tab）；已完成用户与升级上来的老用户保持原路由，直接进今日页。手动访问 `/onboarding` 的已完成用户会被送回今日页。
- **五步流程**：欢迎 → 给宠物起名（1-8 字，`updatePetName` 落库）→ 创建第一个习惯（4 个模板：喝水 8 次/天、早睡、读书、运动 3 次/周；也可打开现有习惯编辑器自定义）→ 设置提醒时间（可「暂时跳过」）→ 完成页。
- **完成页**：明确「已赠送 2 份基础干粮」，并说明今日页「喂养」卡片怎么用、商城在养成页 →「商城」；提供「去今日页」「先去商城看看」两个出口。
- **上一步 / 跳过**：每一步都能返回上一步；顶部「跳过引导」立即写入完成事件，之后启动不再出现。重开中途退出也会从欢迎页重新走，但已创建的习惯与名字已经落库。
- **状态存储**：只写一条 `onboardingComplete` 事件（`skipped` 记录是正常完成还是中途跳过），投影新增 `onboardingCompleted` 与 `onboardingRequired`。不改设置表、不发积分、不发粮（2 份干粮仍由原有的 `ensureOnboardingGrant` 发放）。
- **模板配置**：`src/config/onboarding.ts`，可直接增删常见习惯；引导视图在 `src/ui/views/onboarding/OnboardingView.vue`。

## 文案与品牌（V1.5）

- **命名**：应用名统一为「日日喂」，宠物默认名「糯米」。页面标题、PWA manifest 的 `name` / `short_name`、Android `app_name` / `title_activity_main` 与 README 全部同步；`applicationId` 保持 `com.lengxuetaotie.petcheckin` 不变，覆盖安装仍是同一个应用。导出文件里的内部标识 `pet-habit` 也不变，避免旧备份校验失败。
- **文案结构**：所有产品文案集中在 `src/constants/copy.ts`（品牌、通知、情绪节点、即时反馈、首次引导、提醒设置、习惯类型说明），模板只做取值与插值；得分与阶段文案在 `src/constants/score.ts`。
- **语气**：主调轻搞怪，吐槽是撒娇，不出现羞辱、催命、惩罚式表达；断签、回归、进阶三个情绪节点用温柔档（`EMOTION_COPY`），与主调共用同一只宠物的口吻，不切换角色。
- **情绪节点落点**：断签 / 久别显示在养成页的心情文案（按距上次打卡天数切换）；回归在补卡成功时替换常规成功提示；进阶在当天打卡导致阶段解锁时优先展示。
- **改名免费**：当前代码里改名本来就不扣星（20 星是装饰价格，不是改名费），本轮按「取消收费」处理，首次与后续改名都不产生星星事件，经济与成长数值不变；「我的」页改名弹窗会提示「改名免费，随时可以改」。

## 动效与触感（V1.6）

所有动画只改 `transform` / `opacity`（颜色与滤镜过渡仅重绘，不触发布局），关键元素加 `will-change`，粒子类节点有上限，动画层 `pointer-events: none`，不阻塞任何点击；定时器在组件卸载时统一清理。

| 动效 | 触发点 | 时长 / 节奏 |
| ---- | ------ | ----------- |
| 待机呼吸 | 四阶段形态常驻 | 3.8s 循环，`translateY(-3%) + scale(1.025)` |
| 眨眼 | 四阶段形态常驻（睁眼时） | 4.8s 循环，单次 0.2s 内完成 `scaleY` |
| 心情过渡 | 心情从 happy/normal 切到 down/sad 或恢复 | 0.6s transform + opacity；滤镜 0.3s |
| 勾选动作 | 打卡成功 | 0.42s 弹性缩放 + 轻微旋转 |
| 得分飘字 | 每次实际加分 | 每行 1.2s 上浮淡出；基础 → 全勤 → 连续按 140ms 递进 |
| 喂养 | 今日页成功喂食 | 食物粒子 0.72s（最多 3 个，间隔 110ms）→ 咀嚼 0.5s×2 → 满足 0.9s；亲密度条 0.45s `scaleX` 推进 |
| 进阶 | 当天打卡导致阶段解锁 | 全屏光效 1.9s（闪白 + 三圈扩散 + 卡片），期间不接管指针事件 |
| 触感 | 计数 +1 / 喂食：轻；打卡完成 / 连喂 / 进阶：中 | Capacitor Haptics，异步触发，不 await |

- **降级**：原生走 `@capacitor/haptics`（impact Light / Medium）；Web 有 `navigator.vibrate` 就用，桌面或系统限制静默返回 `false`，从不抛错。动效节点在 Web 同样可用。
- **减少动态效果**：`useReducedMotion` 监听 `prefers-reduced-motion` 实时切换，JS 层直接不生成飘字 / 粒子 / 光效；CSS 层同时有 `@media (prefers-reduced-motion: reduce)` 兜底关闭动画与过渡。
- **数值不变**：动效只消费现有的结算结果与投影值，不写事件、不改积分 / 亲密度 / 阶段规则；连点由原有 `pendingHabitId` 与数据层幂等保证不出错。

## 正式签名与版本号（V1.7）

### 签名材料（仓库外保存）

| 项 | 值 |
| -- | -- |
| 文件名 | `ririwei-release.jks` |
| 存放位置 | 仓库外两处：本机 `/workspace/keys/ririwei-release.jks`、团队共享盘持久目录 `…/agv2_c267af3cdd673bedf1489cb37635ea38f34f62b6/keys/ririwei-release.jks` |
| 别名 alias | `ririwei` |
| 密钥库口令 | 见交付说明（与 key 口令相同） |
| 算法 | RSA 2048，SHA384withRSA，有效期 36500 天（100 年） |
| 证书 SHA-256 | `17:29:17:75:4A:D7:8B:0C:2A:BB:2B:11:91:BB:1D:03:63:72:5E:B5:A0:6B:56:EF:7C:45:95:73:A2:EF:7F:6C` |

**这是 2026-12-16 重新生成的证书**（原证书 `54:D8:B9:FD…C0:3B:42` 的 keystore 已确认丢失）。签名证书变了，Android 会把新包当成另一个应用：**装过旧证书包的设备必须先卸载旧版，再安装新包**；卸载会清掉本机应用数据，安装前务必先在旧版里「导出备份」，装好新版后再导入。此后所有版本都用这套新证书，才能正常覆盖升级。

**这个文件丢了就再也签不出能覆盖升级的包**：请把 `.jks` 与两个口令分别存两处（本机密码管理器 + 共享盘/私有网盘），不要只留在构建机上。

### 本地打 release 包

```bash
pnpm build && pnpm exec cap sync android   # 产出 dist 并同步进 android 工程
node scripts/patch-android-release.mjs      # cap add/sync 后补回签名与 minify 配置

export ANDROID_KEYSTORE_FILE=/绝对路径/ririwei-release.jks
export ANDROID_KEYSTORE_PASSWORD='...'
export ANDROID_KEY_ALIAS=ririwei
export ANDROID_KEY_PASSWORD='...'
# versionName / versionCode 自动从仓库根目录 version.json 读取，不需要再设环境变量
pnpm version:check

cd android && ./gradlew assembleRelease
# 产物：android/app/build/outputs/apk/release/app-release.apk
# 验签：$ANDROID_HOME/build-tools/35.0.0/apksigner verify --print-certs <apk>
```

- 签名信息通过环境变量注入，仓库里没有任何密码；`*.jks` / `*.keystore` / `keystore.properties` / `keys/` 已进 `.gitignore`。也支持把 keystore 放在仓库外任意路径再用 `ANDROID_KEYSTORE_FILE` 指向它，密码只从环境变量读取。
- `versionName` / `versionCode` 只有一个来源：仓库根目录 `version.json`。Gradle 模板（`scripts/android/app.build.gradle`）直接读取它，CI 与本地完全一致；也不再读取 `VERSION_CODE` / `VERSION_NAME` 环境变量。
- 证书更换的迁移前提：旧证书包与新包不能互相覆盖，用户需卸载一次并自行恢复备份，见上一节说明。
- `android/app/build.gradle` 由 `scripts/android/app.build.gradle` 模板覆盖，R8 规则在 `scripts/android/proguard-rules.pro`：保留 Capacitor 反射入口（`@CapacitorPlugin`、`@PluginMethod`、`com.capacitorjs.**`）与 `MainActivity`，其余正常混淆压缩。
- 缺签名变量时 `assembleRelease` 仍能产出 unsigned 包，不会让构建中断；CI 侧则直接跳过 release 步骤。

### 版本号规则

`version.json` 是版本号的唯一来源：

```json
{
  "version": "0.8.0",
  "versionCode": 27,
  "releasedVersionCodes": [4, 8, 15, 19, 21, 22, 23, 24, 25, 26]
}
```

| 字段 | 规则 |
| ---- | ---- |
| `version` | 用户可见版本，`主.次.修订`：加功能动次版本号（0.1.0 → 0.2.0），只修问题动修订号（→ 0.2.1），数据或交互大改才动主版本。必须与 `package.json` 的 `version`、`src/constants/app.ts` 的 `APP_VERSION` 完全一致。 |
| `versionCode` | 系统安装用的单调递增整数。**每次对外发布必须上调，且严格大于 `releasedVersionCodes` 里的每一个值**；小范围试装用过的值也要记进 `releasedVersionCodes`，因为系统拒绝用更小的 code 覆盖安装。 |
| `releasedVersionCodes` | 已经流出过的 versionCode 历史（含试用包）。发布新版本时把旧 code 追加进来，再上调 `versionCode`。 |
| 一致性 | 同一版本发布 Android 与 Web 时，`versionName` 保持同一个字符串；`versionCode` 只升不降。 |

发布流程：改 `version.json`（version 与 versionCode）→ 把旧 code 追加进 `releasedVersionCodes` → 同步 `package.json` 与 `APP_VERSION` → `pnpm version:check` → 提交。`pnpm build` 会先跑同一个校验脚本，CI 也走 `pnpm build`，所以不一致会直接红。

历史对照（用于排查旧包）：

| 版本 | versionCode | 来源 |
| ---- | ----------- | ---- |
| 0.2.2 | 4 | 旧机制 |
| 0.2.3 | 15 | `github.run_number` |
| 0.3.0 | 19 | `github.run_number` |
| 0.4.0 | 21 | `github.run_number` |
| 0.5.0 | 22 | `github.run_number` |
| 0.5.0 试装包 | 8 | 本地 `VERSION_CODE` 覆盖（已废弃的机制） |
| 0.6.0 | 23 | `version.json`（本轮统一起） |
| 0.6.1 | 24 | `version.json` |
| 0.6.2 | 25 | `version.json`（性能修复） |
| 0.7.0 | 26 | `version.json`（S1 材质层） |
| 0.8.0 | 27 | `version.json`（多宠物） |

### CI 自动出 release 包

`.github/workflows/android-debug.yml` 在 debug 包之后追加了可选的 release 构建。需要 4 个仓库 Secret（Settings → Secrets and variables → Actions → New repository secret）：

| Secret | 内容 |
| ------ | ---- |
| `ANDROID_KEYSTORE_BASE64` | `base64 -w 0 ririwei-release.jks` 的单行输出 |
| `ANDROID_KEYSTORE_PASSWORD` | 密钥库口令 |
| `ANDROID_KEY_ALIAS` | `ririwei` |
| `ANDROID_KEY_PASSWORD` | key 口令（与密钥库口令相同） |

生成 base64 的命令：

```bash
base64 -w 0 /workspace/keys/ririwei-release.jks   # macOS 用 base64 -i 文件 -o - | tr -d '\n'
```

- 四个 Secret 全部存在时：构建 `assembleRelease`（versionName / versionCode 从 `version.json` 读取）→ `apksigner verify --print-certs` 打印证书 → 上传 `pet-habit-release-apk` 产物；打 tag 时同时附到 GitHub Release。workflow 里注入的 `VERSION_CODE` / `VERSION_NAME` 环境变量已不再使用，Gradle 模板只认 `version.json`。
- `web-ci.yml` 保持原样（当前推送 token 没有 workflow scope，无法新增 job）。为让 E2E 真正进 CI，`pnpm build` 末尾调用 `scripts/ci-e2e.mjs`：仅当 `CI=true` 且工作流名为 `web-ci` 时执行 `playwright test`，本地与 Android 出包工作流自动跳过。失败时 CI 日志会打印截图 / trace 的路径。
- 若之后补上 workflow scope，建议把 E2E 拆成独立 job 并上传 `e2e-report`：
  ```yaml
  e2e:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
        with: { version: 10.12.4 }
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: pnpm }
      - run: pnpm install --frozen-lockfile
      - run: google-chrome --version
      - run: pnpm build
      - run: pnpm test:e2e
      - if: failure()
        uses: actions/upload-artifact@v4
        with:
          name: e2e-report
          path: |
            playwright-report/
            test-results/
  ```
- 缺任意一个时：打印 `::notice::` 说明缺哪几个、去哪配，release 相关步骤全部跳过，**job 仍然是绿色**，debug 包照常产出。
- `cap add` 会重写 Android 工程，因此 CI 在构建前执行 `node scripts/patch-android-release.mjs` 恢复签名与 minify 配置；升级 Capacitor 大版本时记得对比 `scripts/android/app.build.gradle` 与新模板。


## 目录结构

```text
.
├── docs/技术架构方案.md        # 架构定稿
├── capacitor.config.ts          # Capacitor 7 外壳配置（webDir: dist）
├── vitest.config.ts
├── scripts                      # Android release 配置模板与补丁脚本
│   ├── patch-android-release.mjs
│   └── android/                 # build.gradle / proguard-rules.pro 权威模板
├── src
│   ├── App.vue                  # 启动加载、TabBar、全局反馈
│   ├── main.ts                  # 注册 Pinia / Router
│   ├── router/index.ts          # hash 路由
│   ├── constants                # 品牌 / 路由 / 图标色板 / 全部产品文案（copy.ts）与得分文案
│   ├── domain                   # 纯 TS，零框架依赖
│   │   ├── types.ts             # LocalDate / AppEvent / Settings 等数据契约
│   │   ├── economy.ts           # ECONOMY 常量、得分明细与打卡积分
│   │   ├── checkin.ts           # 打卡结算（增量补齐，不重复发分）
│   │   ├── habitProgress.ts     # 习惯今日进度与周目标达标判定（只判完成，不发分）
│   │   ├── onboarding.ts        # 首次引导步骤与完成判定
│   │   ├── habits.ts            # 习惯上限、类型 / 目标常量与归一化
│   │   ├── inventory.ts         # 库存批次先进先出投影
│   │   ├── makeup.ts            # 补签结算、漏卡日期、补签卡发放规则
│   │   ├── backup.ts            # 备份提醒节奏（7/14/30 天，纯函数）
│   │   ├── projection.ts        # 事件流 → 天数/连续/积分/亲密度/阶段/心情/库存/装饰/补签卡
│   │   ├── commerce.ts          # 兑换、补货、星星奖励、装饰佩戴、特别料理赠送规则
│   │   ├── streak.ts            # 自然连续与累计天数
│   │   ├── growth.ts            # 天数 + 亲密度双门槛阶段判定
│   │   ├── appearance.ts        # 漏卡 → 外观状态（不改数值）
│   │   ├── habits.ts            # 习惯上限与顺序
│   │   ├── stats.ts             # 月历热力
│   │   ├── settings.ts          # 默认设置与提醒时间校验
│   │   ├── reminder.ts          # 每日提醒排期计划、通知文案引用、下次提醒时间
│   │   ├── calendar.ts          # 本地日期键、跨天、月份网格
│   │   └── __tests__/
│   ├── data
│   │   ├── db.ts                # Dexie schema（events / snapshot / backups / meta）
│   │   ├── repositories          # event / snapshot / settings / meta / app
│   │   ├── transfer              # serialize（校验和）/ validate / migrate / importPlan
│   │   └── __tests__/
│   ├── platform                 # 系统能力适配层唯一入口
│   │   ├── clock.ts             # 可注入时钟
│   │   ├── file.ts              # 导出备份（Web 下载 / 原生分享）与导入文件选择
│   │   ├── notifications.ts     # 本地通知：能力探测、权限、频道、每日排期、点击回调
│   │   ├── storage.ts           # 持久化存储申请（失败静默）
│   │   └── id.ts
│   ├── stores
│   │   ├── useAppStore.ts       # 状态容器 + 编排（规则全部在 domain）
│   │   └── useBootstrap.ts      # 启动流程
│   ├── ui
│   │   ├── composables          # useToday / useFeedback
│   │   ├── components           # PetAvatar / PetStageArt / MakeupPopup / MonthHeatmap ...
│   │   ├── layout/TabBar.vue
│   │   ├── views/{home,pet,shop,codex,stats,settings,onboarding}/
│   ├── config
│   │   ├── onboarding.ts        # 首次引导的习惯模板
│   │   ├── commerce.ts          # 食物 / 装饰定价、星星奖励、库存上限
│   │   └── makeup.ts            # 补签卡获取、积分补签价格、每月上限
│   └── styles/index.scss
├── build/postcss-px-to-vw.ts    # 375 基准 px → min(px, vw)
├── public/icons/                # PWA 图标（192/512/maskable/apple-touch）
└── .github/workflows/web-ci.yml # lint / typecheck / test / build
```

## 启动与构建

```bash
pnpm install
pnpm dev          # http://localhost:5173 ，手机同局域网可用 --host 访问
pnpm test
pnpm test:e2e     # Playwright：需先 pnpm build，再跑真实点击链路
pnpm typecheck
pnpm lint
pnpm format
pnpm build        # vue-tsc + vite build
pnpm preview
```

### E2E（Playwright）

```bash
pnpm build && pnpm test:e2e
```

- 只跑 Web 构建产物：`playwright.config.ts` 用 `vite preview` 起 4173 端口，原生通知/震动/文件分享全部走 Web 降级路径。
- 每个测试由 Playwright 新建 browser context，IndexedDB / localStorage 天然为空，不依赖上一次运行；PWA service worker 在测试里被屏蔽，避免旧产物缓存。
- 覆盖：首次引导完整流程与两个出口、建习惯/逐条打卡/一键收工得分、喂养与商城补货兑换、跨天补签、导出→全新安装导入、成就红点与图鉴计数；另有一条可读性复核，在 320 / 375 / 430 三档宽度遍历核心页面做 WCAG 对比度断言。
- 失败产物：`test-results/`（截图、trace、error context）与 `playwright-report/`；CI 的 `e2e` job 失败时自动上传 `e2e-report`。


## 经济与成长规则（已定稿）

| 规则         | 数值                                                  |
| ------------ | ----------------------------------------------------- |
| 每日打卡结算 | 基础 15 + 全勤 10 + 连续 ≥ 7 天 10，单日上限 35       |
| 结算方式     | 每天一次，首次打卡预结算，后续打卡只补齐差额          |
| 养成阶段     | 累计 3 / 10 / 30 / 100 天，对应亲密度 90/240/900/2900 |
| 漏卡         | 只改外观（happy/normal/down/sad），不扣亲密度与阶段   |
| 喂养次数     | 每日上限 3 次；食物在兑换时扣积分，喂养不再扣分       |

## 商城与喂养（产品 V0.2）

| 食物     | 积分 | 亲密度 | 限购 / 解锁            |
| -------- | ---- | ------ | ---------------------- |
| 基础干粮 | 10   | +10    | 不限购                 |
| 小零食   | 6    | +5     | 每日 2 份              |
| 特餐     | 18   | +20    | 每日 1 份，Lv.2 解锁   |
| 特别料理 | —    | +30    | 不售卖，里程碑/进化赠送 |

- 库存上限 12 份、不过期、先进先出消耗；首次引导赠送 2 份基础干粮。
- 今日页有库存时直接原地喂（可一次喂满今日剩余次数）；库存为 0 时只提示一次「顺手补个货」，拒绝后当天不再提示。
- 一键补货按「今日还能喂几次 − 现有库存」自动组合，遵守限购、解锁与库存上限。
- 默认星星产出：升阶 5 星、连续 7 天 2 星、连续 30 天 5 星、累计 100 天 10 星；装饰：小围巾 8 星、草帽 12 星、星星挂饰 20 星。两处默认值均为待定稿配置，集中在 `src/config/commerce.ts`。
- 装饰只花星星，不影响天数、亲密度、积分与阶段。

## 补签（V1.1）

| 规则     | 实现                                                                 |
| -------- | -------------------------------------------------------------------- |
| 补签卡   | 主要方式；默认「累计真实打卡每满 7 天赠 1 张」，重开不会重复发        |
| 积分补签 | 备选方式，40 分 / 次                                                  |
| 每月上限 | 2 天，按被补日期所在自然月计，卡片与积分共用额度                      |
| 效果     | 只增加累计打卡天数；不计入连续天数，不增加亲密度，也不改变阶段公式    |
| 可补范围 | 昨天起、最多回溯 30 天，且不早于应用内最早一条记录                     |
| 入口     | 今日页漏卡提示条、数据页月历（橙点日期可点击）                        |

所有数值集中在 `src/config/makeup.ts`（`monthlyLimit` / `pointsCost` / `maxBackfillDays` / `cardMilestoneDays` / `cardsPerMilestone`），调参不改事件结构。

## PWA 与移动端适配

- `vite-plugin-pwa` 生成 manifest 与 Service Worker，`pnpm build` 后可安装到桌面；静态资源全量预缓存，断网冷启动仍可打开（数据本来就在 IndexedDB）。
- 图标由 `public/icons/app-icon.svg` 生成 192/512/maskable/apple-touch 全套，主题色沿用主色 `#07c160`、启动背景 `#f7f8fa`。
- 移动适配按 375 设计稿基准，由 `build/postcss-px-to-vw.ts` 把业务样式里的 px 转成 `min(Npx, N/375*100vw)`：320 等窄屏等比缩小避免溢出，≥375 保持设计值，桌面预览不会被放大；Vant 与 1px 边框不转换。
- 已在 320 / 375 / 390 / 414 / 430 宽度下检查五个页面无横向溢出、底部 Tab 不遮挡内容。

## 数据与备份

- 唯一事实来源是 `events` 事件表（append-only），亲密度、余额、阶段、连续天数、库存、装饰与补签卡均实时投影计算，重开应用结果一致。
- 事件类型：`checkin` / `habitProgress` / `feed` / `foodPurchase` / `foodGrant` / `decorationPurchase` / `decorationEquip` / `makeup` / `makeupCardGrant` / `star` / `appearanceSeen` / `onboardingComplete`；导入校验会检查食物 id、每日限购、库存上限、装饰 id 与佩戴归属、补签月度上限与补签卡余额，以及习惯类型 / 目标范围、进度事件结构与引导事件字段。
- 导出格式 `schemaVersion` 为 3：v2 新增习惯 `type` / `target` 与 `habitProgress`，v3 新增 `onboardingComplete`。v1 / v2 旧备份原样兼容（旧习惯按每日一次回放、旧数据视为未完成引导），新备份在旧版本 App 上会被版本号直接拒绝，避免静默丢字段。
- 导出只包含原始事实 + `checksum` + `schemaVersion`；导入前做结构校验、校验和校验、影响预览，用户确认后在事务内覆盖并自动备份（最多保留 3 份）。
- 提醒只保存 `reminderEnabled` / `reminderTime` 两个配置项；通知排期是派生行为，不进事件表，因此不影响任何经济与成长数值。

### 持久化与自动备份提醒（V1.7）

- **启动即申请持久化**：`src/platform/storage.ts` 调 `navigator.storage.persist()`，已持久化则直接返回，不重复申请；环境不支持、被拒绝或抛错都只返回状态（`unsupported` / `denied` / `error`），不弹窗、不阻断启动。
- **提醒节奏**（`src/domain/backup.ts`，纯函数可单测）：
  - 从未导出：开始使用的前 7 天完全不提；第 7 天起温和提醒；满 30 天换成更轻的口气。
  - 有导出记录：14 天内不打扰，满 14 天温和提醒，满 30 天更轻。
  - 今日页出现一条提示条（不是弹窗、不拦截操作），点「以后再说」后 7 天内不再出现；导出成功立即回到安静状态。
- **上次导出时间展示在「我的 → 数据备份」**，格式为「今天 / N 天前 / 还没有导出过」，常驻可见，不依赖提醒档位。
- **原生导出**：Android 上导出把 JSON 写进应用缓存后调系统分享面板（存网盘、发给自己都行），用户取消分享不算失败；Web 仍是浏览器下载。导入两端都走系统文件选择器，共用同一份校验与迁移逻辑（`@capacitor/filesystem` + `@capacitor/share`，仅原生分支动态加载）。
- **换机迁移**：设置页内置四步引导（旧机导出 → 传文件 → 新机安装后导入 → 先看预览再确认），导入沿用原有预览与事务覆盖，覆盖前自动留本地备份。
- **导入完整性核对**：`applyImport` 落库后重新投影，逐项对比导入预览的累计天数 / 亲密度 / 阶段 / 事件条数，返回 `ok` 与差异项；对不上时提示「数据已经在本机，可以再导入一次」，不会静默吞掉异常。

## 本地通知提醒

- 能力全部收在 `src/platform/notifications.ts`，业务层只调用 `syncDailyReminder` / `onReminderTap` / `getReminderCapability`；domain 层 `src/domain/reminder.ts` 只算排期计划与文案。
- **单个全局时间**：固定通知 id `1001`，`on: { hour, minute }` + `repeats: true`（每天重复），开启或改时间时先取消再重排，关闭时取消。每次冷启动、回到前台、设置变更都会重新对齐一次，天然幂等。
- **Android 13+**：排期前 `checkPermissions`，未授予才 `requestPermissions`；被拒绝的状态会随 `reminderStatus = 'denied'` 回传到「我的」页，展示「设置 → 应用 → 通知」的引导文案。授权后创建 `daily-reminder` 通知频道（importance 3）。
- **重启恢复**：插件自带 `RECEIVE_BOOT_COMPLETED` / `WAKE_LOCK` 权限与 `LocalNotificationRestoreReceiver`，设备重启后由原生侧重新拉起已排期的通知，不需要 JS 参与。
- **点击落地**：通知携带 `extra.route = '/home'`，`localNotificationActionPerformed` 监听后 `router.replace('/home')`，回到今日页。
- **Web 降级**：浏览器环境不调用系统通知 API，返回 `status: 'unsupported'` 且不抛错；「我的」页改为说明「网页预览只在应用打开时提示，配置已保存，安装 Android 版后生效」。
- 文案轻搞怪但不催命：标题「喂——在吗」，正文「你再不来，我要开始啃桌角了。」，用词断言测试锁定，避免出现「必须 / 失败 / 惩罚 / 丢人」一类措辞。

## 原生外壳与打包

```bash
pnpm build
pnpm exec cap add android   # 仓库内已有 android/，可随时删除后重新生成
pnpm cap:sync
cd android && ./gradlew assembleDebug
```

- `android/` 由 `cap add/sync` 生成，提交里保留了一份可直接打开的工程，删除后能原样重建；`android/app/build`、`android/.gradle`、`local.properties` 与 `artifacts/` 均为本地产物，不入库。
- `android/app/build.gradle` 与 `proguard-rules.pro` 的权威副本在 `scripts/android/`，任何一次 `cap add` 之后执行 `node scripts/patch-android-release.mjs` 即可恢复 release 签名与 minify 配置（CI 已自动执行）。
- 产物：debug 包为 `artifacts/pet-habit-debug.apk`（debug 签名，可直接安装验收）；release 包为 `artifacts/pet-habit-release.apk`（正式签名 + R8 混淆压缩，用于分发与覆盖升级）。
- `.github/workflows/android-debug.yml` 在 CI 中重建 `android/`、校验 Gradle wrapper 四件套后打包 debug；release 签名 Secrets 齐全时再追加正式签名包并验签，缺失时只提示不失败。配置方法见「正式签名与版本号」。
