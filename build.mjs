// 将 three.js / OrbitControls / 场景代码全部内联为 Blob 模块,
// 产出单文件 index.html —— 双击即可离线打开,无需本地服务器。
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = dirname(fileURLToPath(import.meta.url));
const b64 = (p) => readFileSync(join(root, p)).toString('base64');

const three = b64('vendor/three.module.js');
const core = b64('vendor/three.core.js');
const orbit = b64('vendor/OrbitControls.js');
const main = b64('src/main.js');

const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>乐亭海港经济开发区 · 3D 沙盘</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { width: 100%; height: 100%; overflow: hidden; font-family: "PingFang SC", "Microsoft YaHei", sans-serif; }
  #scene { display: block; width: 100%; height: 100%; }
  #loading { position: fixed; inset: 0; background: #0e1a26; color: #cfe3f5; display: flex; flex-direction: column;
    align-items: center; justify-content: center; z-index: 100; gap: 14px; }
  .spin { width: 42px; height: 42px; border: 4px solid rgba(255,255,255,.18); border-top-color: #4db2ff;
    border-radius: 50%; animation: sp 0.9s linear infinite; }
  @keyframes sp { to { transform: rotate(360deg); } }
  #topbar { position: fixed; top: 0; left: 0; right: 0; z-index: 20; display: flex; align-items: center; gap: 12px;
    padding: 10px 16px; background: linear-gradient(180deg, rgba(8,18,28,.82), rgba(8,18,28,.45) 75%, transparent);
    color: #fff; pointer-events: none; flex-wrap: wrap; }
  #topbar > * { pointer-events: auto; }
  #topbar .title { font-size: 17px; font-weight: 700; letter-spacing: 1px; }
  #topbar .subtitle { font-size: 12px; opacity: .72; margin-top: 2px; }
  .wx { margin-left: auto; display: flex; gap: 6px; background: rgba(10,22,34,.55); padding: 5px; border-radius: 10px;
    backdrop-filter: blur(6px); }
  .wx-btn { border: 1px solid transparent; background: transparent; color: #dfe9f2; font-size: 13px; padding: 5px 10px;
    border-radius: 7px; cursor: pointer; transition: all .2s; font-family: inherit; white-space: nowrap; }
  .wx-btn:hover { background: rgba(255,255,255,.12); }
  .wx-btn.active { background: rgba(77,178,255,.28); border-color: rgba(77,178,255,.65); color: #fff; }
  #sidebar { position: fixed; top: 74px; left: 14px; z-index: 15; width: 190px; max-height: calc(100vh - 160px);
    background: rgba(9,19,29,.78); border: 1px solid rgba(255,255,255,.09); border-radius: 12px; color: #e8f0f7;
    backdrop-filter: blur(8px); display: flex; flex-direction: column; overflow: hidden; transition: transform .3s; }
  #sidebar.collapsed { transform: translateX(-215px); }
  #sidebar h3 { font-size: 13px; padding: 11px 14px 8px; opacity: .85; letter-spacing: 2px; }
  #poi-list { overflow-y: auto; padding: 0 8px 10px; scrollbar-width: thin; }
  .poi-cat { font-size: 12px; padding: 8px 6px 4px; opacity: .8; display: flex; align-items: center; gap: 6px; }
  .poi-cat .dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; }
  .poi-item { font-size: 13px; padding: 5px 10px 5px 20px; border-radius: 7px; cursor: pointer; transition: background .15s; }
  .poi-item:hover { background: rgba(77,178,255,.2); }
  #list-toggle { position: absolute; top: 8px; right: -34px; width: 30px; height: 44px; border: none;
    background: rgba(9,19,29,.78); color: #cfe0ee; border-radius: 0 9px 9px 0; cursor: pointer; font-size: 14px; }
  #info { position: fixed; right: 14px; bottom: 52px; z-index: 18; width: min(320px, calc(100vw - 28px));
    background: rgba(9,19,29,.85); border: 1px solid rgba(255,255,255,.1); border-radius: 14px; color: #eef4fa;
    backdrop-filter: blur(10px); padding: 16px 18px; transform: translateY(20px); opacity: 0;
    pointer-events: none; transition: all .35s; }
  #info.show { transform: translateY(0); opacity: 1; pointer-events: auto; }
  #info-head { display: flex; align-items: center; gap: 8px; }
  #info-name { font-size: 17px; font-weight: 700; flex: 1; }
  #info-cat { font-size: 11px; padding: 2px 8px; border-radius: 20px; color: #12202e; font-weight: 700; }
  #info-close { border: none; background: rgba(255,255,255,.1); color: #cfe0ee; width: 24px; height: 24px;
    border-radius: 50%; cursor: pointer; font-size: 13px; line-height: 1; }
  #info-desc { font-size: 13px; line-height: 1.75; margin-top: 10px; opacity: .92; }
  #btn-overview { margin-top: 12px; width: 100%; border: 1px solid rgba(77,178,255,.5); background: rgba(77,178,255,.16);
    color: #aad6ff; padding: 7px; border-radius: 8px; cursor: pointer; font-size: 13px; font-family: inherit; }
  #btn-overview:hover { background: rgba(77,178,255,.3); }
  #hint { position: fixed; left: 50%; bottom: 12px; transform: translateX(-50%); z-index: 14; font-size: 12px;
    color: rgba(235,244,252,.85); background: rgba(9,19,29,.6); padding: 6px 16px; border-radius: 20px;
    backdrop-filter: blur(6px); white-space: nowrap; }
  #disclaimer { position: fixed; right: 14px; bottom: 12px; z-index: 14; font-size: 11px; color: rgba(220,232,242,.55); }
  @media (max-width: 760px) {
    #sidebar { display: none; }
    #disclaimer { display: none; }
    #topbar .subtitle { display: none; }
  }
</style>
</head>
<body>
<canvas id="scene"></canvas>
<div id="loading"><div class="spin"></div><div>正在生成海港开发区 3D 场景…</div></div>
<div id="topbar">
  <div>
    <div class="title">唐山 · 乐亭海港经济开发区</div>
    <div class="subtitle">3D 地理沙盘 — 京唐港 · 王滩镇 · 唐山湾三岛</div>
  </div>
  <div class="wx">
    <button class="wx-btn active" data-wx="sunny">☀️ 晴</button>
    <button class="wx-btn" data-wx="cloudy">⛅ 多云</button>
    <button class="wx-btn" data-wx="overcast">☁️ 阴</button>
    <button class="wx-btn" data-wx="rain">🌧️ 雨</button>
    <button class="wx-btn" data-wx="fog">🌫️ 雾</button>
  </div>
</div>
<div id="sidebar">
  <h3>📍 地点导览</h3>
  <div id="poi-list"></div>
  <button id="list-toggle">☰</button>
</div>
<div id="info">
  <div id="info-head">
    <div id="info-name"></div>
    <span id="info-cat"></span>
    <button id="info-close">✕</button>
  </div>
  <div id="info-desc"></div>
  <button id="btn-overview">🏙️ 返回全景视角</button>
</div>
<div id="hint">🖱️ 左键拖动旋转 · 滚轮缩放 · 右键拖动平移 · 点击标签/建筑飞往该地</div>
<div id="disclaimer">示意模型,非精确测绘 · 数据整理 2026-12</div>
<script type="module">
const MODS = { three: '${three}', core: '${core}', orbit: '${orbit}', main: '${main}' };
function b64Bytes(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}
function blobUrl(b64) {
  return URL.createObjectURL(new Blob([b64Bytes(b64)], { type: 'text/javascript' }));
}
// three.module.js 内部相对引用 ./three.core.js, blob 模块无法解析相对路径,
// 先为 core 建 URL, 再把它替换进 three 源码文本。
const coreUrl = blobUrl(MODS.core);
const threeText = new TextDecoder().decode(b64Bytes(MODS.three)).split('./three.core.js').join(coreUrl);
const threeUrl = URL.createObjectURL(new Blob([threeText], { type: 'text/javascript' }));
const im = document.createElement('script');
im.type = 'importmap';
im.textContent = JSON.stringify({
  imports: {
    'three': threeUrl,
    'three/addons/controls/OrbitControls.js': blobUrl(MODS.orbit),
  },
});
document.head.appendChild(im);
await import(blobUrl(MODS.main));
</scr` + `ipt>
</body>
</html>
`;

writeFileSync(join(root, 'index.html'), html, 'utf8');
console.log('index.html written:', (html.length / 1024 / 1024).toFixed(2), 'MB');
