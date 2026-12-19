# 百变光标大冒险 · Cursor Odyssey

控制可切换五种 CSS 形态的矢量虚拟光标，在现代网页 UI 关卡中穿越窄隙、拖拽挡板、弹反 404 弹幕并触发时间缓冲；兼容 PC 鼠标与移动端触控板模式。

> **来源**：用户上传 `cursor-odyssey.zip.txt`（实为 ZIP，30 条目）去除 AI Studio 模板后重建；仓库名取自该压缩包的英文名。
> **纯前端**：无后端、无 API Key、无服务端 Gemini 调用；构建产物由 GitHub Actions 发布到 Pages。

## 建仓时排除的模板残留

| 项 | 处理 |
|---|---|
| `.env.example`、`metadata.json`、`bun.lock` | 删除（AI Studio 脚手架 / 小程序元数据 / 模板锁） |
| `package.json` 中 `@google/genai` / `express` / `dotenv` / `@types/express` / `tsx` / `autoprefixer` | 删除（源码 0 import，非构建链） |
| `vite.config.ts` 的 `copy-unbundled-src-assets`、`DISABLE_HMR` / server.watch | 删除；补 `base: './'` 供 Pages 子路径部署 |
| `.gitignore` 的 `!.env.example` | 删除 |
| `name` | `react-example` → `cursor-odyssey` |

其余依赖版本号与源码一字未动；字体 `index.html` 的 Google Fonts 为可选在线资源，断网自动回退系统字体栈。

## 实验田组件（drop-in）

`src/drop-in/` 44 文件来自**实验田仓库 `ariefenv-hash/md3e-try@main` 的 `drop-in/`**，为第 51 轮「宿主无关」自包含收敛版；与 `orbital-drift` 第 21 轮 `scripts/dropin-baseline.json` 的 44 条 sha256 **逐位一致**（双证同源）。

**版本防护**：`npm run check:dropin` 先跑 `scripts/verify-dropin-baseline.mjs` 逐文件校验 sha256，再跑随包自带的 `src/drop-in/verify.mjs`。这样可避免搬迁时误取老版本——本地沙盒里确实存在两个易混的旧版：`r45/bare-host3/src/drop-in`（44 文件但 6 处与当前版不同）、`r45/md1/drop-in`（23 文件早期 Material 版）。两者均不符合 baseline。

**实装位置**：`src/components/LevelModals.tsx` 的 `SettingsPopover`：
- 「触控板灵敏度」原生 `input[type=range]` 由 `AospExpressiveSlider` 接管（**移除浏览器默认圆点手柄**）；
- 两个布尔开关由 `MdcCheckboxAvd` 承接；主题令牌由 `buildM3Theme('#1a73e8', 'tonal_spot', false)` 生成；
- **加载形变指示器不在这里常驻示范**：`M3LoadingIndicator` 只在「进入场景且需要初始化」时由 `src/components/SceneLoadingOverlay.tsx` 短暂露出（等 `document.fonts.ready` + 最短一拍 + 两帧绘制，1.2s 超时兜底，`pointer-events-none`），随后自行消失；对应 `LoadingIndicator.java` 的 `show()/hide()` 语义。

零新增 npm 依赖（drop-in 只需 react / react-dom + 宿主 Tailwind）。

## 鼠标指针主题

在原有 5 形态 CSS 光标套之外**加一套 AOSP 17 官方矢量指针主题**：`CursorTheme = 'classic' | 'a14'`，存于 `UserPrefs.cursorTheme`（旧存档自动补默认 `classic`），在设置弹窗「鼠标样式」两个 chip 间切换；标题页 / 顶栏 / 图鉴 / 关卡舞台 / 关卡选择所有 `CursorSvg` 调用点同源生效，碰撞盒与玩法不变。

`src/components/CursorSvgA14.tsx` **直接逐值搬官方 pathData**，真源为 `platform/frameworks/base @ android-17.0.0_r2` 的 `core/res/res/drawable/`：
- 6 枚静态形态 `pointer_{arrow,text,hand,grab,grabbing,nodrop}_vector.xml` 的双层复合 `<path>`（fill + stroke）原样复制，零居中描边内侵、零伪造灰影；箭头的内凹折角是官方路径自带的，不需要按位图反推；
- `pointer_wait_vector.xml` 的 88 帧 × 16ms = 1408ms 弹性聚散 8 点环，按 `0/8/16/22/32/44/56/66/87` 九个关键帧做逆时针角度插值（`r=1.781`、`R=8.437`），遵循 `prefers-reduced-motion`；
- `values/styles.xml` 的 `PointerIconVectorStyleFill*` 6 组填充色（墨黑 / 翠绿 / 朱红 / 莓粉 / 晴蓝 / 暮紫）与 `Stroke*` 3 组描边（白边 / 黑边 / 无边）做成设置里的色点与 chip；`pointer_nodrop` 保留 `#B22A25` 禁止圈；
- 各形态 hotSpot 逐值登记于 `A17_HOTSPOTS`。

> 第 2 轮曾用 `android-14.0.0_r1` 的 mdpi 位图做矢量近似、按逐行右边界反推折角；AOSP 17 已有官方矢量真源，故第 3 轮改为逐值移植，不再自造轮廓与灰影。

## 本地命令

```bash
npm install --legacy-peer-deps
npm run check:dropin   # 实验田版本校验 + 自包含自检
npm run lint           # tsc --noEmit
npm run build          # vite build, base './'
npm run preview
```

## 部署

`.github/workflows/deploy-pages.yml`：push `main` → 安装 → `check:dropin` → `lint` → `build` → `upload-pages-artifact` → `deploy-pages`。Pages 设为 **GitHub Actions** 构建类型。

线上：https://ariefenv-hash.github.io/cursor-odyssey/
