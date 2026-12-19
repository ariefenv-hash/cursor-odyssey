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
- 「触控板灵敏度」原生 `input[type=range]` 已由 `AospExpressiveSlider` 接管（**移除浏览器默认圆点手柄**）；
- 「实验田组件 · 加载指示器」区用 `M3LoadingIndicator`（`contained` + 双色 `indicatorColors`，非默认蓝圆块）与另一根 `AospExpressiveSlider` 控制尺寸；
- 主题令牌由 `buildM3Theme('#1a73e8', 'tonal_spot', false)` 生成。

零新增 npm 依赖（drop-in 只需 react / react-dom + 宿主 Tailwind）。

## 鼠标指针主题（第 2 轮）

在原有 5 形态 CSS 光标套之外**加一套 Android 14+ 系统指针主题**：`CursorTheme = 'classic' | 'a14'`，存于 `UserPrefs.cursorTheme`（旧存档自动补默认 `classic`），在设置弹窗「鼠标样式」两个 chip 间切换，标题页 / 顶栏 / 图鉴 / 关卡舞台 / 关卡选择所有 `CursorSvg` 调用点同源生效，碰撞盒与玩法不变。

`src/components/CursorSvgA14.tsx` 为简洁矢量近似（默认箭头按 24×24 位图**逐行右边界**反推：黑主体 bbox `(4,4)–(16,18)`、顶点 `(4.5,3.5)` 与 hotSpot 重合；关键是 `y=13→14` 右边界由 16 骤缩至 11 的**内凹折角**（经典箭头尾巴缺口，六边形轮廓，不是纯三角），白描边 1px。渲染实测 15 行右边界平均误差 `0.37px`，折角处 `16.3→10.4` 对真源 `16→11`），真源依据写在文件头：`aosp-mirror/platform_frameworks_base @ android-14.0.0_r1` 的 `values/styles.xml <style name="Pointer">` 整套指针主题、`drawable/pointer_arrow_icon.xml`（`hotSpotX=4.5dp / hotSpotY=3.5dp`，13.0.0_r1 为 `5dp/5dp`，热点迁移印证改版）、4 枚 `drawable-mdpi` 位图 sha256 与 24 帧 `pointer_wait_*.png` spinner；媒体旁证为 Android 14 Beta 3 新指针「更圆角、无尾」的报道。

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
