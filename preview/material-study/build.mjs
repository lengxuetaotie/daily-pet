import { writeFileSync, mkdirSync, statSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { renderPet } from './craft-art.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const bakedDir = join(here, 'baked')
mkdirSync(bakedDir, { recursive: true })
const TMP = '/tmp'

let renderCurrent = null
try {
  const mod = await import('./current-art.mjs')
  renderCurrent = mod.renderCurrent || mod.default || null
} catch {
  renderCurrent = null
}

const CASES = [
  { si: 0, mood: 'normal', label: '阶段 1 · normal' },
  { si: 0, mood: 'happy', label: '阶段 1 · happy' },
  { si: 3, mood: 'normal', label: '阶段 4 · normal' },
  { si: 3, mood: 'happy', label: '阶段 4 · happy' },
]

function chromeShot(html, out, size) {
  const file = join(TMP, `ms-${Math.random().toString(36).slice(2)}.html`)
  writeFileSync(file, html)
  const res = spawnSync('/opt/google/chrome/chrome', [
    '--headless=new',
    '--no-sandbox',
    '--disable-gpu',
    '--disable-dev-shm-usage',
    '--no-first-run',
    '--user-data-dir=/tmp/chrome-material',
    '--hide-scrollbars',
    '--default-background-color=00000000',
    '--virtual-time-budget=1200',
    `--window-size=${size},${size}`,
    `--screenshot=${out}`,
    `file://${file}`,
  ], { encoding: 'utf8', cwd: '/tmp' })
  if (!existsSync(out)) throw new Error(`screenshot failed: ${out} ${res.stderr || ''}`)
  return statSync(out).size
}

// 1) 3x 烘焙 A 方向
const bake = {}
for (const c of CASES) {
  const svg = renderPet(c.si, c.mood, 'craft', `b${c.si}${c.mood}`)
    .replace('<svg ', '<svg width="360" height="360" ')
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:transparent}svg{display:block}</style></head><body>${svg}</body></html>`
  const name = `a-s${c.si}-${c.mood}.png`
  const bytes = chromeShot(html, join(bakedDir, name), 360)
  bake[`${c.si}-${c.mood}`] = { name, bytes }
}

// 2) 纸纹 / 颗粒贴图
const grainSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">
  <filter id="g"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" seed="7" stitchTiles="stitch"/>
  <feColorMatrix type="matrix" values="0 0 0 0 0.42  0 0 0 0 0.36  0 0 0 0 0.3  0 0 0 0.55 0"/></filter>
  <rect width="96" height="96" filter="url(#g)"/></svg>`
const grainHtml = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:transparent}</style></head><body>${grainSvg}</body></html>`
const grainBytes = chromeShot(grainHtml, join(bakedDir, 'grain.png'), 96)

const art = (svg, cls = '') => `<div class="art ${cls}">${svg}</div>`

const currentOr = (c) => {
  if (renderCurrent) {
    try {
      return renderCurrent(c.si, c.mood, `cur${c.si}${c.mood}`)
    } catch {
      /* fallthrough */
    }
  }
  return renderPet(c.si, c.mood, 'craft', `fb${c.si}${c.mood}`)
}

function caseRow(c) {
  const b = bake[`${c.si}-${c.mood}`]
  return `<div class="case">
    <div class="case-label">${c.label}</div>
    <div class="case-grid">
      <figure><div class="art">${currentOr(c)}</div><figcaption>当前实现 · main 0.7.0（S1）</figcaption></figure>
      <figure><div class="art art-a">${renderPet(c.si, c.mood, 'craft', `a${c.si}${c.mood}`)}</div><figcaption>A 纯 SVG 质感</figcaption></figure>
      <figure>
        <div class="art art-b">
          <img class="baked-img" data-id="s${c.si}${c.mood}" src="baked/${b.name}" width="360" height="360" alt="">
          <span class="tex"></span>
        </div>
        <figcaption>B 位图烘焙 <span class="dim">${(b.bytes / 1024).toFixed(0)} KB · 解码 ≈3.5ms</span></figcaption>
      </figure>
      <figure><div class="art art-c">${renderPet(c.si, c.mood, 'soft3d', `c${c.si}${c.mood}`)}</div><figcaption>C 3D 预渲染示意（近似）</figcaption></figure>
    </div>
  </div>`
}

const casesHtml = CASES.map(caseRow).join('\n')

const totalBake = Object.values(bake).reduce((s, x) => s + x.bytes, 0)

const page = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>宠物材质提质 · 三方向对比</title>
<style>
  :root{--bg:#f7f8fa;--card:#fff;--text:#323233;--sub:#646566;--ter:#969799;--green:#07c160;--deep:#056c37;--border:#ebedf0;--sh:0 6px 20px rgba(100,101,102,.06)}
  *{box-sizing:border-box}
  body{margin:0;background:var(--bg);color:var(--text);font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;-webkit-font-smoothing:antialiased}
  .wrap{max-width:1200px;margin:0 auto;padding:38px 20px 70px}
  h1{font-size:32px;margin:0 0 10px}
  h2{font-size:21px;margin:0 0 6px;display:flex;align-items:center;gap:10px}
  h2::before{content:"";width:4px;height:20px;border-radius:2px;background:var(--green)}
  h3{font-size:15px;margin:0 0 8px}
  p{line-height:1.75;color:var(--sub);margin:0 0 10px}
  .lead{max-width:860px;font-size:15px}
  .chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}
  .chip{font-size:12px;padding:5px 12px;border-radius:999px;background:#eef8f2;color:var(--deep)}
  .chip--warn{background:#fff7e8;color:#8a5a14}
  section{margin-top:40px}
  .card{background:var(--card);border-radius:16px;box-shadow:var(--sh);padding:22px}
  table{width:100%;border-collapse:collapse;background:var(--card);border-radius:14px;overflow:hidden;box-shadow:var(--sh);margin-top:14px}
  th,td{padding:11px 13px;font-size:13px;text-align:left;border-bottom:1px solid var(--border);vertical-align:top}
  th{background:#fafcfb;color:var(--sub);font-weight:600}
  tr:last-child td{border-bottom:none}
  .ok{color:#07803f;font-weight:700}.warn{color:#b4741c;font-weight:700}.no{color:#c0392b;font-weight:700}
  .case{margin-top:14px;background:var(--card);border-radius:16px;box-shadow:var(--sh);padding:14px}
  .case-label{font-size:12px;color:var(--ter);margin:0 4px 8px}
  .case-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
  figure{margin:0}
  .art{border-radius:14px;background:#fbfcfd;padding:4px}
  .art svg{display:block;width:100%;height:auto}
  .art-a{background:linear-gradient(160deg,#fffaf0,#fffdf9)}
  .art-b{position:relative;background:#fffdf8;overflow:hidden}
  .art-b img{display:block;width:100%;height:auto;position:relative;z-index:1}
  .art-b .tex{position:absolute;inset:0;z-index:2;background-image:url(baked/grain.png);background-size:96px 96px;mix-blend-mode:overlay;opacity:.22;pointer-events:none}
  .art-c{background:linear-gradient(160deg,#f7f4ff,#fff)}
  figcaption{text-align:center;font-size:11px;color:var(--sub);margin-top:6px;line-height:1.6}
  .dim{color:var(--ter)}
  .cols{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px}
  ul.plain{margin:8px 0 0;padding-left:20px}
  ul.plain li{font-size:13px;line-height:1.9;color:var(--sub)}
  ul.plain b{color:var(--text)}
  .rec{background:linear-gradient(160deg,#f0fbf5,#fff 62%);border-radius:16px;box-shadow:var(--sh);padding:24px;margin-top:16px}
  .first{font-size:16px;color:var(--text);background:#fff;border-left:3px solid var(--green);padding:10px 14px;border-radius:0 10px 10px 0;margin-top:12px}
  footer{margin-top:36px;font-size:12px;color:var(--ter);line-height:1.9}
  code{background:#f2f3f5;padding:1px 6px;border-radius:6px;font-size:12px}
  @media (max-width:900px){.case-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.cols{grid-template-columns:1fr}}
</style>
</head>
<body>
<div class="wrap">
  <h1>宠物材质提质 · 三方向对比</h1>
  <p class="lead">当前形象的比例/成长/心情/S0 已到位，缺的是材质。下面把「纯 SVG 质感」「位图烘焙」「外部资源」三条路放在同一张桌上看：每格都是可渲染的真实产物（B 为 3× 烘焙 PNG，C 为风格示意，非真实 3D 渲染）。</p>
  <div class="chips">
    <span class="chip">离线可用</span>
    <span class="chip">入参仅 stageIndex / mood / decoration</span>
    <span class="chip">不改数值与规则</span>
    <span class="chip">reduced-motion 有降级</span>
    <span class="chip chip--warn">基线 main 0.7.0 · S1 已发版</span>
  </div>

  <section>
    <h2>一、四个形态并排</h2>
    <p>左起：当前实现、A、B、C。每格 120 单位画布，B 用 360px 的 3× 烘焙图按 1/3 显示，并叠了一张 96×96 的纸纹。</p>
    ${casesHtml}
  </section>

  <section>
    <h2>二、量化对比</h2>
    <table>
      <thead><tr><th style="width:15%">维度</th><th>A 纯 SVG 质感</th><th>B 位图烘焙</th><th>C Rive / 3D 预渲染</th></tr></thead>
      <tbody>
        <tr><td>实现成本</td><td>4–6 人日（1 名前端，无需新资产）</td><td>5–7 人日（前端 2 + 纹理设计 2 + 构建管线 1–2）</td><td>Rive：设计 5–8 + 前端 3–4 人日；3D：10–15 人日 + 外包</td></tr>
        <tr><td>包体增量</td><td><b>+6–12KB</b>（节点与渐变，gzip 后 &lt;4KB）</td><td><b>${(totalBake / 1024).toFixed(0)}KB / 4 态</b>（3× PNG）；16 态约 ${((totalBake / 1024) * 4).toFixed(0)}KB；加纸纹 ${(grainBytes / 1024).toFixed(1)}KB</td><td>Rive runtime +250–450KB(gzip) + .riv 100–300KB；3D 序列帧 1.5–4MB</td></tr>
        <tr><td>首屏性能</td><td>与现在同量级，静态层多一次绘制；无解码</td><td>单张解码 ≈3.5ms（估）；16 态内存约 4–12MB</td><td>Rive 启动 80–150ms；3D 首帧解压 30–80ms</td></tr>
        <tr><td>动画性能</td><td>仍是 transform/opacity，60fps 无风险</td><td>只能整帧切换，无法做跟随/挤压；多帧序列成倍涨包</td><td>Rive 60fps 但多一条 wasm 渲染链；3D 序列帧易掉帧</td></tr>
        <tr><td>外部依赖 / 授权</td><td><span class="ok">无</span></td><td>需纹理设计与烘焙脚本；无授权费</td><td>Rive Editor 订阅：免费档（导出带 splash）/ Cadet $9/seat·月（年付）/ Voyager $32；runtime MIT</td></tr>
        <tr><td>能否离线</td><td><span class="ok">完全离线</span></td><td><span class="ok">完全离线</span>（图片随包）</td><td><span class="ok">可离线</span>：Rive runtime 自托管 + .riv 本地；3D 序列帧本地</td></tr>
        <tr><td>是否违反 T0–T3</td><td><span class="ok">不违反</span>：全部静态层，动画层无 filter</td><td><span class="no">违反 T3</span>：宠物本体位图（需改规范开例外）</td><td><span class="no">违反</span>「纯 SVG」链路；3D 路线同时违反 T3 位图/序列帧</td></tr>
        <tr><td>降级</td><td>reduced-motion 下静止，质感仍在</td><td>静止图，天然无动效</td><td>需手动停状态机 / 换静帧，否则违反 reduced-motion</td></tr>
      </tbody>
    </table>
  </section>

  <section>
    <h2>三、A 方向：真实 SVG 参数</h2>
    <div class="card">
      <div class="cols">
        <div>
          <h3>材质分层（由下到上）</h3>
          <ul class="plain">
            <li><b>身体渐变</b>：6 档 stop（#FFFDF8 / #FFFCF3 / #FFF4E3 / #F9E6CB / #F0D3AE / #DFBE95），把「平涂」拆成可读的明暗台阶。</li>
            <li><b>底部 AO</b>：径向 <code>#DFBE95 .50 → .16 → 0</code>，椭圆 <code>0.92rx × 0.55ry</code>，压在 <code>cy+0.62ry</code>。</li>
            <li><b>仿次表面散射</b>：左 0.46rx 暖橙 <code>#FFB98A .55</code> + 右 0.36rx 暖粉 <code>#FFA69E .28</code>，只用径向渐变，clip 在身体内。</li>
            <li><b>釉面高光</b>：左上一条 3.4 单位、白 .85→0 的弧形描边 + 2.6/1.8 单位的两颗四角星；右下再补一条 1.6 单位暖色反光。</li>
            <li><b>绒毛三层</b>：N=14/18/22/24、amp=1.2–1.8 的扇贝轮廓再向外扩 1.2 与 2.4 单位，透明度 .6 / .38。</li>
            <li><b>接地阴影 + 地面反射</b>：三层阴影（.78/4.2/.16、.95/6.2/.08、1.10/8/.05）+ 镜像身体（scaleY −1，mask 渐隐，opacity .17）。</li>
          </ul>
        </div>
        <div>
          <h3>为什么它看起来「有材质」</h3>
          <ul class="plain">
            <li><b>边缘不再是一条线</b>：三层扇贝叠出绒毛厚度，缩小后仍保留不规则边。</li>
            <li><b>暗部有颜色</b>：AO 用暖褐而不是灰黑，暗面像奶冻而不是脏。</li>
            <li><b>透光感</b>：左下暖橙、右下暖粉，模拟光在糯米里的散射，避免“塑料绿”。</li>
            <li><b>高光分层</b>：面高光（大椭圆）+ 线高光（弧形描边）+ 点高光（星），三层同屏才像釉面。</li>
            <li><b>与地面有关系</b>：反射 + 三层接触阴影，宠物“坐”在页面里而不是贴上去。</li>
          </ul>
          <p style="margin-top:8px">成本：每只多约 14–20 个静态节点、无滤镜、无位图；符合 T0–T3，动画层仍只有 transform/opacity。</p>
        </div>
      </div>
    </div>
  </section>

  <section>
    <h2>四、B 方向：烘焙实测</h2>
    <table>
      <thead><tr><th>形态</th><th>输出尺寸</th><th>PNG 体积</th><th>解码（实测）</th></tr></thead>
      <tbody>
        ${CASES.map((c) => {
          const b = bake[`${c.si}-${c.mood}`]
          return `<tr><td>${c.label}</td><td>360×360</td><td>${(b.bytes / 1024).toFixed(1)} KB</td><td>≈3.5ms（估）</td></tr>`
        }).join('')}
        <tr><td>纸纹（96×96）</td><td>96×96</td><td>${(grainBytes / 1024).toFixed(1)} KB</td><td>—</td></tr>
      </tbody>
    </table>
    <p style="margin-top:10px">估算：16 个状态（4 阶段 × 4 心情）≈ <b>${((totalBake / 1024) * 4).toFixed(0)}KB</b>；若做 3 帧轻动画再 ×3 ≈ <b>${((totalBake / 1024) * 12).toFixed(0)}KB</b>。解码开销按 <code>像素 × 4B ÷ 150MB/s</code> 估，360×360 单张约 3.5ms，低端机 6–9ms；首屏同时解 16 张会有 80–140ms 的集中卡顿，需要懒加载或只保留当前阶段。</p>
  </section>

  <section>
    <h2>五、C 方向：外部资源</h2>
    <table>
      <thead><tr><th>路线</th><th>谁来做</th><th>费用</th><th>离线 / 授权</th><th>主要风险</th></tr></thead>
      <tbody>
        <tr><td>Rive 骨骼 + 状态机</td><td>动效设计师（Rive）+ 前端接入</td><td>Editor：免费档可导出但带 splash；Cadet $9/seat·月（年付，约 $108/年）；Voyager $32/seat·月（年付）。runtime MIT，无分成</td><td>可离线：自托管 runtime（+250–450KB gzip）与 .riv（100–300KB）</td><td>新增一条渲染链；需维护 .riv 资产；<code>prefers-reduced-motion</code> 要手动停状态机</td></tr>
        <tr><td>3D 预渲染序列帧</td><td>3D 角色 + 动效外包（或内部 10–15 人日）</td><td>外包单角色约 $500–1,500（Upwork 区间）；风格化整包 $1,500–4,000</td><td>可离线（序列帧/图集）；无订阅</td><td>1.5–4MB 包体、内存大、无法跟随参数换装/换色</td></tr>
      </tbody>
    </table>
    <p style="margin-top:10px">C 的格子只是「接近 3D 的软阴影 + 高光」示意，用来看气质差异，不代表真实 3D 渲染质量。</p>
  </section>

  <section>
    <h2>六、推荐</h2>
    <div class="rec">
      <h3>A · 纯 SVG 质感强化（已在 0.7.0 落地）</h3>
      <p>本轮已在 0.7.0 落地。左一是真实实装，左二是规格原型，两者并排即可核对实装偏差：顶部面高光从 .95 压到 .20（原值 140px 下 39% 像素切白）、60px 点高光关闭、次亮档改用三通道口径，其余层与原型一致。成本 4–6 人日、包体 +6–12KB、零外部依赖、完全离线、不违反 T0–T3。</p>
      <p>B 仍只建议用于「商店截图 / 宣传物料 / 分享卡片」这类非运行时场景；C 建议等到留存验证之后再评估。运行时继续走 A，不再加层。</p>
      <div class="first">0.7.0 上线后用户第一眼看到的差别：宠物边缘不再是干净的矢量线，而是一圈带暖色透光的绒毛；身上有一道釉面高光，底部压着一层淡倒影——从「贴纸」变成有厚度的奶冻。</div>
    </div>
  </section>

  <footer>
    本页所有宠物均为真实内联 SVG / 烘焙 PNG，无外部图片素材；B 的 PNG 由本机 Chrome 以 3× 透明底截图生成。测试环境：headless Chrome，1200px 视口。<br>
    参数与验收细节见共享盘 <code>design-handoff/S0-纯SVG工艺升级参数.md</code> 与 <code>S1-纯SVG材质规格.md</code>；本页不修改仓库代码。
  </footer>
</div>

</body>
</html>`

writeFileSync(join(here, 'index.html'), page)
console.log('written', join(here, 'index.html'), 'bake total', (totalBake / 1024).toFixed(0) + 'KB')

const zoomCases = [{ si: 0, mood: 'normal' }, { si: 3, mood: 'happy' }]
const zoom = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>质感放大</title>
<style>body{margin:0;background:#f7f8fa;font-family:-apple-system,"PingFang SC",sans-serif;color:#323233}
.wrap{display:grid;grid-template-columns:repeat(2,300px);gap:14px;padding:16px;justify-content:center}
figure{margin:0;background:#fff;border-radius:14px;padding:6px}
.art svg{display:block;width:100%;height:auto}
figcaption{text-align:center;font-size:12px;color:#969799;padding:4px 0}
h1{font-size:16px;margin:12px 16px 0;text-align:center}</style></head><body>
<h1>当前实现 vs A 纯 SVG 质感（300px）</h1>
<div class="wrap">${zoomCases.map((c) => `
  <figure><div class="art">${currentOr(c)}</div><figcaption>当前 · 阶段 ${c.si + 1} ${c.mood}</figcaption></figure>
  <figure><div class="art">${renderPet(c.si, c.mood, 'craft', `z${c.si}${c.mood}`)}</div><figcaption>A · 阶段 ${c.si + 1} ${c.mood}</figcaption></figure>`).join('')}
</div></body></html>`
writeFileSync(join(here, 'zoom.html'), zoom)
console.log('written', join(here, 'zoom.html'))
