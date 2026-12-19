#!/usr/bin/env node
/**
 * 激光板块全量核查（真 Chrome + Playwright）
 *
 * 覆盖 4 个含激光的关卡：02 拖拽大师 / 04 形态交响 / 06 网页卡顿 / 07 终极重构
 * 断言：发射器外观与光束状态逐帧严格一致（on=LASER 红 / warn=WARN 琥珀 / off=OFF 灰），
 *       linkedTo 关闭链路、blink 熄灭窗口、wait 减速下的一致性、零报错。
 *
 * 用法：node scripts/verify-lasers.mjs http://127.0.0.1:8931/
 */
import { chromium } from '/opt/yb/runtimes/node/22/lib/node_modules/playwright/index.mjs';
import fs from 'node:fs';

const URL = process.argv[2] || 'http://127.0.0.1:8931/';
const checks = [];
const check = (name, ok, detail = '') => checks.push({ name, ok: Boolean(ok), detail });

const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
const errors = [], bad = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('response', (r) => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); });

await page.goto(URL, { waitUntil: 'networkidle', timeout: 30000 });
// 刷新确认锚点：若跑的是旧缓存，这些断言会直接失败
{
  const meta = await page.$eval('meta[name="app-build"]', (n) => n.content).catch(() => '');
  const build = await page.$eval('[data-build]', (n) => n.dataset.build).catch(() => '');
  check('构建版本锚点 = laser-visual-v2（排除旧缓存）', meta === 'laser-visual-v2' && build === 'laser-visual-v2',
    `meta=${meta} data-build=${build}`);
}

const cvt = (lx, ly) => page.evaluate(([x, y]) => {
  const r = document.querySelector('.stage-grid').getBoundingClientRect();
  return [r.left + x * r.width / 840, r.top + y * r.height / 520];
}, [lx, ly]);
const move = async (lx, ly) => { const [x, y] = await cvt(lx, ly); await page.mouse.move(x, y, { steps: 6 }); };

/** 通过 HUD 下拉直接跳关（标题页的「选择关卡」按钮只在首次出现） */
async function enterLevel(title, index) {
  const sel = page.locator('select[aria-label="选择关卡"]');
  if (await sel.count()) {
    await sel.selectOption(String(index));
  } else {
    await page.getByText('选择关卡', { exact: true }).click().catch(() => {});
    await page.waitForTimeout(300);
    const btn = await page.$(`button:has-text("${title}")`);
    if (btn) await btn.click();
  }
  await page.waitForTimeout(1700);
}

/** 一帧内同时读光束与发射器，避免采样错帧；发射器用 data-emitter 精确选取 */
const readState = () => page.evaluate(() => {
  const beams = [...document.querySelectorAll('.laser-beam')].map((n) => n.dataset.state || 'off');
  const emitters = [...document.querySelectorAll('[data-emitter]')].map((n) => {
    const visible = [...n.querySelectorAll('.em-label')].filter((x) => getComputedStyle(x).display !== 'none');
    const cs = getComputedStyle(n);
    return {
      state: n.dataset.state,
      text: (visible[0]?.textContent || '').trim(),
      visibleCount: visible.length,
      border: cs.borderTopColor,
      bg: cs.backgroundColor,
      opacity: cs.opacity,
    };
  });
  return { beams, emitters };
});

const EXPECT = { on: 'LASER', warn: 'WARN', off: 'OFF' };
const BORDER = { on: 'rgb(185, 28, 28)', warn: 'rgb(245, 158, 11)', off: 'rgb(203, 213, 225)' };

/** 在 warn 窗口内连续两次确认后再截图，避免取到状态切换的中间帧 */
async function captureWarn(maxTry = 240) {
  for (let i = 0; i < maxTry; i++) {
    const r = await readState();
    const j = r.emitters.findIndex((e) => e.text === 'WARN');
    if (j >= 0 && r.beams[j] === 'warn') {
      const r2 = await readState();
      if (r2.emitters[j]?.text === 'WARN' && r2.beams[j] === 'warn') {
        await page.screenshot({ path: '/data/workspace/cursor_odyssey/docs/emitter-warn.png' });
        return true;
      }
    }
    await page.waitForTimeout(25);
  }
  return false;
}

const transitions = { warn: 0, off: 0, on: 0 };
let prevStates = [];
async function samplePair(label, count, stepMs) {
  const seen = { on: 0, warn: 0, off: 0 };
  let pairs = 0, mismatch = 0, detail = '';

  for (let i = 0; i < count; i++) {
    const { beams, emitters } = await readState();
    if (beams.length && beams.length === emitters.length) {
      pairs++;
      for (let j = 0; j < beams.length; j++) {
        const cur = emitters[j]?.text || '';
        if (prevStates[j] && prevStates[j] !== cur) {
          if (cur === 'WARN') transitions.warn++;
          else if (cur === 'OFF') transitions.off++;
          else if (cur === 'LASER') transitions.on++;
        }
        prevStates[j] = cur;
      }
      for (let j = 0; j < beams.length; j++) {
        const st = beams[j];
        if (!(st in seen)) continue;
        seen[st]++;
        const em = emitters[j];
        const colorOk = em.border === BORDER[st];
        const stateOk = em.state === st;
        const labelOk = em.visibleCount === 1;
        const opacityOk = st === 'off' ? Number(em.opacity) < 0.9 : Number(em.opacity) > 0.9;
        if (em.text !== EXPECT[st] || !colorOk || !stateOk || !labelOk || !opacityOk) {
          mismatch++;
          if (!detail) detail = `beam[${j}]=${st} emitter text=${em.text} data-state=${em.state} visible=${em.visibleCount} border=${em.border} bg=${em.bg} opacity=${em.opacity}`;
        }
      }
    }
    await page.waitForTimeout(stepMs);
  }
  check(`${label}：发射器与光束逐帧一致`, pairs >= count - 2 && mismatch === 0,
    `pairs=${pairs} mismatch=${mismatch} seen=${JSON.stringify(seen)} ${detail}`);
  return seen;
}

// ── 02 拖拽大师：静态激光（无 blink / 无 linkedTo），挡板截断 ──
await enterLevel('拖拽大师', 1);
{
  const { beams, emitters } = await readState();
  check('L2 有 2 束激光与 2 个发射器', beams.length === 2 && emitters.length === 2, `${beams.length}/${emitters.length}`);
  check('L2 静态激光恒 on / 发射器恒 LASER', beams.every((s) => s === 'on') && emitters.every((e) => e.text === 'LASER' && e.border === BORDER.on));
  await samplePair('L2', 8, 70);
}

// ── 04 形态交响：单束静态激光 ──
await enterLevel('形态交响', 3);
{
  const { beams, emitters } = await readState();
  check('L4 有 1 束激光且恒 on', beams.length === 1 && beams[0] === 'on' && emitters[0]?.text === 'LASER');
  await samplePair('L4', 8, 70);
}

// ── 06 网页卡顿：3 束 blink 激光 + wait 减速 ──
await enterLevel('网页卡顿', 5);
await move(70, 260); await page.waitForTimeout(400);
{
  const { beams, emitters } = await readState();
  check('L6 有 3 束闪烁激光与 3 个发射器', beams.length === 3 && emitters.length === 3, `${beams.length}/${emitters.length}`);
  const seen1 = await samplePair('L6 默认流速', 45, 55);
  check('L6 默认流速下确实出现熄灭窗口', seen1.off > 0 && seen1.on > 0 && seen1.warn > 0);
  // 进入 wait 形态（加载沙漏 / 页面缓冲），减速到 30%
  await move(180, 260); await page.waitForTimeout(650);
  const isWait = await page.evaluate(() => document.body.innerText.includes('cursor: wait') || document.body.innerText.includes('加载沙漏'));
  check('L6 已进入 wait 形态', isWait);
  const seen2 = await samplePair('L6 wait 减速', 50, 55);
  check('L6 wait 减速下熄灭窗口仍存在且发射器同步', seen2.off > 0 && seen2.on > 0);
  check('拍到稳定 WARN 画面', await captureWarn());
}

// ── 07 终极重构：linkedTo 关闭链路 + 末段 blink 激光 ──
await enterLevel('终极重构', 6);
{
  const { beams, emitters } = await readState();
  check('L7 有 2 束激光与 2 个发射器', beams.length === 2 && emitters.length === 2, `${beams.length}/${emitters.length}`);
  // 起点 → pointer 形态区 → 抓配置块 → 拖到复选框
  await move(64, 156); await page.waitForTimeout(400);
  await move(180, 70); await page.waitForTimeout(400);
  await move(174, 165); await page.waitForTimeout(250);
  await page.mouse.down(); await page.waitForTimeout(200);
  await move(311, 164); await page.waitForTimeout(650);
  const held = await readState();
  check('压住 cb7 后 l7_top 光束熄灭', held.beams[0] === 'off', JSON.stringify(held.beams));
  check('压住 cb7 后 l7_top 发射器变 OFF 灰', held.emitters[0]?.text === 'OFF' && held.emitters[0]?.border === BORDER.off,
    JSON.stringify(held.emitters[0]));
  await samplePair('L7 压住复选框期间', 12, 60);  // linkedTo 关闭是持续态（不闪烁），此处截图为稳定画面，避免 blink 中跨帧混合
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.screenshot({ path: '/data/workspace/cursor_odyssey/docs/emitter-off.png' });
  await page.mouse.up(); await page.waitForTimeout(400);
  const released = await readState();
  // 配置块留在复选框上是持续压住状态，关闭应「保持」而非松开抓取就复原
  check('松开抓取后 l7_top 保持 OFF（压住为持续状态）', released.beams[0] === 'off' && released.emitters[0]?.text === 'OFF' && released.emitters[0]?.border === BORDER.off,
    JSON.stringify(released.beams[0]) + ' ' + JSON.stringify(released.emitters[0]));
  // 再把配置块拖离复选框，验证关闭链路可逆
  await move(311, 164); await page.waitForTimeout(200);
  await page.mouse.down(); await page.waitForTimeout(200);
  await move(160, 190); await page.waitForTimeout(550);
  await page.mouse.up(); await page.waitForTimeout(350);
  const restored = await readState();
  check('拖离复选框后 l7_top 恢复 LASER（链路可逆）', restored.emitters[0]?.text !== 'OFF' && restored.emitters[0]?.border === BORDER.on,
    JSON.stringify(restored.emitters[0]));
  const seen3 = await samplePair('L7 末段闪烁激光', 40, 55);
  check('L7 l7_bot 存在熄灭窗口（非无法关闭）', seen3.off > 0 && seen3.on > 0);
}

check('确实观察到 WARN 文字转换（非仅音效）', transitions.warn > 0, `WARN transitions=${transitions.warn}`);
check('确实观察到 OFF 文字转换（非仅音效）', transitions.off > 0, `OFF transitions=${transitions.off}`);
check('确实观察到 LASER 恢复转换', transitions.on > 0, `LASER transitions=${transitions.on}`);
check('全量核查零 pageerror', errors.length === 0, errors.join(' | ').slice(0, 300));
check('全量核查零 HTTP≥400', bad.length === 0, bad.join(' | ').slice(0, 300));

await browser.close();
const failed = checks.filter((c) => !c.ok);
const out = { total: checks.length, failed: failed.length, transitions, checks };
fs.writeFileSync('/data/workspace/cursor_odyssey/docs/verify-lasers.json', JSON.stringify(out, null, 2));
console.log(`\nLASER CHECKS: ${checks.length - failed.length}/${checks.length} PASSED`);
if (failed.length) { console.log(JSON.stringify(failed, null, 2)); process.exit(1); }
