"use strict";
/* Twin Lanterns Atlas — a spot-the-difference game painted entirely in code.
   16 scenes x 12 differences. Every scene is a canvas painter that takes a
   variant flag: paint(A) where A(i) is true when difference i is applied to
   the twin panel. No images, no network, works offline. */

const W = 800, H = 600;
const SCENES = [];
let g = null;            // current 2d context while painting
let rng = Math.random;   // reseeded per paint so both panels match

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
const rr = (a, b) => a + rng() * (b - a);          // random in range (seeded)
const pick = arr => arr[Math.floor(rng() * arr.length)];

/* ---------------- painter toolkit ---------------- */
function sky(top, mid, bot) {
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, top); gr.addColorStop(0.55, mid); gr.addColorStop(1, bot);
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
}
function vgrad(x, y, w, h, top, bot) {
  const gr = g.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, top); gr.addColorStop(1, bot);
  g.fillStyle = gr; g.fillRect(x, y, w, h);
}
function circ(x, y, r, fill) { g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
function ell(x, y, rx, ry, fill, rot) {
  g.fillStyle = fill; g.beginPath(); g.ellipse(x, y, rx, ry, rot || 0, 0, 7); g.fill();
}
function rect(x, y, w, h, fill) { g.fillStyle = fill; g.fillRect(x, y, w, h); }
function rrect(x, y, w, h, r, fill) {
  g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill();
}
function poly(pts, fill) {
  g.fillStyle = fill; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath(); g.fill();
}
function line(x1, y1, x2, y2, stroke, w) {
  g.strokeStyle = stroke; g.lineWidth = w || 2; g.lineCap = "round";
  g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
}
function glow(x, y, r, color) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, color); gr.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
}
function stars(n, ymax, color, rmax) {
  for (let i = 0; i < n; i++) {
    const x = rng() * W, y = rng() * (ymax || 320), r = 0.6 + rng() * (rmax || 1.6);
    g.globalAlpha = 0.35 + rng() * 0.65; circ(x, y, r, color || "#fff6dd");
  }
  g.globalAlpha = 1;
}
function moon(x, y, r, color, crescent) {
  glow(x, y, r * 3.4, "rgba(255,240,200,0.35)");
  circ(x, y, r, color || "#f7ead0");
  circ(x - r * 0.35, y - r * 0.2, r * 0.16, "rgba(190,170,140,0.5)");
  circ(x + r * 0.3, y + r * 0.35, r * 0.12, "rgba(190,170,140,0.45)");
  if (crescent) circ(x + r * 0.55, y - r * 0.25, r * 0.85, crescent);
}
function ridge(yBase, amp, color, jag) {
  g.fillStyle = color; g.beginPath(); g.moveTo(-10, H);
  const steps = jag || 14;
  for (let i = 0; i <= steps; i++) {
    const x = (W + 20) * i / steps - 10;
    const y = yBase - Math.abs(Math.sin(i * 2.7 + yBase)) * amp - rng() * amp * 0.35;
    g.lineTo(x, y);
  }
  g.lineTo(W + 10, H); g.closePath(); g.fill();
}
function clouds(n, color, ymax) {
  g.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const x = rng() * W, y = 30 + rng() * (ymax || 170), s = rr(0.7, 1.7);
    ell(x, y, 52 * s, 15 * s, color); ell(x - 34 * s, y + 5 * s, 34 * s, 11 * s, color);
    ell(x + 36 * s, y + 6 * s, 38 * s, 12 * s, color); ell(x + 4 * s, y - 10 * s, 32 * s, 13 * s, color);
  }
}
function lantern(x, y, s, color, lit) {
  if (lit !== false) glow(x, y, 44 * s, "rgba(255,180,80,0.40)");
  ell(x, y, 15 * s, 19 * s, color);
  ell(x, y, 8 * s, 17 * s, "rgba(255,255,255,0.28)");
  g.strokeStyle = "rgba(90,40,20,0.55)"; g.lineWidth = 1.4 * s;
  for (const k of [-0.62, -0.3, 0, 0.3, 0.62]) {
    g.beginPath(); g.ellipse(x, y, Math.abs(15 * k) * s + 1, 19 * s, 0, 0, 7); g.stroke();
  }
  rect(x - 7 * s, y - 23 * s, 14 * s, 5 * s, "#5b3418");
  rect(x - 7 * s, y + 18 * s, 14 * s, 5 * s, "#5b3418");
  line(x, y + 23 * s, x, y + 34 * s, "#c0392b", 2 * s);
  circ(x, y + 37 * s, 3 * s, "#e8b13c");
}
function stringLights(x1, y1, x2, y2, sag, n, colors, s) {
  g.strokeStyle = "rgba(30,20,40,0.8)"; g.lineWidth = 1.6;
  g.beginPath(); g.moveTo(x1, y1);
  g.quadraticCurveTo((x1 + x2) / 2, Math.max(y1, y2) + sag, x2, y2); g.stroke();
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const x = (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * (x1 + x2) / 2 + t * t * x2;
    const y = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * (Math.max(y1, y2) + sag) + t * t * y2;
    lantern(x, y + 13 * (s || 0.55), s || 0.55, colors[i % colors.length]);
  }
}
function pine(x, y, s, color, trunk) {
  rect(x - 3 * s, y - 16 * s, 6 * s, 18 * s, trunk || "#4a3220");
  for (let i = 0; i < 3; i++) {
    const wdt = (34 - i * 8) * s, yy = y - 14 * s - i * 24 * s;
    poly([[x - wdt, yy], [x + wdt, yy], [x, yy - 40 * s]], color);
  }
}
function roundTree(x, y, s, color, fruit) {
  rect(x - 4 * s, y - 34 * s, 8 * s, 36 * s, "#4a3220");
  circ(x, y - 58 * s, 34 * s, color); circ(x - 26 * s, y - 42 * s, 24 * s, color);
  circ(x + 26 * s, y - 42 * s, 24 * s, color); circ(x, y - 82 * s, 24 * s, color);
  if (fruit) for (let i = 0; i < 9; i++)
    circ(x + rr(-34, 34) * s, y - rr(38, 88) * s, 3.4 * s, fruit);
}
function windows(x, y, cols, rows, dx, dy, w, h, litRatio, litColor, darkColor) {
  for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
    const lit = rng() < litRatio;
    rrect(x + c * dx, y + r * dy, w, h, 2, lit ? litColor : darkColor);
    if (lit) glow(x + c * dx + w / 2, y + r * dy + h / 2, w * 1.5, "rgba(255,190,90,0.18)");
  }
}
function roof(x, y, w, h, color, ridgeColor) {
  poly([[x - 8, y], [x + w + 8, y], [x + w * 0.82, y - h], [x + w * 0.18, y - h]], color);
  rect(x + w * 0.16, y - h - 5, w * 0.68, 7, ridgeColor || color);
}
function bird(x, y, s, color) {
  g.strokeStyle = color; g.lineWidth = 2.2 * s; g.lineCap = "round";
  g.beginPath(); g.arc(x - 7 * s, y, 7 * s, Math.PI * 1.15, Math.PI * 1.95); g.stroke();
  g.beginPath(); g.arc(x + 7 * s, y, 7 * s, Math.PI * 1.05, Math.PI * 1.85); g.stroke();
}
function boat(x, y, s, hull, sail) {
  poly([[x - 42 * s, y], [x + 42 * s, y], [x + 30 * s, y + 16 * s], [x - 30 * s, y + 16 * s]], hull);
  line(x, y, x, y - 58 * s, "#3a2a1a", 3 * s);
  poly([[x + 3 * s, y - 56 * s], [x + 3 * s, y - 4 * s], [x + 34 * s, y - 4 * s]], sail);
  poly([[x - 3 * s, y - 50 * s], [x - 3 * s, y - 4 * s], [x - 26 * s, y - 4 * s]], sail);
}
function sign(x, y, w, h, bg, glyph, fg) {
  rrect(x, y, w, h, 5, bg);
  g.strokeStyle = fg; g.lineWidth = 2; g.beginPath(); g.roundRect(x + 3, y + 3, w - 6, h - 6, 4); g.stroke();
  g.fillStyle = fg; g.font = "bold " + Math.round(h * 0.62) + "px Georgia,serif";
  g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText(glyph, x + w / 2, y + h / 2 + 1);
}
function cat(x, y, s, color) {
  ell(x, y, 16 * s, 11 * s, color);
  circ(x + 14 * s, y - 9 * s, 9 * s, color);
  poly([[x + 7 * s, y - 15 * s], [x + 10 * s, y - 24 * s], [x + 14 * s, y - 16 * s]], color);
  poly([[x + 15 * s, y - 16 * s], [x + 20 * s, y - 24 * s], [x + 22 * s, y - 14 * s]], color);
  g.strokeStyle = color; g.lineWidth = 4 * s; g.lineCap = "round";
  g.beginPath(); g.arc(x - 18 * s, y - 6 * s, 10 * s, Math.PI * 0.4, Math.PI * 1.5); g.stroke();
  circ(x + 17 * s, y - 10 * s, 1.6 * s, "#1c1428");
}
function flower(x, y, s, petal, center) {
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2;
    circ(x + Math.cos(a) * 6 * s, y + Math.sin(a) * 6 * s, 5 * s, petal);
  }
  circ(x, y, 3.6 * s, center || "#ffd94d");
}
function vignette() {
  const gr = g.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(10,6,24,0.30)");
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
}
function grain(n, alpha) {
  for (let i = 0; i < n; i++) {
    g.globalAlpha = rng() * alpha;
    circ(rng() * W, rng() * H, rr(0.6, 1.8), rng() < 0.5 ? "#ffffff" : "#000000");
  }
  g.globalAlpha = 1;
}

/* ---------------- scene registry ---------------- */
function scene(id, name, sub, seed, diffs, paint) {
  SCENES.push({ id, name, sub, seed, diffs, paint });
}
function renderScene(ctx, sc, alt, active) {
  const prevG = g, prevRng = rng;
  g = ctx; rng = mulberry32(sc.seed);
  const act = active || new Set(sc.diffs.map((_, i) => i));
  sc.paint(i => !!alt && act.has(i));
  vignette(); rng = mulberry32(sc.seed ^ 0x9e37); grain(260, 0.05);
  g = prevG; rng = prevRng;
}

/* ================= SCENES 1-4 ================= */
scene("lantern-harbor", "Lantern Harbor", "Dusk over the old pier", 101,
  [{x:668,y:92,r:40,label:"The moon changes shape"},
   {x:150,y:212,r:34,label:"The great lantern turns teal"},
   {x:578,y:402,r:36,label:"A sail changes colour"},
   {x:302,y:508,r:30,label:"The pier cat vanishes"},
   {x:98,y:332,r:32,label:"The shop sign glyph changes"},
   {x:448,y:296,r:26,label:"One window goes dark"},
   {x:238,y:118,r:30,label:"An extra gull appears"},
   {x:402,y:196,r:30,label:"A string lantern changes colour"},
   {x:612,y:522,r:30,label:"A barrel changes colour"},
   {x:560,y:364,r:26,label:"The mast flag changes colour"},
   {x:706,y:498,r:32,label:"A crate is missing from the stack"},
   {x:92,y:78,r:28,label:"A bright star appears"}],
  A => {
    sky("#2b1b4d", "#7a3560", "#e8845a");
    stars(90, 260);
    if (A(11)) { glow(92, 78, 34, "rgba(255,240,190,0.8)"); circ(92, 78, 5, "#fff3cf"); }
    moon(668, 92, 34, "#f7ead0", A(0) ? "#4a2a5e" : null);
    clouds(4, "rgba(90,50,90,0.55)", 150);
    bird(180, 96, 1, "#2c1c40"); bird(292, 140, 0.8, "#2c1c40");
    if (A(6)) { bird(238, 118, 1.9, "#140c24"); ell(238, 124, 13, 6, "#140c24"); circ(250, 120, 5, "#140c24"); }
    ridge(392, 90, "#3d2456", 12);
    // harbor houses
    const houses = [[36,300,120,150,"#5a3a5e"],[168,322,104,128,"#6e4258"],[384,308,128,142,"#54365c"],[524,330,96,120,"#633d55"]];
    for (const [x,y,w,h,c] of houses) {
      rect(x, y, w, h, c); roof(x, y, w, 34, "#33204a", "#241538");
      windows(x + 14, y + 22, 3, 3, (w - 28) / 2.4, 36, 17, 22, 0.72, "#ffd98a", "#2c1c40");
    }
    if (A(5)) rect(440, 285, 17, 22, "#2c1c40"); else { rrect(440, 285, 17, 22, 2, "#ffe9a8"); glow(448, 296, 26, "rgba(255,200,100,0.5)"); }
    sign(70, 310, 56, 44, "#8c2f39", A(4) ? "酒" : "茶", "#ffe9c4");
    // water
    vgrad(0, 448, W, 152, "#4a2a5e", "#241538");
    for (let i = 0; i < 70; i++) {
      const y = rr(456, 592), x = rng() * W, len = rr(14, 54);
      g.globalAlpha = rr(0.12, 0.5);
      line(x, y, x + len, y, rng() < 0.4 ? "#ffb37a" : "#9a7ac8", 2);
    }
    g.globalAlpha = 1;
    for (let i = 0; i < 16; i++) { // moon path
      const y = 458 + i * 9;
      g.globalAlpha = 0.5 - i * 0.025;
      line(668 - rr(6, 30) - i * 2, y, 668 + rr(6, 30) + i * 2, y, "#f7ead0", 2.4);
    }
    g.globalAlpha = 1;
    boat(560, 438, 1.05, "#7c3f2a", A(2) ? "#4fe3c1" : "#f4ead8");
    poly([[560, 356], [560, 374], [A(9) ? 538 : 584, 365]], A(9) ? "#ffd94d" : "#ff6b8a");
    boat(120, 470, 0.7, "#5e3350", "#e8d9b8");
    // pier
    rect(0, 500, W, 16, "#4a2e22");
    for (let x = 18; x < W; x += 64) rect(x, 516, 12, 84, "#38221a");
    for (let x = 0; x < W; x += 46) line(x, 500, x, 516, "rgba(0,0,0,0.35)", 2);
    lantern(150, 212, 1.5, A(1) ? "#2ec4b6" : "#e8452c");
    line(150, 120, 150, 176, "#2c1c40", 3); rect(138, 112, 24, 9, "#33204a");
    stringLights(20, 250, 386, 238, 46, 9, ["#ffb347", "#ff6b8a", "#ffd94d", "#4fe3c1"], 0.62);
    stringLights(386, 238, 790, 262, 40, 9, ["#ffd94d", "#ffb347", "#ff8c42"], 0.62);
    lantern(402, 196, 0.95, A(7) ? "#b388ff" : "#ffb347");
    line(402, 150, 402, 174, "#2c1c40", 2.4);
    if (!A(3)) cat(302, 492, 1.05, "#241538");
    // barrels and crates
    const barrel = (x, c) => { rrect(x - 17, 492, 34, 44, 8, c); line(x - 17, 504, x + 17, 504, "rgba(0,0,0,0.4)", 3); line(x - 17, 524, x + 17, 524, "rgba(0,0,0,0.4)", 3); };
    barrel(612, A(8) ? "#2e7d6b" : "#8a5a34"); barrel(650, "#7a4e2c");
    const crate = (x, y) => { rect(x, y, 40, 34, "#9a6a3c"); g.strokeStyle = "#6e4a26"; g.lineWidth = 3; g.strokeRect(x + 2, y + 2, 36, 30); line(x, y, x + 40, y + 34, "#6e4a26", 2.4); };
    crate(686, 466); crate(686, 500); if (!A(10)) crate(728, 500);
    lantern(760, 430, 0.8, "#ff8c42"); line(760, 500, 760, 448, "#33204a", 4);
  });

scene("tea-house", "The Tea House", "Morning steam and cherry shade", 202,
  [{x:400,y:300,r:34,label:"The teapot changes colour"},
   {x:640,y:196,r:34,label:"The scroll glyph changes"},
   {x:150,y:430,r:34,label:"The bonsai loses its fruit"},
   {x:560,y:512,r:32,label:"A koi changes colour"},
   {x:238,y:470,r:30,label:"The stone lantern goes out"},
   {x:668,y:392,r:38,label:"The parasol changes colour"},
   {x:96,y:528,r:30,label:"The garden cat vanishes"},
   {x:330,y:190,r:32,label:"The round window becomes square"},
   {x:452,y:548,r:30,label:"A stepping stone is missing"},
   {x:118,y:150,r:38,label:"Blossom turns white"},
   {x:478,y:352,r:30,label:"A teacup is missing"},
   {x:540,y:120,r:34,label:"The noren curtain loses its stripe"}],
  A => {
    sky("#bfe3e8", "#e8f0d8", "#f7e8c8");
    glow(716, 76, 90, "rgba(255,230,160,0.65)"); circ(716, 76, 30, "#fff0bc");
    clouds(5, "rgba(255,255,255,0.85)", 130);
    ridge(330, 70, "#9db98a", 10);
    // tea house
    rect(250, 210, 340, 190, "#f2e4c4");
    for (let x = 250; x <= 590; x += 42) line(x, 210, x, 400, "rgba(140,110,70,0.35)", 2);
    roof(232, 212, 376, 62, "#5e7a52", "#47603e");
    rect(250, 400, 340, 14, "#8a6a44");
    // round / square window
    if (A(7)) { rect(302, 162, 56, 56, "#7a5a38"); rect(308, 168, 44, 44, "#ffe9b8"); }
    else { circ(330, 190, 30, "#7a5a38"); circ(330, 190, 24, "#ffe9b8"); line(306, 190, 354, 190, "#7a5a38", 3); line(330, 166, 330, 214, "#7a5a38", 3); }
    // noren curtain
    for (let i = 0; i < 3; i++) {
      rect(500 + i * 28, 96, 26, 58, "#3d5a80");
      if (!A(11)) rect(500 + i * 28, 128, 26, 8, "#f4ead8");
    }
    line(492, 96, 592, 96, "#5a4028", 5);
    // hanging scroll
    rect(612, 140, 56, 112, "#f8f0dc"); rect(606, 132, 68, 10, "#7a4e2c"); rect(606, 250, 68, 10, "#7a4e2c");
    sign(622, 168, 36, 56, "#f8f0dc", A(1) ? "山" : "心", "#33302a");
    // garden ground
    vgrad(0, 414, W, 186, "#8fb573", "#5e8a4c");
    for (let i = 0; i < 130; i++) { g.globalAlpha = rr(0.2, 0.6); line(rng() * W, rr(430, 596), rng() * W, rr(420, 590), "#4c7a3e", 1.6); }
    g.globalAlpha = 1;
    // cherry tree
    line(96, 414, 118, 300, "#5a4028", 13); line(118, 300, 66, 226, "#5a4028", 8); line(118, 300, 178, 220, "#5a4028", 8);
    const blossom = A(9) ? "#ffffff" : "#f7b8c8";
    for (const [x, y, r] of [[118,150,58],[62,196,42],[178,190,46],[118,104,40],[210,150,34]]) circ(x, y, r, blossom);
    for (const [x, y, r] of [[96,132,30],[150,168,28],[70,180,22]]) circ(x, y, r, A(9) ? "#f2e8e8" : "#f28bab");
    for (let i = 0; i < 26; i++) ell(rr(20, 280), rr(210, 420), 4, 2.6, "#f9cdd9", rr(0, 3));
    // pond + koi
    ell(596, 522, 168, 58, "#7fc4c9"); ell(596, 516, 150, 48, "#9fd8dc");
    const koi = (x, y, c, rot) => { ell(x, y, 20, 7, c, rot); poly([[x - 20, y], [x - 30, y - 7], [x - 30, y + 7]], c); circ(x + 13, y - 2, 2, "#26303a"); };
    koi(560, 512, A(3) ? "#f4f0e6" : "#e86a2c", 0.2); koi(650, 540, "#e8452c", -0.3); koi(520, 548, "#f2b13c", 0.1);
    for (const [x, y] of [[492, 492], [700, 500], [628, 486]]) { ell(x, y, 17, 8, "#5e9a5c"); flower(x, y - 6, 0.8, "#f7b8c8"); }
    // stepping stones
    const stone = (x, y, s) => ell(x, y, 30 * s, 12 * s, "#b8b0a0");
    stone(330, 470, 1); stone(392, 506, 1.05); if (!A(8)) stone(452, 548, 1.1); stone(300, 548, 0.95);
    // stone lantern
    rect(226, 470, 24, 34, "#9a958a"); rect(216, 438, 44, 34, "#a8a294");
    if (A(4)) rect(228, 448, 20, 16, "#5a564c");
    else { rect(228, 448, 20, 16, "#ffd98a"); glow(238, 456, 40, "rgba(255,200,100,0.55)"); }
    poly([[210, 438], [266, 438], [238, 414]], "#8a8578"); circ(238, 410, 6, "#8a8578");
    // bonsai
    poly([[118, 462], [182, 462], [170, 492], [130, 492]], "#8c4a3a");
    line(150, 462, 150, 424, "#5a4028", 8);
    circ(150, 408, 30, "#4c7a3e"); circ(122, 424, 21, "#5e8a4c"); circ(178, 424, 21, "#5e8a4c");
    for (let i = 0; i < 8; i++) { const fx = 150 + rr(-30, 30), fy = 408 + rr(-24, 20); if (!A(2)) circ(fx, fy, 4.4, "#e8452c"); }
    // low table, teapot, cups
    rect(352, 368, 150, 10, "#7a4e2c"); rect(366, 378, 10, 26, "#5a3a20"); rect(478, 378, 10, 26, "#5a3a20");
    ell(400, 348, 30, 21, A(0) ? "#2e7d9b" : "#b03a4a");
    circ(400, 326, 8, A(0) ? "#2e7d9b" : "#b03a4a"); circ(400, 318, 4, "#33302a");
    poly([[428, 340], [452, 330], [430, 354]], A(0) ? "#2e7d9b" : "#b03a4a");
    g.strokeStyle = A(0) ? "#2e7d9b" : "#b03a4a"; g.lineWidth = 6;
    g.beginPath(); g.arc(368, 348, 13, Math.PI * 0.6, Math.PI * 1.5); g.stroke();
    g.strokeStyle = "rgba(255,255,255,0.75)"; g.lineWidth = 2.4;
    g.beginPath(); g.moveTo(452, 326); g.quadraticCurveTo(446, 306, 454, 290); g.stroke();
    const cup = x => { poly([[x - 14, 348], [x + 14, 348], [x + 10, 368], [x - 10, 368]], "#f8f0dc"); ell(x, 348, 14, 4.4, "#c8a86a"); };
    cup(448); if (!A(10)) cup(478);
    // parasol
    line(668, 470, 668, 386, "#7a4e2c", 5);
    poly([[596, 392], [740, 392], [668, 336]], A(5) ? "#3d8a7a" : "#c94f6d");
    poly([[632, 392], [704, 392], [668, 336]], A(5) ? "#57a894" : "#e0708c");
    circ(668, 332, 5, "#e8b13c");
    if (!A(6)) cat(96, 516, 1.1, "#e8e0d0");
    for (let i = 0; i < 22; i++) flower(rr(16, 784), rr(452, 590), rr(0.5, 0.9), pick(["#f7b8c8", "#ffd94d", "#ffffff", "#b388ff"]));
  });

scene("observatory", "The Observatory", "Charts, brass and cold starlight", 303,
  [{x:470,y:250,r:40,label:"The telescope changes colour"},
   {x:378,y:280,r:36,label:"The dome slit closes"},
   {x:640,y:120,r:36,label:"The ringed planet loses its ring"},
   {x:150,y:110,r:30,label:"A constellation star appears"},
   {x:560,y:420,r:26,label:"One window goes dark"},
   {x:120,y:452,r:32,label:"The model rocket changes colour"},
   {x:700,y:330,r:34,label:"The star-chart glyph changes"},
   {x:252,y:330,r:30,label:"The owl vanishes"},
   {x:520,y:80,r:30,label:"A satellite appears"},
   {x:404,y:96,r:28,label:"The roof flag changes colour"},
   {x:430,y:500,r:32,label:"The door changes colour"},
   {x:96,y:230,r:34,label:"A comet appears"}],
  A => {
    sky("#0d1230", "#1c2450", "#33356e");
    stars(220, 430);
    moon(96, 84, 26, "#eef0f8", "#141a3e");
    if (A(11)) {
      glow(96, 230, 30, "rgba(160,220,255,0.7)"); circ(96, 230, 6, "#dff4ff");
      for (let i = 0; i < 5; i++) line(96, 230, 96 + 70 + i * 16, 230 - 26 - i * 9, "rgba(160,220,255," + (0.55 - i * 0.1) + ")", 3 - i * 0.4);
    }
    // constellation
    const cons = [[110, 70], [150, 110], [196, 84], [232, 132], [278, 104]];
    g.strokeStyle = "rgba(180,200,255,0.5)"; g.lineWidth = 1.4; g.beginPath();
    cons.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
    for (const [x, y] of cons) { if (x === 150 && !A(3)) continue; const big = x === 150; glow(x, y, big ? 30 : 14, "rgba(200,220,255,0.75)"); circ(x, y, big ? 6 : 3.4, "#eaf2ff"); }
    // ringed planet
    glow(640, 120, 60, "rgba(240,200,150,0.35)");
    circ(640, 120, 27, "#e8b98a"); ell(640, 112, 27, 8, "#d8a878"); ell(640, 130, 27, 7, "#c89868");
    if (!A(2)) {
      g.strokeStyle = "#f2d8ae"; g.lineWidth = 6;
      g.beginPath(); g.ellipse(640, 120, 52, 14, -0.28, 0, 7); g.stroke();
      g.strokeStyle = "rgba(200,160,110,0.8)"; g.lineWidth = 2.4;
      g.beginPath(); g.ellipse(640, 120, 62, 17, -0.28, 0, 7); g.stroke();
    }
    if (A(8)) {
      rect(506, 72, 28, 14, "#c8d2e8"); rect(478, 68, 24, 22, "#3d5a9b"); rect(538, 68, 24, 22, "#3d5a9b");
      line(520, 86, 520, 100, "#c8d2e8", 3); circ(520, 104, 3.4, "#ff6b8a");
    }
    ridge(470, 80, "#232a52", 12);
    for (let i = 0; i < 12; i++) pine(rr(10, 790), rr(486, 560), rr(0.7, 1.3), "#1a2148", "#141a38");
    // observatory building
    rect(280, 330, 300, 210, "#4a4470");
    for (let y = 356; y < 540; y += 30) line(280, y, 580, y, "rgba(20,16,44,0.35)", 2);
    rect(280, 330, 300, 14, "#5e5688");
    // dome
    g.fillStyle = "#8a94b8"; g.beginPath(); g.arc(380, 330, 118, Math.PI, 0); g.fill();
    g.strokeStyle = "rgba(40,44,80,0.5)"; g.lineWidth = 2.4;
    for (const k of [-0.66, -0.33, 0.33, 0.66]) { g.beginPath(); g.ellipse(380, 330, Math.abs(118 * k), 118, 0, Math.PI, 0); g.stroke(); }
    if (A(1)) { rect(358, 216, 44, 114, "#7a84a8"); }
    else { rect(358, 216, 44, 114, "#10142e"); }
    for (let i = 0; i < 14; i++) { const sx = 362 + rng() * 36, sy = 222 + rng() * 100; if (!A(1)) circ(sx, sy, 1.6, "#dfe8ff"); }
    rect(352, 208, 56, 12, "#5e688e");
    // telescope through slit
    g.save(); g.translate(470, 250); g.rotate(-0.62);
    rrect(-16, -92, 32, 120, 9, A(0) ? "#2e8a7a" : "#c8963c");
    rrect(-20, -104, 40, 20, 6, A(0) ? "#1f6a5c" : "#a87828");
    circ(0, -94, 11, "#bfe8ff");
    rrect(-9, 26, 18, 26, 5, "#5a4632");
    g.restore();
    line(448, 292, 424, 344, "#3a3458", 6); line(448, 292, 476, 344, "#3a3458", 6); line(448, 292, 448, 346, "#3a3458", 6);
    // flag
    line(404, 210, 404, 88, "#c8d2e8", 3);
    poly([[404, 90], [404, 108], [A(9) ? 372 : 438, 99]], A(9) ? "#4fe3c1" : "#ff6b8a");
    // windows + door
    windows(306, 372, 2, 3, 52, 48, 26, 32, 0.8, "#ffd98a", "#1c2148");
    windows(500, 372, 2, 2, 52, 48, 26, 32, 0.8, "#ffd98a", "#1c2148");
    if (A(4)) rect(548, 404, 26, 32, "#1c2148"); else { rrect(548, 404, 26, 32, 2, "#ffe9a8"); glow(561, 420, 30, "rgba(255,200,100,0.5)"); }
    rrect(404, 452, 52, 88, 8, A(10) ? "#2e7d6b" : "#7a3a52");
    circ(444, 498, 4.4, "#e8b13c"); ell(430, 478, 13, 13, "#bfe8ff");
    rect(392, 540, 76, 10, "#5e5688");
    // star chart board
    rect(664, 282, 76, 98, "#2c2a52"); g.strokeStyle = "#8a94b8"; g.lineWidth = 3; g.strokeRect(664, 282, 76, 98);
    sign(682, 296, 40, 40, "#2c2a52", A(6) ? "月" : "星", "#ffe9b8");
    for (let i = 0; i < 12; i++) circ(rr(672, 732), rr(346, 372), 1.8, "#dfe8ff");
    line(676, 364, 696, 350, "rgba(180,200,255,0.6)", 1.4); line(696, 350, 718, 360, "rgba(180,200,255,0.6)", 1.4);
    // model rocket
    poly([[120, 396], [136, 438], [104, 438]], A(5) ? "#3d8a7a" : "#c94f4f");
    rect(104, 438, 32, 44, "#e8e4da"); circ(120, 456, 8, "#7fc4e8");
    poly([[104, 462], [88, 492], [104, 492]], A(5) ? "#3d8a7a" : "#c94f4f");
    poly([[136, 462], [152, 492], [136, 492]], A(5) ? "#3d8a7a" : "#c94f4f");
    rect(96, 492, 48, 8, "#5a4632");
    // owl on branch
    line(196, 356, 308, 338, "#2c2448", 8);
    if (!A(7)) {
      ell(252, 316, 17, 22, "#8a6a4c"); circ(252, 296, 14, "#9a7a58");
      circ(246, 294, 5.4, "#f7ead0"); circ(258, 294, 5.4, "#f7ead0");
      circ(246, 294, 2.4, "#1c1428"); circ(258, 294, 2.4, "#1c1428");
      poly([[248, 300], [256, 300], [252, 306]], "#e8b13c");
      ell(252, 322, 10, 13, "#c8a878");
    }
    vgrad(0, 540, W, 60, "#232a52", "#161c3e");
    for (let i = 0; i < 40; i++) { g.globalAlpha = rr(0.15, 0.5); circ(rng() * W, rr(546, 594), rr(1, 2.6), "#aab8e8"); }
    g.globalAlpha = 1;
    lantern(330, 516, 0.62, "#ffb347"); lantern(540, 516, 0.62, "#ffb347");
  });

scene("greenhouse", "The Glasshouse", "Sun through green glass", 404,
  [{x:150,y:330,r:36,label:"A sunflower face vanishes"},
   {x:640,y:470,r:32,label:"The watering can changes colour"},
   {x:470,y:210,r:30,label:"The butterfly changes colour"},
   {x:330,y:150,r:34,label:"A hanging plant is missing"},
   {x:560,y:360,r:30,label:"Tomatoes turn green"},
   {x:96,y:180,r:32,label:"The glasshouse sign glyph changes"},
   {x:700,y:150,r:30,label:"A bird appears on the frame"},
   {x:250,y:470,r:32,label:"A flowerpot changes colour"},
   {x:430,y:520,r:30,label:"A mushroom is missing"},
   {x:600,y:250,r:28,label:"A bee appears"},
   {x:400,y:420,r:34,label:"The fountain stops"},
   {x:712,y:380,r:32,label:"A cactus flower blooms"}],
  A => {
    sky("#cfead8", "#eef6da", "#fdf3d0");
    glow(120, 80, 110, "rgba(255,240,180,0.8)"); circ(120, 80, 34, "#fff3bc");
    clouds(4, "rgba(255,255,255,0.8)", 120);
    // glasshouse frame
    g.strokeStyle = "rgba(70,110,90,0.85)"; g.lineWidth = 5;
    g.beginPath(); g.moveTo(60, 560); g.lineTo(60, 300); g.quadraticCurveTo(400, 60, 740, 300); g.lineTo(740, 560); g.stroke();
    g.lineWidth = 2.4; g.strokeStyle = "rgba(70,110,90,0.45)";
    for (const x of [180, 300, 420, 540, 650]) { g.beginPath(); g.moveTo(x, 560); g.lineTo(x, 300 - Math.sin((x - 60) / 680 * Math.PI) * 150); g.stroke(); }
    for (const y of [240, 340, 450]) { g.beginPath(); g.moveTo(60, y); g.lineTo(740, y); g.stroke(); }
    g.fillStyle = "rgba(190,235,220,0.20)"; g.fillRect(60, 150, 680, 410);
    sign(66, 152, 60, 56, "#3d6a4c", A(5) ? "花" : "葉", "#f2f8e0");
    if (A(6)) { bird(700, 150, 2.1, "#2e5a3c"); ell(700, 158, 15, 7, "#2e5a3c"); circ(714, 152, 6, "#2e5a3c"); }
    // hanging plants
    const hang = (x, y) => {
      line(x, y - 70, x, y, "#5a7a5c", 2.4);
      poly([[x - 24, y], [x + 24, y], [x + 16, y + 26], [x - 16, y + 26]], "#b06a44");
      for (let i = 0; i < 7; i++) {
        const a = rr(-0.9, 0.9);
        line(x, y, x + Math.sin(a) * 44, y + 30 + rng() * 42, "#4c8a4c", 3);
        ell(x + Math.sin(a) * 44, y + 34 + rng() * 42, 8, 5, "#5ea85e", a);
      }
      circ(x, y - 6, 20, "#5ea85e"); circ(x - 16, y + 2, 14, "#4c8a4c"); circ(x + 16, y + 2, 14, "#6ab86a");
    };
    hang(A(3) ? -500 : 330, 150);
    hang(540, 128); hang(180, 196);
    // ground beds
    vgrad(0, 500, W, 100, "#7a5a3c", "#5a4028");
    rect(40, 486, 720, 18, "#8a6a44");
    // sunflowers
    const sunflower = (x, y, s, face) => {
      line(x, 500, x, y, "#4c8a4c", 5 * s);
      ell(x - 16 * s, y + 46 * s, 17 * s, 8 * s, "#5ea85e", -0.5);
      ell(x + 16 * s, y + 62 * s, 17 * s, 8 * s, "#4c8a4c", 0.5);
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * Math.PI * 2;
        ell(x + Math.cos(a) * 26 * s, y + Math.sin(a) * 26 * s, 13 * s, 6.5 * s, "#ffc93c", a);
      }
      circ(x, y, 19 * s, "#7a4e22");
      if (face) { circ(x - 6 * s, y - 3 * s, 2.4 * s, "#3a2810"); circ(x + 6 * s, y - 3 * s, 2.4 * s, "#3a2810");
        g.strokeStyle = "#3a2810"; g.lineWidth = 2.2 * s;
        g.beginPath(); g.arc(x, y + 2 * s, 8 * s, 0.25, Math.PI - 0.25); g.stroke(); }
      for (let i = 0; i < 10; i++) { const sx = x + rr(-12, 12) * s, sy = y + rr(-12, 12) * s; if (!face) circ(sx, sy, 2 * s, "#5a3a18"); }
    };
    sunflower(150, 330, 1.25, !A(0)); sunflower(228, 372, 0.95, true); sunflower(84, 396, 0.8, true);
    // tomato vine
    line(520, 500, 520, 300, "#7a5a3c", 4); line(600, 500, 600, 300, "#7a5a3c", 4); line(512, 320, 608, 320, "#7a5a3c", 3);
    for (let i = 0; i < 16; i++) ell(rr(516, 604), rr(316, 470), rr(10, 18), rr(6, 10), pick(["#4c8a4c", "#5ea85e", "#3d7a3d"]), rr(0, 3));
    for (const [x, y] of [[540, 352], [578, 386], [552, 424], [590, 338], [532, 452]])
      circ(x, y, 11, A(4) ? "#8ac86a" : "#e8452c");
    circ(560, 360, 12, A(4) ? "#8ac86a" : "#e8452c");
    // fountain
    ell(400, 486, 74, 18, "#9ab8b0"); ell(400, 480, 62, 14, "#bfe8e0");
    rect(392, 428, 16, 54, "#8aa89e"); ell(400, 428, 34, 10, "#9ab8b0"); ell(400, 424, 26, 8, "#bfe8e0");
    circ(400, 404, 9, "#8aa89e");
    if (A(10)) for (let i = 0; i < 12; i++) { rr(-52, 52); rr(452, 480); rr(1.6, 3); }
    if (!A(10)) {
      g.strokeStyle = "rgba(140,220,235,0.9)"; g.lineWidth = 3;
      for (const dx of [-30, -14, 0, 14, 30]) {
        g.beginPath(); g.moveTo(400, 398);
        g.quadraticCurveTo(400 + dx * 1.4, 380, 400 + dx * 1.9, 424); g.stroke();
      }
      for (let i = 0; i < 12; i++) { const dx = 400 + rr(-52, 52), dy = rr(452, 480), dr = rr(1.6, 3); circ(dx, dy, dr, "#dff8ff"); }
    }
    // pots row
    const pot = (x, c, plant) => {
      poly([[x - 26, 452], [x + 26, 452], [x + 19, 496], [x - 19, 496]], c);
      rect(x - 28, 442, 56, 13, c);
      if (plant === "leaf") { for (let i = 0; i < 6; i++) ell(x + rr(-24, 24), 424 + rr(-16, 8), 13, 7, "#5ea85e", rr(-0.8, 0.8)); }
      if (plant === "flower") { circ(x, 420, 17, "#5ea85e"); flower(x - 12, 412, 1, "#ff8fab"); flower(x + 13, 418, 0.9, "#b388ff"); flower(x, 402, 0.85, "#ffd94d"); }
    };
    pot(250, A(7) ? "#3d8a9b" : "#b0563a", "flower"); pot(330, "#b0563a", "leaf"); pot(668, "#a84e38", "leaf");
    // cactus
    rrect(696, 340, 32, 104, 15, "#4c9a5c");
    rrect(672, 372, 16, 44, 8, "#4c9a5c"); rrect(736, 360, 16, 52, 8, "#57a868");
    for (let i = 0; i < 14; i++) circ(rr(700, 724), rr(350, 436), 1.8, "#dff0d8");
    if (A(11)) flower(712, 334, 1.3, "#ff6b8a", "#ffd94d");
    poly([[684, 444], [740, 444], [730, 492], [694, 492]], "#8a5a8c");
    // watering can
    ell(640, 474, 30, 22, A(1) ? "#c94f6d" : "#3d8a9b");
    poly([[614, 462], [578, 438], [586, 428], [620, 450]], A(1) ? "#c94f6d" : "#3d8a9b");
    circ(582, 432, 9, A(1) ? "#a83d58" : "#2e6a78");
    g.strokeStyle = A(1) ? "#c94f6d" : "#3d8a9b"; g.lineWidth = 6;
    g.beginPath(); g.arc(668, 468, 17, -1.2, 1.2); g.stroke();
    // mushrooms
    const shroom = (x, y, s) => { rect(x - 5 * s, y, 10 * s, 16 * s, "#f2e4c4");
      g.fillStyle = "#e8452c"; g.beginPath(); g.arc(x, y, 16 * s, Math.PI, 0); g.fill();
      circ(x - 7 * s, y - 8 * s, 3 * s, "#fff"); circ(x + 6 * s, y - 11 * s, 2.4 * s, "#fff"); };
    shroom(404, 528, 1); if (!A(8)) shroom(430, 520, 1.25); shroom(458, 534, 0.8);
    // butterfly + bee
    const bf = A(2) ? "#4fb8e3" : "#ff9a3c";
    ell(456, 200, 17, 11, bf, -0.6); ell(484, 200, 17, 11, bf, 0.6);
    ell(458, 220, 13, 9, bf, 0.5); ell(482, 220, 13, 9, bf, -0.5);
    ell(470, 210, 4.4, 15, "#33302a");
    line(470, 196, 458, 182, "#33302a", 2); line(470, 196, 482, 182, "#33302a", 2);
    if (A(9)) {
      ell(600, 250, 13, 9, "#ffd94d"); rect(594, 242, 5, 16, "#33302a"); rect(604, 242, 5, 16, "#33302a");
      ell(596, 238, 10, 5.4, "rgba(255,255,255,0.85)", -0.5); ell(608, 238, 10, 5.4, "rgba(255,255,255,0.85)", 0.5);
      g.strokeStyle = "rgba(90,90,90,0.55)"; g.lineWidth = 1.8; g.setLineDash([4, 5]);
      g.beginPath(); g.moveTo(556, 282); g.quadraticCurveTo(580, 250, 592, 254); g.stroke(); g.setLineDash([]);
    }
    for (let i = 0; i < 18; i++) flower(rr(30, 770), rr(520, 586), rr(0.5, 0.85), pick(["#ff8fab", "#ffd94d", "#ffffff"]));
  });

/* ================= SCENES 5-8 ================= */
scene("night-market", "Night Market", "Steam, neon and paper moons", 505,
  [{x:400,y:104,r:34,label:"The great moon-lantern changes colour"},
   {x:130,y:330,r:34,label:"A stall awning changes colour"},
   {x:640,y:300,r:32,label:"The noodle sign glyph changes"},
   {x:250,y:470,r:30,label:"A stool is missing"},
   {x:655,y:322,r:34,label:"The steam swirl vanishes"},
   {x:716,y:452,r:30,label:"A lantern fish changes colour"},
   {x:96,y:150,r:30,label:"A paper crane appears"},
   {x:330,y:240,r:30,label:"A string lantern goes dark"},
   {x:580,y:150,r:30,label:"The banner stripe changes"},
   {x:180,y:540,r:30,label:"A crate of oranges changes fruit"},
   {x:452,y:330,r:30,label:"The cook's hat changes colour"},
   {x:742,y:180,r:30,label:"A window goes dark"}],
  A => {
    sky("#1a1436", "#3a2050", "#6e3050");
    stars(120, 240);
    moon(96, 72, 24, "#f7ead0", "#241a44");
    ridge(330, 70, "#2c1c46", 10);
    // backdrop buildings
    for (const [x, w, h, c] of [[0,150,300,"#33224e"],[620,180,330,"#2e1e48"],[150,110,240,"#3a2858"]]) {
      rect(x, 470 - h, w, h, c);
      windows(x + 16, 470 - h + 24, Math.floor(w / 42), Math.floor(h / 56), 42, 56, 20, 26, 0.66, "#ffd98a", "#1e1436");
    }
    if (A(11)) rect(732, 166, 20, 26, "#1e1436"); else { rrect(732, 166, 20, 26, 2, "#ffe9a8"); glow(742, 180, 28, "rgba(255,200,100,0.5)"); }
    // great moon lantern
    line(400, 0, 400, 58, "#140e2a", 3);
    glow(400, 104, 86, "rgba(255,190,90,0.5)");
    circ(400, 104, 46, A(0) ? "#7fe8d8" : "#ffb84d");
    circ(400, 104, 46, "rgba(255,255,255,0.10)");
    g.strokeStyle = "rgba(120,60,20,0.5)"; g.lineWidth = 2;
    for (const k of [-0.6, -0.3, 0.3, 0.6]) { g.beginPath(); g.ellipse(400, 104, Math.abs(46 * k), 46, 0, 0, 7); g.stroke(); }
    sign(382, 86, 36, 36, "rgba(0,0,0,0)", A(0) ? "夢" : "月", "#7a3418");
    rect(384, 52, 32, 9, "#5b3418"); rect(384, 148, 32, 9, "#5b3418");
    stringLights(30, 190, 386, 168, 40, 9, ["#ff6b8a", "#ffb347", "#4fe3c1"], 0.6);
    stringLights(414, 168, 780, 196, 40, 9, ["#ffd94d", "#ff8c42", "#b388ff"], 0.6);
    if (A(7)) { ell(330, 240, 13, 16, "#4a3a5e"); }
    else lantern(330, 240, 0.9, "#ff6b8a");
    line(330, 196, 330, 222, "#140e2a", 2.4);
    if (A(6)) { // paper crane
      poly([[96, 150], [70, 132], [92, 158]], "#f4ead8");
      poly([[96, 150], [124, 128], [104, 160]], "#e8dcc2");
      poly([[88, 158], [108, 158], [98, 168]], "#f4ead8");
      poly([[104, 152], [122, 146], [106, 160]], "#e8dcc2");
    }
    // banner
    rect(520, 116, 120, 66, "#8c2f39");
    rect(520, 116, 120, 10, "#6e2430");
    if (A(8)) rect(520, 148, 120, 12, "#4fe3c1"); else rect(520, 148, 120, 12, "#ffd94d");
    sign(562, 118, 36, 30, "rgba(0,0,0,0)", "市", "#ffe9c4");
    // stalls
    const stall = (x, awning, stripe) => {
      rect(x, 380, 190, 110, "#6e4a34");
      rect(x, 380, 190, 14, "#8a623f");
      for (let i = 0; i < 6; i++) poly([[x - 12 + i * 36, 330], [x + 24 + i * 36, 330], [x + 16 + i * 36, 384], [x - 4 + i * 36, 384]], i % 2 ? stripe : awning);
      rect(x - 12, 324, 214, 10, "#4a3220");
      line(x + 8, 334, x + 8, 490, "#4a3220", 6); line(x + 182, 334, x + 182, 490, "#4a3220", 6);
    };
    stall(40, A(1) ? "#2e8a9b" : "#c94f4f", "#f4ead8");
    stall(560, "#3d7a5c", "#f4ead8");
    sign(612, 268, 56, 52, "#f4ead8", A(2) ? "飯" : "麺", "#8c2f39");
    // goods on left stall
    for (let i = 0; i < 8; i++) circ(70 + i * 19, 368, 9, pick(["#ffb347", "#ff8c42", "#ffd94d"]));
    for (let i = 0; i < 6; i++) { rrect(76 + i * 26, 410, 20, 30, 4, pick(["#c94f6d", "#3d8a9b", "#e8b13c", "#7a5aa8"])); }
    // noodle stall: pot + steam + cook
    ell(655, 372, 40, 13, "#3a3f4a"); rect(618, 372, 74, 34, "#565e6e"); ell(655, 372, 34, 10, "#f2d8a8");
    if (!A(4)) {
      g.strokeStyle = "rgba(255,255,255,0.85)"; g.lineWidth = 4; g.lineCap = "round";
      for (const dx of [-18, 0, 18]) {
        g.beginPath(); g.moveTo(655 + dx, 356);
        g.bezierCurveTo(640 + dx, 332, 672 + dx, 318, 655 + dx, 292); g.stroke();
      }
    } else circ(520, 440, 4, "rgba(0,0,0,0)");
    // steam diff marker sits over the pot steam column; move anchor:
    circ(655, 318, 3, "rgba(255,255,255,0.0)");
    // cook between stalls
    circ(452, 352, 21, "#f2c49b");
    poly([[428, 338], [476, 338], [464, 312], [440, 312]], A(10) ? "#3d8a9b" : "#f8f4ea");
    rect(428, 334, 48, 9, A(10) ? "#2e6a78" : "#e0d8c4");
    circ(445, 350, 2.6, "#33302a"); circ(459, 350, 2.6, "#33302a");
    g.strokeStyle = "#a85a3c"; g.lineWidth = 2.4;
    g.beginPath(); g.arc(452, 358, 7, 0.2, Math.PI - 0.2); g.stroke();
    rrect(424, 374, 56, 66, 10, "#e8e0d0"); rect(424, 374, 56, 12, "#c94f4f");
    line(480, 392, 516, 420, "#f2c49b", 9); line(516, 420, 540, 404, "#8a623f", 4);
    // ground + stools + tables
    vgrad(0, 490, W, 110, "#3a2850", "#241838");
    for (let i = 0; i < 40; i++) { g.globalAlpha = rr(0.1, 0.35); ell(rng() * W, rr(500, 592), rr(16, 44), 4, "#ffb37a"); }
    g.globalAlpha = 1;
    const stool = x => { ell(x, 462, 21, 8, "#c94f4f"); rect(x - 4, 462, 8, 30, "#7a3a3a"); ell(x, 494, 15, 5, "#5e2c2c"); };
    stool(196); if (!A(3)) stool(250); stool(304);
    ell(250, 424, 52, 13, "#8a623f"); rect(244, 424, 12, 40, "#6e4a2c");
    ell(232, 416, 15, 6, "#f4ead8"); ell(268, 416, 15, 6, "#f4ead8");
    // fruit crate
    rect(140, 522, 84, 40, "#8a623f");
    for (let i = 0; i < 6; i++) circ(156 + (i % 3) * 26, 514 - Math.floor(i / 3) * 4, 12, A(9) ? "#b388ff" : "#ff9a3c");
    g.strokeStyle = "#6e4a2c"; g.lineWidth = 3; g.strokeRect(142, 524, 80, 36);
    // lantern fish stall right
    line(716, 396, 716, 420, "#140e2a", 2.4);
    const fish = (x, y, c) => {
      ell(x, y, 26, 15, c); poly([[x + 24, y], [x + 40, y - 12], [x + 40, y + 12]], c);
      circ(x - 14, y - 3, 3.4, "#1c1428"); glow(x, y, 34, "rgba(255,180,90,0.35)");
    };
    fish(716, 452, A(5) ? "#4fe3c1" : "#ff8c42");
    fish(660, 500, "#ff6b8a"); fish(748, 512, "#ffd94d");
    lantern(96, 452, 0.8, "#ffd94d"); lantern(500, 500, 0.7, "#ff6b8a");
  });

scene("lighthouse-cove", "Lighthouse Cove", "Gulls, foam and a turning light", 606,
  [{x:620,y:150,r:38,label:"The lighthouse lamp changes colour"},
   {x:620,y:300,r:34,label:"A lighthouse stripe changes colour"},
   {x:180,y:120,r:30,label:"An extra gull appears"},
   {x:330,y:470,r:34,label:"The rowboat changes colour"},
   {x:120,y:520,r:30,label:"A starfish vanishes"},
   {x:470,y:540,r:30,label:"A crab appears"},
   {x:252,y:356,r:32,label:"The cottage door changes colour"},
   {x:700,y:470,r:32,label:"A buoy changes colour"},
   {x:438,y:240,r:32,label:"The sailboat sail gains a stripe"},
   {x:96,y:340,r:30,label:"A pine loses its top"},
   {x:540,y:420,r:30,label:"A wave crest vanishes"},
   {x:300,y:80,r:32,label:"The sun gains a cloud"}],
  A => {
    sky("#a8d8e8", "#d8ecdc", "#f7ecc8");
    glow(300, 80, 80, "rgba(255,240,180,0.75)"); circ(300, 80, 32, "#fff3bc");
    if (A(11)) { ell(300, 84, 56, 17, "rgba(255,255,255,0.95)"); ell(268, 74, 34, 14, "#ffffff"); ell(334, 76, 36, 13, "#ffffff"); }
    clouds(4, "rgba(255,255,255,0.85)", 150);
    bird(120, 96, 1.1, "#3a5a6e"); bird(238, 140, 0.9, "#3a5a6e");
    if (A(2)) { bird(180, 120, 1.9, "#223c4e"); ell(180, 127, 14, 6.4, "#223c4e"); circ(193, 122, 5.4, "#223c4e"); }
    ridge(400, 60, "#8ab89a", 10);
    // sea
    vgrad(0, 392, W, 208, "#3d9ab8", "#1f6a8c");
    for (let i = 0; i < 46; i++) {
      const y = rr(404, 586), x = rng() * W;
      g.globalAlpha = rr(0.25, 0.7);
      g.strokeStyle = "#e8f8ff"; g.lineWidth = 2.4;
      g.beginPath(); g.arc(x, y, rr(10, 24), Math.PI * 1.08, Math.PI * 1.72); g.stroke();
    }
    g.globalAlpha = 1;
    if (!A(10)) {
      g.strokeStyle = "#ffffff"; g.lineWidth = 5; g.lineCap = "round";
      g.beginPath(); g.arc(540, 428, 30, Math.PI * 1.05, Math.PI * 1.8); g.stroke();
      g.beginPath(); g.arc(576, 434, 20, Math.PI * 1.05, Math.PI * 1.8); g.stroke();
    }
    // sailboat
    boat(420, 262, 1.15, "#8c4a3a", "#ffffff");
    if (A(8)) poly([[424, 232], [424, 256], [452, 256]], "#ff6b8a");
    // rocky point + lighthouse
    poly([[520, 470], [580, 380], [700, 380], [780, 470], [800, 600], [500, 600]], "#6e7a86");
    poly([[540, 470], [600, 396], [690, 396], [750, 470]], "#7e8a96");
    for (let i = 0; i < 26; i++) { g.globalAlpha = rr(0.2, 0.5); ell(rr(530, 780), rr(420, 580), rr(8, 26), rr(4, 9), "#59636e"); }
    g.globalAlpha = 1;
    // tower with stripes (clipped trapezoid)
    g.save();
    g.beginPath(); g.moveTo(588, 392); g.lineTo(600, 196); g.lineTo(640, 196); g.lineTo(652, 392); g.closePath(); g.clip();
    rect(584, 196, 72, 196, "#f4f0e6");
    rect(584, 232, 72, 34, "#c94f4f");
    rect(584, 300, 72, 34, A(1) ? "#2e8a9b" : "#c94f4f");
    rect(584, 362, 72, 30, "#c94f4f");
    g.restore();
    rect(594, 182, 52, 16, "#3a4450");
    for (let x = 598; x < 644; x += 9) line(x, 182, x, 168, "#3a4450", 3);
    rect(592, 164, 56, 7, "#3a4450");
    // lamp room
    rect(602, 124, 36, 42, "#2c3644");
    glow(620, 145, 54, A(0) ? "rgba(120,255,220,0.55)" : "rgba(255,220,130,0.6)");
    circ(620, 145, 14, A(0) ? "#8affdf" : "#ffe9a8");
    poly([[596, 124], [644, 124], [620, 96]], "#c94f4f");
    circ(620, 92, 5, "#3a4450");
    // light beams
    g.globalAlpha = 0.16;
    poly([[606, 145], [300, 90], [300, 190]], A(0) ? "#8affdf" : "#ffe9a8");
    poly([[634, 145], [800, 100], [800, 200]], A(0) ? "#8affdf" : "#ffe9a8");
    g.globalAlpha = 1;
    windows(612, 272, 1, 1, 10, 10, 15, 20, 1, "#ffe9a8", "#2c3644");
    // cottage
    rect(196, 300, 112, 84, "#f2e4c4"); roof(188, 302, 128, 40, "#8c5a44", "#6e4634");
    rrect(238, 330, 28, 54, 5, A(6) ? "#3d8a5c" : "#c94f4f");
    circ(260, 358, 3.4, "#e8b13c");
    windows(208, 322, 1, 1, 10, 10, 20, 24, 1, "#ffe9a8", "#5a4632");
    windows(276, 322, 1, 1, 10, 10, 20, 24, 1, "#ffe9a8", "#5a4632");
    rect(282, 246, 16, 30, "#9a8a7a");
    g.strokeStyle = "rgba(255,255,255,0.8)"; g.lineWidth = 3.4;
    g.beginPath(); g.moveTo(290, 242); g.bezierCurveTo(278, 222, 300, 210, 290, 190); g.stroke();
    // shore + pines
    poly([[0, 600], [0, 430], [200, 400], [360, 470], [420, 600]], "#e8d8ae");
    pine(150, 430, 1.15, "#3d7a52"); pine(196, 446, 0.9, "#35704a");
    if (A(9)) { pine(96, 400, 0.72, "#3d7a52"); rect(90, 318, 12, 26, "#6e8a6a"); }
    else pine(96, 400, 1.3, "#2e6a44");
    // rowboat on shore
    poly([[268, 470], [392, 470], [364, 502], [292, 502]], A(3) ? "#7a4e9b" : "#2e8a9b");
    rect(268, 460, 124, 12, A(3) ? "#5e3a7a" : "#1f6a78");
    line(300, 466, 262, 428, "#8a623f", 5); ell(258, 424, 12, 6, "#a87c4f", -0.7);
    // starfish + shells
    const starfish = (x, y, s, c) => {
      g.fillStyle = c; g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = i / 10 * Math.PI * 2 - Math.PI / 2, rad = (i % 2 ? 8 : 19) * s;
        const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
        i ? g.lineTo(px, py) : g.moveTo(px, py);
      }
      g.closePath(); g.fill(); circ(x, y, 3.4 * s, "rgba(255,255,255,0.6)");
    };
    if (!A(4)) starfish(120, 520, 1.15, "#ff8c42");
    starfish(210, 556, 0.85, "#ff6b8a");
    for (let i = 0; i < 10; i++) ell(rr(20, 400), rr(500, 590), rr(6, 12), rr(4, 7), pick(["#f7d8c8", "#e8c8d8", "#fff2dc"]));
    if (A(5)) {
      ell(470, 540, 20, 13, "#e8452c");
      circ(460, 524, 4.4, "#e8452c"); circ(480, 524, 4.4, "#e8452c");
      circ(460, 522, 2, "#1c1428"); circ(480, 522, 2, "#1c1428");
      circ(444, 532, 10, "#c93a24"); circ(496, 532, 10, "#c93a24");
      for (const dx of [-16, -6, 6, 16]) { line(470 + dx, 550, 470 + dx * 1.7, 562, "#c93a24", 3.4); }
    }
    // buoy
    poly([[686, 492], [714, 492], [706, 448], [694, 448]], A(7) ? "#ffd94d" : "#e8452c");
    rect(690, 466, 20, 10, "#ffffff"); circ(700, 442, 7, A(7) ? "#e8452c" : "#ffd94d");
    ell(700, 496, 30, 7, "rgba(255,255,255,0.55)");
  });

scene("snow-shrine", "Snow Shrine", "Vermilion gates in falling snow", 707,
  [{x:400,y:346,r:36,label:"The shrine bell changes colour"},
   {x:150,y:330,r:36,label:"A torii gate changes colour"},
   {x:640,y:420,r:30,label:"A snowman loses its scarf"},
   {x:250,y:480,r:30,label:"A stone lantern goes out"},
   {x:540,y:140,r:32,label:"The moon turns crescent"},
   {x:96,y:470,r:30,label:"A fox appears"},
   {x:700,y:250,r:32,label:"A pine gains snow fruit"},
   {x:330,y:120,r:30,label:"A crane flies by"},
   {x:400,y:522,r:36,label:"Footprints appear in the snow"},
   {x:580,y:330,r:30,label:"The offering box glyph changes"},
   {x:200,y:200,r:32,label:"A roof loses its snow cap"},
   {x:716,y:520,r:30,label:"A snow rabbit appears"}],
  A => {
    sky("#2c3a5e", "#5a6a96", "#a8b8d0");
    stars(90, 260, "#e8f0ff");
    moon(540, 140, 32, "#f2f4fa", A(4) ? "#46587e" : null);
    if (A(7)) { bird(330, 120, 1.7, "#e8ecf4"); line(306, 128, 282, 140, "#e8ecf4", 3.4); }
    ridge(420, 110, "#7a8ab0", 12);
    ridge(480, 70, "#98a8c4", 12);
    // shrine hall
    rect(300, 300, 200, 130, "#7a3a34");
    for (let x = 316; x < 500; x += 30) line(x, 300, x, 430, "rgba(40,16,14,0.4)", 3);
    poly([[272, 302], [528, 302], [470, 238], [330, 238]], "#3a3f52");
    poly([[272, 302], [528, 302], [512, 284], [288, 284]], "#eef2fa");
    rect(330, 230, 140, 12, "#2c3044");
    if (!A(10)) ell(200, 180, 4, 3, "rgba(0,0,0,0)");
    // bell under eaves
    line(400, 302, 400, 322, "#2c2418", 4);
    g.fillStyle = A(0) ? "#7fe8d8" : "#e8b13c";
    g.beginPath(); g.moveTo(378, 368); g.quadraticCurveTo(376, 322, 400, 320);
    g.quadraticCurveTo(424, 322, 422, 368); g.closePath(); g.fill();
    rect(374, 366, 52, 9, A(0) ? "#4fb8a8" : "#c8922c");
    circ(400, 346, 7, "rgba(90,60,20,0.55)");
    // shide streamers
    for (const x of [330, 470]) {
      line(x, 302, x, 330, "#e8dcc2", 3);
      poly([[x - 8, 330], [x + 8, 330], [x + 2, 352], [x - 12, 352]], "#ffffff");
      poly([[x - 8, 352], [x + 8, 352], [x + 2, 374], [x - 12, 374]], "#ffffff");
    }
    windows(322, 356, 1, 1, 10, 10, 30, 40, 1, "#ffd98a", "#3a2a28");
    windows(448, 356, 1, 1, 10, 10, 30, 40, 1, "#ffd98a", "#3a2a28");
    // offering box
    rect(548, 306, 64, 48, "#8a623f");
    for (let x = 556; x < 612; x += 12) line(x, 306, x, 354, "rgba(60,38,18,0.6)", 3);
    sign(564, 316, 32, 30, "rgba(0,0,0,0)", A(9) ? "願" : "賽", "#ffe9c4");
    rect(542, 298, 76, 10, "#6e4a2c");
    // torii gates receding
    const torii = (x, y, s, c) => {
      rect(x - 52 * s, y - 108 * s, 104 * s, 13 * s, c);
      poly([[x - 58 * s, y - 108 * s], [x + 58 * s, y - 108 * s], [x + 50 * s, y - 122 * s], [x - 50 * s, y - 122 * s]], c);
      rect(x - 40 * s, y - 82 * s, 80 * s, 9 * s, c);
      rect(x - 40 * s, y - 96 * s, 11 * s, 96 * s, c);
      rect(x + 29 * s, y - 96 * s, 11 * s, 96 * s, c);
      rect(x - 5 * s, y - 96 * s, 10 * s, 22 * s, c);
      ell(x - 34 * s, y + 2, 16 * s, 5 * s, "#eef2fa"); ell(x + 34 * s, y + 2, 16 * s, 5 * s, "#eef2fa");
    };
    torii(150, 452, 1.18, A(1) ? "#2e7d9b" : "#c93a2e");
    torii(268, 470, 0.82, "#c93a2e");
    // side building with snow roof (diff 10 anchor)
    rect(140, 210, 120, 86, "#6e4a44");
    poly([[128, 212], [272, 212], [236, 168], [164, 168]], "#3a3f52");
    if (!A(10)) poly([[128, 212], [272, 212], [258, 196], [142, 196]], "#eef2fa");
    windows(162, 234, 2, 1, 44, 10, 26, 34, 1, "#ffd98a", "#3a2a28");
    // pines with snow
    const snowPine = (x, y, s) => {
      pine(x, y, s, "#2e4a52", "#3a2c22");
      for (let i = 0; i < 3; i++) ell(x, y - 52 * s - i * 24 * s, (26 - i * 6) * s, 6 * s, "rgba(238,242,250,0.9)");
    };
    snowPine(700, 360, 1.5); snowPine(648, 392, 1.05); snowPine(64, 380, 1.2);
    for (let i = 0; i < 7; i++) { const fx = 700 + rr(-34, 34), fy = 250 + rr(-40, 46); if (A(6)) circ(fx, fy, 5, "#ff6b8a"); }
    // snow ground
    vgrad(0, 430, W, 170, "#e8eef8", "#c4d2e8");
    for (let i = 0; i < 22; i++) ell(rng() * W, rr(452, 592), rr(26, 70), rr(6, 13), "rgba(255,255,255,0.75)");
    // path
    poly([[356, 600], [444, 600], [424, 432], [376, 432]], "#d4deee");
    if (A(8)) for (let i = 0; i < 6; i++)
      ell(400 + (i % 2 ? 13 : -13), 470 + i * 21, 7, 11, "rgba(140,160,196,0.8)", i % 2 ? 0.2 : -0.2);
    // stone lanterns
    const slantern = (x, y, lit) => {
      rect(x - 9, y, 18, 40, "#8a94a8"); rect(x - 20, y - 34, 40, 34, "#98a2b8");
      if (lit) { rect(x - 11, y - 26, 22, 18, "#ffd98a"); glow(x, y - 17, 42, "rgba(255,200,100,0.55)"); }
      else rect(x - 11, y - 26, 22, 18, "#4a5468");
      poly([[x - 26, y - 34], [x + 26, y - 34], [x, y - 58]], "#7a8498");
      ell(x, y - 54, 15, 5, "#eef2fa"); circ(x, y - 62, 5.4, "#8a94a8");
    };
    slantern(250, 508, !A(3)); slantern(556, 508, true);
    // snowman
    circ(640, 486, 34, "#f4f8fd"); circ(640, 428, 24, "#f8fbfd");
    circ(632, 424, 3, "#2c3044"); circ(648, 424, 3, "#2c3044");
    poly([[640, 430], [640, 438], [662, 434]], "#ff8c42");
    circ(640, 474, 3.6, "#2c3044"); circ(640, 492, 3.6, "#2c3044");
    if (!A(2)) { rect(618, 444, 44, 11, "#c93a2e"); rect(650, 452, 13, 34, "#c93a2e"); }
    line(612, 478, 578, 452, "#6e4a2c", 4.4); line(668, 478, 700, 450, "#6e4a2c", 4.4);
    if (A(5)) { // fox
      ell(96, 478, 24, 14, "#e8843c"); circ(120, 464, 12, "#e8843c");
      poly([[112, 456], [116, 442], [122, 454]], "#e8843c");
      poly([[122, 454], [130, 442], [132, 456]], "#e8843c");
      ell(66, 470, 17, 9, "#e8843c", -0.5); ell(54, 462, 9, 6, "#ffffff", -0.5);
      circ(126, 462, 2.2, "#1c1428"); ell(120, 472, 8, 6, "#ffffff");
      rect(84, 488, 6, 14, "#c96a2c"); rect(106, 488, 6, 14, "#c96a2c");
    }
    if (A(11)) { // snow rabbit
      ell(716, 532, 20, 14, "#ffffff"); circ(734, 520, 11, "#ffffff");
      ell(730, 496, 5, 15, "#ffffff", -0.18); ell(742, 497, 5, 14, "#ffffff", 0.22);
      ell(730, 497, 2.4, 10, "#f7b8c8", -0.18);
      circ(738, 518, 2.2, "#1c1428"); circ(744, 524, 2.4, "#f28bab");
    }
    // falling snow
    for (let i = 0; i < 150; i++) { g.globalAlpha = rr(0.35, 0.95); circ(rng() * W, rng() * H, rr(1, 3.2), "#ffffff"); }
    g.globalAlpha = 1;
  });

scene("desert-caravan", "Desert Caravan", "Dunes, spice and a low sun", 808,
  [{x:640,y:110,r:38,label:"The sun changes colour"},
   {x:300,y:400,r:40,label:"A camel's blanket changes colour"},
   {x:520,y:388,r:36,label:"A camel loses its cargo"},
   {x:140,y:470,r:34,label:"The tent stripe changes"},
   {x:700,y:330,r:32,label:"A palm loses its dates"},
   {x:420,y:150,r:30,label:"A hawk appears"},
   {x:220,y:540,r:30,label:"A water jar changes colour"},
   {x:580,y:540,r:30,label:"A desert flower blooms"},
   {x:96,y:250,r:34,label:"A dune flag appears"},
   {x:460,y:300,r:30,label:"The oasis pool shrinks"},
   {x:340,y:210,r:32,label:"A distant tower window lights"},
   {x:744,y:500,r:30,label:"A lantern goes out"}],
  A => {
    sky("#f2b880", "#f7d8a8", "#fbe8c0");
    glow(640, 110, 110, A(0) ? "rgba(255,150,150,0.6)" : "rgba(255,210,130,0.75)");
    circ(640, 110, 42, A(0) ? "#ff8c7a" : "#ffd98a");
    clouds(3, "rgba(255,240,220,0.7)", 130);
    if (A(5)) bird(420, 150, 1.9, "#7a4e2c");
    // distant tower town
    for (const [x, w, h] of [[300, 54, 120], [362, 44, 92], [256, 40, 78]]) {
      rect(x, 330 - h, w, h, "#d8a878");
      poly([[x - 4, 330 - h], [x + w + 4, 330 - h], [x + w / 2, 330 - h - 26]], "#b8805a");
    }
    windows(268, 272, 1, 2, 10, 30, 14, 18, 0.4, "#7a4e2c", "#a87c50");
    if (A(10)) { rrect(332, 196, 16, 22, 3, "#ffe9a8"); glow(340, 207, 30, "rgba(255,210,120,0.65)"); }
    else rrect(332, 196, 16, 22, 3, "#a87c50");
    // dunes
    const dune = (y, amp, c) => {
      g.fillStyle = c; g.beginPath(); g.moveTo(0, H);
      for (let x = 0; x <= W; x += 40) g.lineTo(x, y - Math.sin(x / 190 + y) * amp - Math.sin(x / 67) * amp * 0.22);
      g.lineTo(W, H); g.closePath(); g.fill();
    };
    dune(360, 44, "#eec088"); dune(440, 40, "#e8b878"); dune(530, 34, "#dfa862");
    for (let i = 0; i < 30; i++) {
      g.globalAlpha = rr(0.15, 0.4); g.strokeStyle = "#c89250"; g.lineWidth = 2;
      const x = rng() * W, y = rr(430, 590);
      g.beginPath(); g.arc(x, y, rr(16, 40), Math.PI * 1.1, Math.PI * 1.6); g.stroke();
    }
    g.globalAlpha = 1;
    if (A(8)) {
      line(96, 300, 96, 226, "#7a4e2c", 4);
      poly([[96, 228], [96, 252], [132, 240]], "#c94f4f");
      ell(96, 302, 26, 7, "#d8a868");
    }
    // oasis
    ell(460, 300, A(9) ? 34 : 58, A(9) ? 10 : 16, "#4fb8c9");
    ell(460, 296, A(9) ? 24 : 42, A(9) ? 7 : 11, "#8adce8");
    const palm = (x, y, s, dates) => {
      g.strokeStyle = "#8a623f"; g.lineWidth = 9 * s; g.lineCap = "round";
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 10 * s, y - 70 * s, x + 26 * s, y - 118 * s); g.stroke();
      for (let i = 0; i < 7; i++) {
        const a = -0.25 - i * 0.42;
        g.strokeStyle = "#4c9a5c"; g.lineWidth = 5 * s;
        g.beginPath(); g.moveTo(x + 26 * s, y - 118 * s);
        g.quadraticCurveTo(x + 26 * s + Math.cos(a) * 52 * s, y - 118 * s + Math.sin(a) * 40 * s - 16 * s,
          x + 26 * s + Math.cos(a) * 84 * s, y - 118 * s + Math.sin(a) * 40 * s + 26 * s);
        g.stroke();
      }
      for (let i = 0; i < 8; i++) { const dx = x + 26 * s + rr(-14, 14) * s, dy = y - 104 * s + rr(0, 16) * s; if (dates) circ(dx, dy, 4.4 * s, "#e8843c"); }
    };
    palm(700, 448, 1.05, !A(4)); palm(404, 330, 0.72, true); palm(96, 420, 0.85, true);
    // tent
    poly([[52, 500], [228, 500], [140, 396]], "#a85a44");
    poly([[96, 500], [184, 500], [140, 396]], A(3) ? "#2e8a9b" : "#c9764f");
    poly([[118, 500], [162, 500], [140, 442]], "#4a2c20");
    line(140, 396, 140, 372, "#7a4e2c", 4);
    poly([[140, 372], [140, 390], [168, 381]], "#ffd94d");
    for (const x of [64, 216]) { line(x, 492, x - 18, 524, "#7a4e2c", 2.4); }
    // camels
    const camel = (x, y, s, blanket, cargo) => {
      ell(x, y, 52 * s, 27 * s, "#c89868");
      ell(x - 14 * s, y - 28 * s, 21 * s, 17 * s, "#c89868");
      ell(x + 20 * s, y - 28 * s, 21 * s, 17 * s, "#c89868");
      g.strokeStyle = "#c89868"; g.lineWidth = 15 * s; g.lineCap = "round";
      g.beginPath(); g.moveTo(x + 44 * s, y - 12 * s);
      g.quadraticCurveTo(x + 66 * s, y - 44 * s, x + 74 * s, y - 66 * s); g.stroke();
      ell(x + 82 * s, y - 68 * s, 15 * s, 9 * s, "#c89868", 0.25);
      poly([[x + 68 * s, y - 76 * s], [x + 72 * s, y - 88 * s], [x + 78 * s, y - 75 * s]], "#b88858");
      circ(x + 84 * s, y - 71 * s, 2.4 * s, "#3a2810");
      for (const dx of [-38, -22, 26, 42]) {
        rect(x + (dx - 5) * s, y + 16 * s, 10 * s, 52 * s, "#b88858");
        ell(x + dx * s, y + 70 * s, 9 * s, 4.6 * s, "#a87848");
      }
      g.strokeStyle = "#b88858"; g.lineWidth = 5 * s;
      g.beginPath(); g.moveTo(x - 50 * s, y - 8 * s);
      g.quadraticCurveTo(x - 62 * s, y + 18 * s, x - 56 * s, y + 38 * s); g.stroke();
      rrect(x - 30 * s, y - 44 * s, 60 * s, 30 * s, 6 * s, blanket);
      rect(x - 30 * s, y - 30 * s, 60 * s, 6 * s, "#ffd94d");
      if (cargo) {
        rrect(x - 24 * s, y - 74 * s, 22 * s, 30 * s, 5 * s, "#8a623f");
        rrect(x + 4 * s, y - 70 * s, 20 * s, 26 * s, 5 * s, "#a87c4f");
        circ(x - 13 * s, y - 78 * s, 8 * s, "#c94f6d");
      }
    };
    camel(300, 400, 1.05, A(1) ? "#2e8a9b" : "#c94f6d", true);
    camel(520, 430, 0.92, "#7a5aa8", !A(2));
    // jars, lantern, flower
    const jar = (x, y, c) => {
      ell(x, y, 19, 24, c); rect(x - 9, y - 34, 18, 14, c); ell(x, y - 34, 12, 4.4, "#5a4028");
      g.strokeStyle = "rgba(255,255,255,0.5)"; g.lineWidth = 3;
      g.beginPath(); g.arc(x, y + 2, 14, 0.3, Math.PI - 0.3); g.stroke();
    };
    jar(220, 540, A(6) ? "#3d8a5c" : "#b0563a"); jar(262, 552, "#a84e38");
    line(744, 452, 744, 488, "#7a4e2c", 4);
    lantern(744, 500, 0.78, "#ffb347", !A(11));
    if (A(11)) ell(744, 500, 12, 15, "#8a7a68");
    if (A(7)) {
      line(580, 566, 580, 540, "#4c8a4c", 3.4);
      flower(580, 534, 1.5, "#ff6b8a", "#ffd94d");
      ell(568, 556, 10, 5, "#5ea85e", -0.5);
    }
    for (let i = 0; i < 16; i++) { // dry tufts
      const x = rng() * W, y = rr(500, 592);
      line(x, y, x - 6, y - 13, "#b8924c", 2); line(x, y, x + 6, y - 15, "#c8a258", 2); line(x, y, x, y - 17, "#b8924c", 2);
    }
  });

/* ================= SCENES 9-12 ================= */
scene("coral-reef", "Coral Reef", "A garden under blue glass", 909,
  [{x:200,y:220,r:36,label:"A clownfish changes colour"},
   {x:600,y:180,r:38,label:"The turtle loses a flipper spot"},
   {x:120,y:460,r:34,label:"A coral branch changes colour"},
   {x:700,y:470,r:32,label:"A treasure chest opens"},
   {x:400,y:120,r:30,label:"A bubble ring appears"},
   {x:470,y:340,r:32,label:"A seahorse changes colour"},
   {x:300,y:520,r:30,label:"An anemone closes"},
   {x:560,y:520,r:30,label:"A starfish changes colour"},
   {x:96,y:140,r:32,label:"A jellyfish appears"},
   {x:660,y:320,r:30,label:"A shell pearl appears"},
   {x:350,y:300,r:30,label:"A small fish school loses one"},
   {x:500,y:90,r:34,label:"The sun rays shift"}],
  A => {
    sky("#7fd4e8", "#3d9ec9", "#1c5a8c");
    // light rays
    g.globalAlpha = A(11) ? 0.30 : 0.15; g.fillStyle = "#ffffff";
    const shift = A(11) ? 110 : 0;
    for (let i = 0; i < 5; i++)
      poly([[120 + i * 150 + shift, 0], [180 + i * 150 + shift, 0], [90 + i * 150 + shift, 600], [10 + i * 150 + shift, 600]], "#ffffff");
    g.globalAlpha = 1;
    ridge(520, 60, "#2c7aa8", 12);
    // sand
    vgrad(0, 500, W, 100, "#e8d8a8", "#cbb27e");
    for (let i = 0; i < 40; i++) ell(rng() * W, rr(520, 592), rr(10, 30), 4, "rgba(255,244,210,0.6)");
    // corals
    const branchCoral = (x, y, s, c) => {
      g.strokeStyle = c; g.lineCap = "round";
      const branch = (bx, by, ang, len, wdt, depth) => {
        if (!depth) { circ(bx, by, wdt * 0.8, c); return; }
        const nx = bx + Math.cos(ang) * len, ny = by + Math.sin(ang) * len;
        g.lineWidth = wdt; g.beginPath(); g.moveTo(bx, by); g.lineTo(nx, ny); g.stroke();
        branch(nx, ny, ang - 0.42, len * 0.74, wdt * 0.72, depth - 1);
        branch(nx, ny, ang + 0.38, len * 0.74, wdt * 0.72, depth - 1);
      };
      branch(x, y, -Math.PI / 2, 42 * s, 11 * s, 4);
    };
    branchCoral(120, 540, 1.15, A(2) ? "#4fb8e3" : "#ff7a9c");
    branchCoral(726, 548, 0.95, "#ff9a5c");
    branchCoral(250, 556, 0.8, "#c98ae8");
    const fanCoral = (x, y, s, c) => {
      g.fillStyle = c; g.beginPath(); g.moveTo(x, y);
      g.arc(x, y, 52 * s, Math.PI * 1.12, Math.PI * 1.88); g.closePath(); g.fill();
      g.strokeStyle = "rgba(255,255,255,0.45)"; g.lineWidth = 1.6;
      for (let i = 0; i < 7; i++) {
        const a = Math.PI * (1.16 + i * 0.11);
        line(x, y, x + Math.cos(a) * 52 * s, y + Math.sin(a) * 52 * s, "rgba(255,255,255,0.4)", 1.6);
      }
    };
    fanCoral(420, 552, 1, "#b388e8"); fanCoral(610, 560, 0.8, "#ff8fab");
    // anemone
    ell(300, 540, 34, 16, "#8a5aa8");
    if (A(6)) { ell(300, 522, 20, 14, "#a87ac0"); }
    for (let i = 0; i < 16; i++) {
      const a = rr(-1.2, 1.2), tipY = 494 + rng() * 12;
      if (A(6)) continue;
      g.strokeStyle = "#c98ae8"; g.lineWidth = 4; g.lineCap = "round";
      g.beginPath(); g.moveTo(300 + Math.sin(a) * 22, 534);
      g.quadraticCurveTo(300 + Math.sin(a) * 34, 508, 300 + Math.sin(a) * 40, tipY); g.stroke();
      circ(300 + Math.sin(a) * 40, 494, 3.4, "#e8c8ff");
    }
    // seaweed
    for (const x of [56, 180, 520, 768]) {
      g.strokeStyle = "#2e8a6b"; g.lineWidth = 7; g.lineCap = "round";
      g.beginPath(); g.moveTo(x, 560);
      g.bezierCurveTo(x - 22, 500, x + 24, 452, x - 6, 396); g.stroke();
      g.strokeStyle = "#3da87e"; g.lineWidth = 4.6;
      g.beginPath(); g.moveTo(x + 16, 560);
      g.bezierCurveTo(x + 34, 514, x - 4, 474, x + 14, 428); g.stroke();
    }
    // fish
    const fish = (x, y, s, body, stripe, dir) => {
      const d = dir || 1;
      ell(x, y, 26 * s, 15 * s, body);
      poly([[x - 24 * s * d, y], [x - 40 * s * d, y - 13 * s], [x - 40 * s * d, y + 13 * s]], body);
      if (stripe) { ell(x + 4 * s * d, y, 7 * s, 14 * s, stripe); ell(x - 13 * s * d, y, 5 * s, 12 * s, stripe); }
      circ(x + 15 * s * d, y - 4 * s, 3.2 * s, "#14304a");
      poly([[x - 2 * s, y - 13 * s], [x + 10 * s, y - 13 * s], [x + 4 * s, y - 22 * s]], body);
    };
    fish(200, 220, 1.25, A(0) ? "#4fb8e3" : "#ff8c42", "#ffffff", 1);
    fish(268, 262, 0.85, "#ff8c42", "#ffffff", 1);
    fish(150, 300, 0.7, "#ffd94d", null, 1);
    // school (diff 10: one missing)
    const school = [[320, 282], [356, 300], [322, 322], [388, 282], [382, 322], [350, 340]];
    school.forEach(([x, y], i) => { if (A(10) && i === 1) return; fish(x, y, 0.52, "#8adce8", null, 1); });
    fish(120, 380, 0.9, "#ff6b8a", "#ffd9e2", 1);
    fish(740, 240, 0.8, "#b388e8", null, -1);
    // turtle
    ell(600, 190, 58, 36, "#5ea87e");
    ell(600, 184, 46, 28, "#7ac294");
    for (const [dx, dy] of [[-26, -8], [0, -14], [26, -8], [-14, 8], [14, 8]])
      ell(600 + dx, 184 + dy, 13, 10, "#4c8a64");
    circ(664, 178, 15, "#7ac294"); circ(670, 174, 3, "#14304a");
    ell(668, 186, 7, 4, "#a8d8b8");
    ell(552, 222, 20, 10, "#5ea87e", 0.7); ell(648, 224, 20, 10, "#5ea87e", -0.7);
    if (!A(1)) { circ(576, 176, 9.5, "#24402e"); circ(624, 196, 8, "#24402e"); }
    // seahorse
    g.strokeStyle = A(5) ? "#ff6b8a" : "#ffc93c"; g.lineWidth = 13; g.lineCap = "round";
    g.beginPath(); g.moveTo(470, 306);
    g.bezierCurveTo(448, 330, 492, 348, 472, 376);
    g.bezierCurveTo(458, 394, 478, 404, 488, 392); g.stroke();
    ell(476, 300, 15, 11, A(5) ? "#ff6b8a" : "#ffc93c", 0.4);
    poly([[488, 296], [506, 302], [488, 308]], A(5) ? "#ff6b8a" : "#ffc93c");
    circ(478, 296, 2.8, "#14304a");
    for (let i = 0; i < 4; i++) poly([[458 + i * 3, 322 + i * 14], [444 + i * 3, 330 + i * 14], [460 + i * 3, 336 + i * 14]], A(5) ? "#e04f72" : "#e8a81c");
    // jellyfish
    if (A(8)) {
      g.fillStyle = "rgba(247,184,216,0.85)";
      g.beginPath(); g.arc(96, 132, 30, Math.PI, 0); g.fill();
      ell(96, 132, 30, 8, "rgba(240,150,200,0.9)");
      g.strokeStyle = "rgba(247,184,216,0.8)"; g.lineWidth = 3.4;
      for (const dx of [-20, -8, 4, 16]) {
        g.beginPath(); g.moveTo(96 + dx, 138);
        g.bezierCurveTo(88 + dx, 162, 106 + dx, 176, 96 + dx, 200); g.stroke();
      }
      circ(86, 118, 3, "#8a3a62"); circ(106, 118, 3, "#8a3a62");
    }
    // bubbles
    for (let i = 0; i < 26; i++) {
      const x = rng() * W, y = rng() * 480, r = rr(2.4, 7);
      g.strokeStyle = "rgba(255,255,255,0.75)"; g.lineWidth = 1.6;
      g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke();
      circ(x - r * 0.35, y - r * 0.35, r * 0.28, "rgba(255,255,255,0.9)");
    }
    if (A(4)) for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2;
      g.strokeStyle = "rgba(255,255,255,0.95)"; g.lineWidth = 2.2;
      g.beginPath(); g.arc(400 + Math.cos(a) * 30, 120 + Math.sin(a) * 30, 7.5, 0, 7); g.stroke();
    }
    // chest
    rect(656, 462, 88, 52, "#7a4e2c");
    if (!A(3)) for (let i = 0; i < 12; i++) { rng(); rng(); rr(4, 7); }
    if (A(3)) {
      g.save(); g.translate(656, 462); g.rotate(-0.85);
      rrect(0, -26, 88, 28, 12, "#8a5a34"); g.restore();
      glow(700, 458, 46, "rgba(255,220,120,0.75)");
      for (let i = 0; i < 12; i++) { const cx = 664 + rng() * 72, cy = 452 + rng() * 12, cr = rr(4, 7); circ(cx, cy, cr, "#ffd94d"); }
      circ(684, 448, 5, "#ff6b8a"); circ(716, 446, 5, "#4fe3c1");
    } else {
      rrect(656, 436, 88, 30, 13, "#8a5a34");
      rect(656, 458, 88, 8, "#5e3a20");
    }
    rect(692, 452, 16, 22, "#e8b13c"); circ(700, 462, 4, "#7a4e2c");
    for (const x of [664, 728]) rect(x, 436, 9, 78, "#5e3a20");
    // shell with pearl
    ell(660, 336, 30, 13, "#f2c8d8");
    g.fillStyle = "#e8a8c0"; g.beginPath(); g.arc(660, 334, 30, Math.PI, 0); g.fill();
    for (let i = 0; i < 5; i++) line(660, 334, 636 + i * 12, 312, "rgba(180,110,150,0.7)", 2.2);
    if (A(9)) { glow(660, 326, 26, "rgba(255,255,255,0.8)"); circ(660, 326, 9, "#ffffff"); circ(656, 322, 3, "#ffe9f4"); }
    // starfish
    const sf = (x, y, s, c) => {
      g.fillStyle = c; g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = i / 10 * Math.PI * 2 - Math.PI / 2, rad = (i % 2 ? 9 : 21) * s;
        const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
        i ? g.lineTo(px, py) : g.moveTo(px, py);
      }
      g.closePath(); g.fill();
      for (let i = 0; i < 6; i++) circ(x + rr(-10, 10) * s, y + rr(-10, 10) * s, 2 * s, "rgba(255,255,255,0.75)");
    };
    sf(560, 520, 1.1, A(7) ? "#4fb8e3" : "#ff9a5c");
    sf(96, 560, 0.8, "#ff6b8a");
  });

scene("clocktower", "The Clocktower", "Bells over a storybook town", 111,
  [{x:400,y:190,r:44,label:"The clock hands move"},
   {x:400,y:96,r:34,label:"The weathervane turns"},
   {x:150,y:420,r:34,label:"A shop awning changes colour"},
   {x:640,y:400,r:32,label:"A window goes dark"},
   {x:250,y:520,r:30,label:"A bicycle wheel changes colour"},
   {x:560,y:520,r:30,label:"A cat sits on the fountain"},
   {x:96,y:180,r:32,label:"A balloon appears"},
   {x:700,y:150,r:32,label:"The moon turns crescent"},
   {x:400,y:342,r:30,label:"A bell window lights up"},
   {x:480,y:440,r:30,label:"A market umbrella changes colour"},
   {x:186,y:232,r:34,label:"A chimney smoke ring appears"},
   {x:620,y:540,r:30,label:"A flower cart loses a bloom"}],
  A => {
    sky("#3a3a6e", "#7a5a8c", "#e8a878");
    stars(70, 220);
    moon(700, 150, 30, "#f7ead0", A(7) ? "#5a4a7e" : null);
    clouds(3, "rgba(90,70,120,0.55)", 140);
    if (A(6)) {
      ell(96, 172, 26, 32, "#ff6b8a"); ell(88, 160, 9, 13, "rgba(255,255,255,0.5)");
      poly([[90, 202], [102, 202], [96, 212]], "#c94f6d");
      g.strokeStyle = "#e8dcc2"; g.lineWidth = 1.8;
      g.beginPath(); g.moveTo(96, 212); g.quadraticCurveTo(84, 236, 96, 258); g.stroke();
    }
    ridge(430, 70, "#4a3a68", 10);
    // side buildings
    const building = (x, y, w, h, c, roofC) => {
      rect(x, y, w, h, c); roof(x, y, w, 40, roofC, roofC);
      windows(x + 16, y + 26, Math.max(1, Math.floor(w / 46)), Math.floor(h / 62), 46, 62, 22, 30, 0.72, "#ffd98a", "#2c2448");
    };
    building(24, 330, 150, 190, "#6e4a68", "#3a2c52");
    building(196, 366, 118, 154, "#7a5468", "#453058");
    building(500, 356, 124, 164, "#65507a", "#382c54");
    building(640, 318, 146, 202, "#75506a", "#3a2c52");
    if (A(3)) rect(629, 385, 22, 30, "#2c2448"); else { rrect(629, 385, 22, 30, 2, "#ffe9a8"); glow(640, 400, 30, "rgba(255,200,100,0.5)"); }
    // chimney smoke
    rect(168, 268, 18, 34, "#8a6a72");
    if (A(10)) {
      g.strokeStyle = "rgba(240,236,248,0.9)"; g.lineWidth = 4;
      g.beginPath(); g.arc(180, 300 - 58, 13, 0, 7); g.stroke();
      g.beginPath(); g.arc(196, 214, 17, 0, 7); g.stroke();
    } else {
      g.strokeStyle = "rgba(240,236,248,0.55)"; g.lineWidth = 4; g.lineCap = "round";
      g.beginPath(); g.moveTo(177, 262); g.bezierCurveTo(164, 240, 190, 228, 178, 204); g.stroke();
    }
    // clocktower
    rect(344, 240, 112, 290, "#8a6a7e");
    for (let y = 268; y < 530; y += 30) line(344, y, 456, y, "rgba(50,32,52,0.35)", 2);
    rect(336, 232, 128, 14, "#6e5468");
    poly([[330, 234], [470, 234], [400, 128]], "#3a3f66");
    poly([[330, 234], [470, 234], [456, 216], [344, 216]], "#4a4f7e");
    // weathervane
    line(400, 128, 400, 76, "#e8b13c", 3.4);
    const dir = A(1) ? -1 : 1;
    poly([[400, 88], [400 + 38 * dir, 96], [400, 104]], "#e8b13c");
    poly([[400, 88], [400 - 26 * dir, 96], [400, 104]], "#c8922c");
    circ(400, 74, 6, "#e8b13c");
    // clock face
    glow(400, 190, 74, "rgba(255,220,150,0.4)");
    circ(400, 190, 52, "#f7ead0");
    g.strokeStyle = "#5a4632"; g.lineWidth = 6;
    g.beginPath(); g.arc(400, 190, 52, 0, 7); g.stroke();
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2;
      line(400 + Math.cos(a) * 42, 190 + Math.sin(a) * 42, 400 + Math.cos(a) * 48, 190 + Math.sin(a) * 48, "#5a4632", 3.4);
    }
    const ha = A(0) ? -0.5 : -2.2, ma = A(0) ? 1.9 : 0.35;
    line(400, 190, 400 + Math.cos(ha) * 28, 190 + Math.sin(ha) * 28, "#33302a", 6);
    line(400, 190, 400 + Math.cos(ma) * 40, 190 + Math.sin(ma) * 40, "#33302a", 4);
    circ(400, 190, 5.4, "#c94f4f");
    // bell window
    g.fillStyle = "#2c2448"; g.beginPath();
    g.moveTo(378, 372); g.lineTo(378, 330); g.quadraticCurveTo(400, 306, 422, 330); g.lineTo(422, 372); g.closePath(); g.fill();
    if (A(8)) { glow(400, 342, 40, "rgba(255,210,120,0.65)"); }
    g.fillStyle = A(8) ? "#ffe9a8" : "#e8b13c";
    g.beginPath(); g.moveTo(386, 362); g.quadraticCurveTo(386, 330, 400, 328);
    g.quadraticCurveTo(414, 330, 414, 362); g.closePath(); g.fill();
    rect(383, 360, 34, 7, "#c8922c");
    // tower door + lanterns
    rrect(376, 452, 48, 78, 20, "#4a3226");
    circ(414, 492, 4, "#e8b13c");
    lantern(352, 452, 0.66, "#ffb347"); lantern(448, 452, 0.66, "#ffb347");
    // plaza
    vgrad(0, 520, W, 80, "#5a4a72", "#3e3358");
    for (let i = 0; i < 26; i++) ell(rng() * W, rr(532, 592), rr(20, 48), 5, "rgba(255,220,180,0.14)");
    // shop awning
    for (let i = 0; i < 5; i++)
      poly([[66 + i * 34, 404], [100 + i * 34, 404], [94 + i * 34, 440], [72 + i * 34, 440]],
        i % 2 ? "#f4ead8" : (A(2) ? "#2e8a9b" : "#c94f4f"));
    rect(84, 444, 116, 66, "#3a2c4e");
    windows(96, 456, 2, 1, 48, 10, 34, 42, 1, "#ffe9b8", "#3a2c4e");
    // market umbrella
    line(480, 540, 480, 452, "#5a4632", 5);
    poly([[408, 456], [552, 456], [480, 398]], A(9) ? "#7a5aa8" : "#3d9a7a");
    poly([[444, 456], [516, 456], [480, 398]], A(9) ? "#9678c4" : "#57b894");
    rect(436, 496, 88, 40, "#7a5a3c");
    for (let i = 0; i < 7; i++) circ(448 + i * 11, 490, 8, pick(["#ffb347", "#ff6b8a", "#ffd94d", "#8ac86a"]));
    // bicycle
    const wheel = (x, c) => {
      g.strokeStyle = c; g.lineWidth = 4.4;
      g.beginPath(); g.arc(x, 540, 23, 0, 7); g.stroke();
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4; line(x - Math.cos(a) * 22, 540 - Math.sin(a) * 22, x + Math.cos(a) * 22, 540 + Math.sin(a) * 22, "rgba(220,220,230,0.7)", 1.8); }
    };
    wheel(214, "#33302a"); wheel(286, A(4) ? "#e8452c" : "#33302a");
    line(214, 540, 248, 500, "#c94f4f", 4.4); line(248, 500, 286, 540, "#c94f4f", 4.4);
    line(248, 500, 240, 540, "#c94f4f", 4.4); line(214, 540, 240, 540, "#c94f4f", 4);
    line(236, 494, 258, 494, "#33302a", 5); line(286, 540, 280, 498, "#c94f4f", 4.4);
    line(268, 494, 292, 490, "#33302a", 4.4);
    rrect(286, 500, 30, 22, 4, "#a87c4f"); flower(296, 496, 0.8, "#ff8fab"); flower(308, 498, 0.7, "#ffd94d");
    // fountain + cat
    ell(560, 552, 56, 15, "#7a8aa8"); ell(560, 546, 46, 11, "#bfe8f4");
    rect(552, 504, 16, 44, "#8a9ab8"); ell(560, 504, 26, 8, "#7a8aa8");
    g.strokeStyle = "rgba(190,235,250,0.9)"; g.lineWidth = 2.8;
    for (const dx of [-22, 0, 22]) {
      g.beginPath(); g.moveTo(560, 492);
      g.quadraticCurveTo(560 + dx * 1.3, 474, 560 + dx * 1.8, 504); g.stroke();
    }
    if (A(5)) cat(560, 520, 0.95, "#33302a");
    // flower cart
    rect(576, 536, 92, 34, "#8a623f");
    circ(596, 578, 13, "#5a4028"); circ(648, 578, 13, "#5a4028");
    circ(596, 578, 5, "#c8a86a"); circ(648, 578, 5, "#c8a86a");
    const blooms = [[592, 524, "#ff6b8a"], [620, 516, "#ffd94d"], [648, 524, "#b388ff"], [606, 532, "#ff9a5c"], [636, 532, "#ffffff"]];
    blooms.forEach(([x, y, c], i) => { if (A(11) && i === 1) return; circ(x, y + 6, 11, "#5ea85e"); flower(x, y, 1.05, c); });
    stringLights(30, 270, 330, 252, 34, 8, ["#ffb347", "#ff6b8a", "#ffd94d"], 0.55);
    stringLights(470, 252, 786, 276, 34, 8, ["#ffd94d", "#4fe3c1", "#ffb347"], 0.55);
  });

scene("autumn-library", "Autumn Library", "Amber light and falling leaves", 212,
  [{x:400,y:170,r:38,label:"The round window changes colour"},
   {x:140,y:300,r:34,label:"A book spine changes colour"},
   {x:660,y:300,r:34,label:"The ladder moves"},
   {x:250,y:470,r:32,label:"The armchair cushion changes"},
   {x:560,y:460,r:32,label:"The cat on the rug vanishes"},
   {x:96,y:120,r:30,label:"A leaf wreath appears"},
   {x:700,y:130,r:32,label:"The wall clock hands move"},
   {x:330,y:472,r:32,label:"A teacup steams"},
   {x:480,y:250,r:30,label:"A candle lights"},
   {x:180,y:512,r:32,label:"A stack of books grows"},
   {x:610,y:540,r:30,label:"The fireplace flame changes"},
   {x:400,y:330,r:32,label:"The globe turns"}],
  A => {
    vgrad(0, 0, W, H, "#4a2e3a", "#33202c");
    // wall panels
    for (let x = 0; x < W; x += 100) line(x, 0, x, 470, "rgba(20,10,16,0.35)", 3);
    rect(0, 462, W, 10, "#5a3a2c");
    vgrad(0, 472, W, 128, "#6e4630", "#4c2e20");
    for (let x = 0; x < W; x += 86) line(x, 472, x - 30, 600, "rgba(30,16,10,0.4)", 2.4);
    // rug
    ell(430, 548, 250, 42, "#8c3a44"); ell(430, 548, 214, 33, "#a84a54"); ell(430, 548, 150, 22, "#c9764f");
    // round window with autumn view
    glow(400, 170, 110, "rgba(255,190,110,0.45)");
    circ(400, 170, 78, A(0) ? "#7fb8d8" : "#f7b86a");
    circ(400, 170, 78, "rgba(255,255,255,0.08)");
    g.save(); g.beginPath(); g.arc(400, 170, 78, 0, 7); g.clip();
    circ(452, 122, 22, A(0) ? "#eef4fa" : "#fff0bc");
    ridge(252, 34, A(0) ? "#5a7a96" : "#a85a44", 8);
    roundTree(352, 252, 0.9, A(0) ? "#7a9a7e" : "#e8843c", A(0) ? null : "#c94f2e");
    roundTree(452, 258, 0.75, A(0) ? "#8aa88e" : "#d86a3c", null);
    g.restore();
    g.strokeStyle = "#5a3a2c"; g.lineWidth = 9;
    g.beginPath(); g.arc(400, 170, 78, 0, 7); g.stroke();
    line(322, 170, 478, 170, "#5a3a2c", 5); line(400, 92, 400, 248, "#5a3a2c", 5);
    // bookshelves
    const shelf = (x, w) => {
      rect(x, 110, w, 356, "#5a3a2c");
      rect(x + 8, 118, w - 16, 340, "#3e281e");
      const palette = ["#c94f4f", "#3d8a9b", "#e8b13c", "#5e8a4c", "#7a5aa8", "#c9764f", "#4a6a9b", "#a84a6e"];
      for (let row = 0; row < 4; row++) {
        const yBase = 196 + row * 86;
        let bx = x + 14;
        while (bx < x + w - 30) {
          const bw = rr(13, 22), bh = rr(52, 70);
          rrect(bx, yBase - bh, bw, bh, 2, pick(palette));
          rect(bx + 2, yBase - bh + 8, bw - 4, 3, "rgba(255,240,210,0.65)");
          bx += bw + rr(1.5, 5);
          if (rng() < 0.12) bx += 16;
        }
        rect(x + 8, yBase, w - 16, 8, "#6e4630");
      }
    };
    shelf(28, 210); shelf(562, 210);
    // the changing spine (drawn over shelf row 2)
    rrect(132, 232, 17, 64, 2, A(1) ? "#4fe3c1" : "#c94f4f");
    rect(134, 240, 13, 3, "rgba(255,240,210,0.8)");
    // ladder (diff 2: shifted)
    const lx = A(2) ? 618 : 660;
    line(lx, 470, lx + 34, 150, "#a87c4f", 7); line(lx + 44, 470, lx + 78, 150, "#a87c4f", 7);
    for (let i = 0; i < 7; i++) {
      const t = i / 6;
      line(lx + 34 * t, 470 - 320 * t, lx + 44 + 34 * t, 470 - 320 * t, "#c49a68", 5);
    }
    // wreath (colours rolled either way so the RNG stream stays in sync)
    if (!A(5)) for (let i = 0; i < 12; i++) pick(["#e8843c", "#c94f2e", "#e8b13c"]);
    if (A(5)) {
      g.strokeStyle = "#a85a2c"; g.lineWidth = 13;
      g.beginPath(); g.arc(96, 120, 27, 0, 7); g.stroke();
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * Math.PI * 2;
        const wc = pick(["#e8843c", "#c94f2e", "#e8b13c"]);
        ell(96 + Math.cos(a) * 27, 120 + Math.sin(a) * 27, 8, 5, wc, a);
      }
      circ(96, 150, 6, "#c94f4f");
    }
    // wall clock
    circ(700, 130, 34, "#f2e4c4");
    g.strokeStyle = "#5a3a2c"; g.lineWidth = 5;
    g.beginPath(); g.arc(700, 130, 34, 0, 7); g.stroke();
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; circ(700 + Math.cos(a) * 27, 130 + Math.sin(a) * 27, 2, "#5a3a2c"); }
    line(700, 130, 700 + Math.cos(A(6) ? 0.6 : -1.9) * 18, 130 + Math.sin(A(6) ? 0.6 : -1.9) * 18, "#33302a", 4.4);
    line(700, 130, 700 + Math.cos(A(6) ? 2.6 : -0.4) * 26, 130 + Math.sin(A(6) ? 2.6 : -0.4) * 26, "#33302a", 3.2);
    // globe
    line(400, 392, 400, 362, "#8a623f", 6); ell(400, 396, 30, 8, "#6e4a2c");
    circ(400, 330, 33, "#7fb8d8");
    g.save(); g.beginPath(); g.arc(400, 330, 33, 0, 7); g.clip();
    const goff = A(11) ? 26 : 0;
    ell(382 + goff - 26, 318, 17, 12, "#7ac28a"); ell(416 + goff - 26, 342, 15, 11, "#8ac86a");
    ell(398 + goff - 26, 352, 11, 8, "#e8d8a8"); ell(360 + goff, 344, 12, 9, "#7ac28a");
    g.restore();
    g.strokeStyle = "#c8a86a"; g.lineWidth = 3;
    g.beginPath(); g.ellipse(400, 330, 33, 38, 0.42, 0, 7); g.stroke();
    // candle sconce
    rect(470, 268, 20, 8, "#8a623f"); rect(474, 238, 12, 32, "#f2e4c4");
    if (A(8)) { glow(480, 228, 44, "rgba(255,200,110,0.7)"); ell(480, 228, 6, 11, "#ffb84d"); ell(480, 231, 3, 6, "#fff0bc"); }
    else line(480, 238, 480, 230, "#5a4632", 2.4);
    // armchair
    rrect(196, 408, 108, 92, 20, "#7a3a4a");
    rrect(212, 392, 76, 66, 18, "#8c4656");
    rrect(188, 448, 30, 54, 13, "#7a3a4a"); rrect(282, 448, 30, 54, 13, "#7a3a4a");
    rrect(220, 452, 60, 34, 10, A(3) ? "#2e8a9b" : "#e8b13c");
    rect(208, 500, 12, 22, "#4c2e20"); rect(280, 500, 12, 22, "#4c2e20");
    // open book on chair
    poly([[232, 446], [250, 440], [250, 458], [232, 464]], "#f8f0dc");
    poly([[268, 446], [250, 440], [250, 458], [268, 464]], "#f2e4c4");
    // side table + teacup
    ell(330, 522, 40, 10, "#6e4630"); rect(324, 522, 12, 44, "#54341f");
    poly([[316, 500], [344, 500], [340, 516], [320, 516]], "#f8f0dc");
    ell(330, 500, 14, 4.4, "#c9764f");
    if (A(7)) {
      g.strokeStyle = "rgba(255,255,255,0.95)"; g.lineWidth = 5.4; g.lineCap = "round";
      g.beginPath(); g.moveTo(322, 492); g.bezierCurveTo(312, 474, 332, 464, 322, 444); g.stroke();
      g.beginPath(); g.moveTo(340, 492); g.bezierCurveTo(332, 476, 350, 466, 340, 448); g.stroke();
    }
    // book stack
    const stack = (x, y, n) => {
      const cols = ["#3d8a9b", "#c94f4f", "#e8b13c", "#5e8a4c", "#7a5aa8"];
      for (let i = 0; i < n; i++) rrect(x - 30 + (i % 2) * 5, y - i * 17, 62, 15, 3, cols[i % cols.length]);
    };
    stack(180, 556, A(9) ? 5 : 3);
    // fireplace
    rect(552, 452, 116, 108, "#6e4a44");
    for (let y = 468; y < 560; y += 22) line(552, y, 668, y, "rgba(40,20,18,0.4)", 2.4);
    rect(544, 442, 132, 14, "#8a623f");
    g.fillStyle = "#2c1a14"; g.beginPath();
    g.moveTo(578, 560); g.lineTo(578, 500); g.quadraticCurveTo(610, 472, 642, 500); g.lineTo(642, 560); g.closePath(); g.fill();
    const flame = A(10) ? "#4fb8e3" : "#ff8c42";
    glow(610, 528, 52, A(10) ? "rgba(120,220,255,0.5)" : "rgba(255,170,80,0.55)");
    ell(610, 534, 20, 28, flame); ell(596, 542, 12, 19, flame); ell(624, 542, 12, 19, flame);
    ell(610, 542, 11, 17, A(10) ? "#bfeaff" : "#ffd94d");
    rect(586, 550, 48, 10, "#4c2e20");
    lantern(576, 424, 0.55, "#ffb347"); lantern(646, 424, 0.55, "#ff8c42");
    if (!A(4)) cat(560, 452, 1.15, "#e8843c");
    // falling leaves near window
    for (let i = 0; i < 14; i++)
      ell(rr(300, 510), rr(270, 450), 7, 4.4, pick(["#e8843c", "#c94f2e", "#e8b13c"]), rr(0, 3));
  });

scene("moon-festival", "Moon Festival", "Mochi, rabbits and a harvest moon", 313,
  [{x:400,y:140,r:52,label:"The harvest moon gains a rabbit"},
   {x:150,y:420,r:34,label:"A mooncake stack changes"},
   {x:640,y:430,r:34,label:"The rabbit lantern changes colour"},
   {x:250,y:404,r:30,label:"A pomelo tower loses one"},
   {x:540,y:424,r:30,label:"The tea set gains a cup"},
   {x:96,y:200,r:30,label:"A sky lantern appears"},
   {x:704,y:200,r:30,label:"A sky lantern changes colour"},
   {x:330,y:520,r:30,label:"A child lantern changes shape"},
   {x:480,y:520,r:30,label:"A sparkler appears"},
   {x:180,y:540,r:30,label:"A picnic basket opens"},
   {x:404,y:432,r:34,label:"A mooncake is bitten"},
   {x:400,y:330,r:34,label:"The banner glyph changes"}],
  A => {
    sky("#1c1c44", "#3a2c5e", "#6e3a5e");
    stars(160, 340);
    glow(400, 140, 150, "rgba(255,236,190,0.5)");
    circ(400, 140, 72, "#f9ecc8");
    circ(372, 116, 13, "rgba(210,190,150,0.5)"); circ(432, 168, 10, "rgba(210,190,150,0.45)");
    circ(420, 104, 8, "rgba(210,190,150,0.4)");
    if (A(0)) { // rabbit silhouette pounding mochi
      ell(392, 158, 24, 17, "#c9b088"); circ(416, 140, 13, "#c9b088");
      ell(410, 112, 6, 19, "#c9b088", -0.2); ell(424, 114, 6, 17, "#c9b088", 0.25);
      ell(436, 166, 15, 10, "#b89a72");
      line(424, 150, 438, 132, "#b89a72", 6);
    }
    clouds(3, "rgba(70,56,110,0.6)", 200);
    ridge(430, 80, "#2e2450", 10);
    // sky lanterns
    const skyLantern = (x, y, s, c) => {
      glow(x, y, 40 * s, "rgba(255,190,100,0.45)");
      poly([[x - 17 * s, y + 16 * s], [x + 17 * s, y + 16 * s], [x + 12 * s, y - 20 * s], [x - 12 * s, y - 20 * s]], c);
      ell(x, y + 16 * s, 17 * s, 5 * s, "rgba(120,60,30,0.6)");
      circ(x, y + 12 * s, 4 * s, "#fff0bc");
    };
    if (A(5)) skyLantern(96, 200, 1.1, "#ffb84d");
    skyLantern(180, 130, 0.8, "#ff9a7a"); skyLantern(590, 96, 0.7, "#ffd98a");
    skyLantern(704, 200, 1.05, A(6) ? "#7fe8d8" : "#ffb84d");
    skyLantern(268, 76, 0.55, "#ff9a7a");
    // banner between poles
    line(300, 470, 300, 296, "#4a3220", 6); line(500, 470, 500, 296, "#4a3220", 6);
    rect(300, 300, 200, 62, "#8c2f39");
    rect(300, 300, 200, 9, "#6e2430"); rect(300, 353, 200, 9, "#6e2430");
    sign(368, 306, 64, 50, "rgba(0,0,0,0)", A(11) ? "圓" : "月", "#ffe9c4");
    for (const x of [322, 352, 448, 478]) lantern(x, 386, 0.55, "#ffb347");
    stringLights(24, 300, 296, 310, 34, 7, ["#ff6b8a", "#ffb347", "#ffd94d"], 0.55);
    stringLights(504, 310, 784, 296, 34, 7, ["#ffd94d", "#ff8c42", "#4fe3c1"], 0.55);
    // ground
    vgrad(0, 470, W, 130, "#3a2c56", "#261c40");
    ell(400, 556, 330, 46, "rgba(255,220,170,0.10)");
    // offering table
    rect(96, 452, 608, 16, "#7a4e2c");
    rect(120, 468, 14, 62, "#5e3a20"); rect(666, 468, 14, 62, "#5e3a20");
    rect(96, 440, 608, 14, "#a83240");
    // mooncake stack
    const mooncake = (x, y, s, bitten) => {
      ell(x, y, 30 * s, 12 * s, "#d89a52");
      ell(x, y - 6 * s, 30 * s, 12 * s, "#e8b068");
      g.strokeStyle = "rgba(150,100,40,0.7)"; g.lineWidth = 2 * s;
      g.beginPath(); g.ellipse(x, y - 6 * s, 19 * s, 7.4 * s, 0, 0, 7); g.stroke();
      circ(x, y - 6 * s, 4.4 * s, "#c9764f");
      if (bitten) { circ(x + 26 * s, y - 8 * s, 11 * s, "#3a2c56"); circ(x + 18 * s, y - 13 * s, 8 * s, "#3a2c56"); }
    };
    mooncake(150, 434, 1); mooncake(150, 414, 0.92);
    if (A(1)) mooncake(150, 396, 0.84);
    mooncake(404, 436, 1.05, A(10));
    // pomelo tower
    circ(250, 428, 21, "#f2d86a"); circ(222, 430, 19, "#e8cc58"); circ(278, 430, 19, "#f7e07e");
    if (!A(3)) circ(250, 398, 19, "#f2d86a");
    ell(250, 378, 10, 5.4, "#5ea85e", -0.4);
    // tea set
    ell(540, 428, 26, 17, "#7a4e8c"); circ(540, 410, 7, "#7a4e8c");
    poly([[564, 420], [584, 412], [566, 432]], "#7a4e8c");
    g.strokeStyle = "#7a4e8c"; g.lineWidth = 5.4;
    g.beginPath(); g.arc(512, 428, 11, Math.PI * 0.6, Math.PI * 1.5); g.stroke();
    const cup = x => { poly([[x - 10, 428], [x + 10, 428], [x + 7, 442], [x - 7, 442]], "#f8f0dc"); ell(x, 428, 10, 3.2, "#c8a86a"); };
    cup(496); cup(584); if (A(4)) cup(540);
    // rabbit lantern
    glow(640, 430, 52, "rgba(255,200,140,0.5)");
    ell(640, 442, 34, 24, A(2) ? "#8adce8" : "#f7c8d8");
    circ(670, 420, 17, A(2) ? "#8adce8" : "#f7c8d8");
    ell(662, 388, 7, 21, A(2) ? "#8adce8" : "#f7c8d8", -0.16);
    ell(678, 390, 7, 19, A(2) ? "#8adce8" : "#f7c8d8", 0.24);
    ell(662, 390, 3, 14, "#f28bab", -0.16);
    circ(676, 416, 3, "#4a2c3a"); circ(686, 424, 3.4, "#f28bab");
    ell(612, 448, 12, 9, "#ffffff");
    // child lanterns on ground
    if (A(7)) { // star lantern
      g.fillStyle = "#ffd94d"; g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = i / 10 * Math.PI * 2 - Math.PI / 2, rad = i % 2 ? 15 : 34;
        const px = 330 + Math.cos(a) * rad, py = 520 + Math.sin(a) * rad;
        i ? g.lineTo(px, py) : g.moveTo(px, py);
      }
      g.closePath(); g.fill(); glow(330, 520, 48, "rgba(255,220,120,0.55)");
      circ(322, 514, 3, "#7a4e2c"); circ(338, 514, 3, "#7a4e2c");
    } else lantern(330, 520, 1.25, "#ff8c42");
    lantern(96, 520, 0.95, "#ff6b8a"); lantern(716, 524, 0.95, "#4fe3c1");
    // sparkler
    if (!A(8)) for (let i = 0; i < 14; i++) { rng(); rr(12, 30); }
    if (A(8)) {
      line(480, 556, 480, 512, "#c8c8d8", 3);
      glow(480, 504, 40, "rgba(255,230,160,0.8)");
      for (let i = 0; i < 14; i++) {
        const a = rng() * Math.PI * 2, len = rr(12, 30);
        line(480, 504, 480 + Math.cos(a) * len, 504 + Math.sin(a) * len, "#ffe9a8", 2.2);
        circ(480 + Math.cos(a) * len, 504 + Math.sin(a) * len, 2.2, "#fff6dd");
      }
    }
    // picnic basket
    rect(140, 528, 82, 42, "#a87c4f");
    for (let x = 152; x < 222; x += 14) line(x, 528, x, 570, "rgba(110,74,44,0.6)", 3);
    if (A(9)) {
      g.save(); g.translate(140, 528); g.rotate(-0.7); rect(0, -12, 82, 13, "#c49a68"); g.restore();
      circ(168, 522, 13, "#e8452c"); circ(196, 520, 12, "#ffb347"); ell(182, 514, 12, 7, "#5ea85e");
    } else { rect(136, 514, 90, 15, "#c49a68"); }
    g.strokeStyle = "#8a623f"; g.lineWidth = 4.4;
    g.beginPath(); g.arc(181, 516, 30, Math.PI, 0); g.stroke();
    for (let i = 0; i < 20; i++) flower(rr(20, 780), rr(560, 594), rr(0.45, 0.7), pick(["#f7b8c8", "#ffd94d", "#ffffff"]));
  });

/* ================= SCENES 13-16 ================= */
scene("alpine-cablecar", "Alpine Cable Car", "Above the clouds, below the stars", 414,
  [{x:400,y:300,r:40,label:"The cable car changes colour"},
   {x:620,y:200,r:36,label:"A second cable car appears"},
   {x:150,y:140,r:34,label:"The moon turns crescent"},
   {x:250,y:480,r:32,label:"A chalet window goes dark"},
   {x:560,y:500,r:32,label:"A skier appears"},
   {x:96,y:360,r:32,label:"A pine gains fairy lights"},
   {x:700,y:420,r:32,label:"A snowman loses its nose"},
   {x:330,y:120,r:30,label:"A shooting star appears"},
   {x:480,y:420,r:30,label:"A flag changes colour"},
   {x:180,y:540,r:30,label:"A sled appears"},
   {x:640,y:90,r:30,label:"A cloud covers a star cluster"},
   {x:400,y:520,r:32,label:"The station sign glyph changes"}],
  A => {
    sky("#2c3a6e", "#6e5a96", "#e8a878");
    stars(130, 300);
    clouds(4, "rgba(120,100,160,0.5)", 220);
    moon(150, 140, 36, "#f7ead0", A(2) ? "#46507e" : null);
    if (A(7)) {
      glow(330, 120, 26, "rgba(255,240,200,0.8)"); circ(330, 120, 4.4, "#fff6dd");
      for (let i = 0; i < 4; i++) line(330, 120, 330 + 64 + i * 18, 120 - 30 - i * 10, "rgba(255,240,200," + (0.6 - i * 0.13) + ")", 3 - i * 0.5);
    }
    if (A(10)) { ell(640, 92, 62, 18, "rgba(60,52,96,0.95)"); ell(606, 80, 36, 14, "rgba(60,52,96,0.95)"); ell(676, 82, 38, 13, "rgba(60,52,96,0.95)"); }
    else for (const [x, y] of [[612, 78], [640, 92], [668, 76], [640, 64]]) { glow(x, y, 15, "rgba(255,240,200,0.65)"); circ(x, y, 3.6, "#fff6dd"); }
    // peaks
    const peak = (x, y, w, h, c) => {
      poly([[x - w / 2, y], [x + w / 2, y], [x, y - h]], c);
      poly([[x - w * 0.17, y - h * 0.66], [x + w * 0.17, y - h * 0.66], [x, y - h]], "#eef2fa");
      poly([[x - w * 0.17, y - h * 0.66], [x - w * 0.05, y - h * 0.52], [x + w * 0.02, y - h * 0.64], [x + w * 0.1, y - h * 0.5], [x + w * 0.17, y - h * 0.66]], "#eef2fa");
    };
    peak(130, 470, 340, 300, "#5a6a96");
    peak(690, 470, 380, 340, "#4c5e8c");
    peak(410, 480, 420, 260, "#6678a8");
    // cables
    g.strokeStyle = "rgba(24,20,44,0.9)"; g.lineWidth = 3;
    g.beginPath(); g.moveTo(-10, 150); g.quadraticCurveTo(400, 236, 810, 110); g.stroke();
    g.beginPath(); g.moveTo(-10, 176); g.quadraticCurveTo(400, 262, 810, 136); g.stroke();
    // cable cars
    const car = (x, y, s, c) => {
      line(x, y - 74 * s, x, y - 34 * s, "#241c3e", 5 * s);
      circ(x, y - 78 * s, 8 * s, "#241c3e");
      rrect(x - 44 * s, y - 34 * s, 88 * s, 72 * s, 13 * s, c);
      rrect(x - 36 * s, y - 26 * s, 72 * s, 34 * s, 8 * s, "#ffe9b8");
      line(x, y - 26 * s, x, y + 8 * s, c, 5 * s);
      circ(x - 18 * s, y - 8 * s, 8 * s, "#8a5a44"); circ(x + 18 * s, y - 8 * s, 8 * s, "#5a4632");
      rect(x - 44 * s, y + 22 * s, 88 * s, 9 * s, "rgba(0,0,0,0.28)");
      glow(x, y - 8 * s, 52 * s, "rgba(255,210,130,0.35)");
    };
    car(400, 300, 1.15, A(0) ? "#2e8a9b" : "#c93a2e");
    if (A(1)) car(620, 206, 0.82, "#e8b13c");
    car(150, 252, 0.78, "#7a5aa8");
    // snowy slopes
    vgrad(0, 440, W, 160, "#e8eef8", "#bccdea");
    for (let i = 0; i < 18; i++) ell(rng() * W, rr(470, 592), rr(30, 80), rr(6, 13), "rgba(255,255,255,0.8)");
    const snowPine = (x, y, s) => {
      pine(x, y, s, "#2e4a52", "#3a2c22");
      for (let i = 0; i < 3; i++) ell(x, y - 52 * s - i * 24 * s, (26 - i * 6) * s, 6 * s, "rgba(238,242,250,0.9)");
    };
    snowPine(96, 440, 1.35); snowPine(726, 452, 1.2); snowPine(660, 486, 0.9); snowPine(52, 496, 0.95);
    for (let i = 0; i < 14; i++) {
      const y = 330 + i * 8, x = 96 + Math.sin(i * 1.7) * (30 - i);
      const fc = pick(["#ffb347", "#ff6b8a", "#4fe3c1", "#ffd94d"]);
      if (A(5)) { glow(x, y, 11, "rgba(255,200,110,0.7)"); circ(x, y, 3.2, fc); }
    }
    // chalet
    rect(196, 452, 118, 78, "#7a4e34");
    poly([[182, 454], [328, 454], [286, 404], [224, 404]], "#4c3226");
    poly([[182, 454], [328, 454], [314, 438], [196, 438]], "#eef2fa");
    windows(212, 470, 2, 1, 52, 10, 26, 30, 1, "#ffd98a", "#3a2a20");
    if (A(3)) rect(239, 470, 26, 30, "#3a2a20"); else { rrect(239, 470, 26, 30, 2, "#ffe9a8"); glow(252, 485, 30, "rgba(255,200,100,0.5)"); }
    rect(282, 412, 15, 26, "#8a6a72");
    g.strokeStyle = "rgba(255,255,255,0.75)"; g.lineWidth = 3.4; g.lineCap = "round";
    g.beginPath(); g.moveTo(290, 408); g.bezierCurveTo(278, 388, 300, 376, 290, 356); g.stroke();
    // station sign
    rect(392, 540, 10, 44, "#5a4632");
    sign(356, 496, 88, 48, "#3a4a72", A(11) ? "雪" : "山", "#f2f4fa");
    // flag line
    line(480, 470, 480, 396, "#5a4632", 4);
    poly([[480, 398], [480, 422], [A(8) ? 448 : 514, 410]], A(8) ? "#4fe3c1" : "#ff6b8a");
    // skier
    if (A(4)) {
      circ(560, 478, 9, "#f2c49b");
      poly([[551, 472], [569, 472], [560, 458]], "#c93a2e");
      line(560, 487, 552, 512, "#3d5a9b", 8); line(552, 512, 540, 532, "#3d5a9b", 7);
      line(560, 487, 572, 510, "#3d5a9b", 8); line(572, 510, 586, 528, "#3d5a9b", 7);
      line(558, 492, 536, 506, "#c93a2e", 6); line(562, 492, 584, 500, "#c93a2e", 6);
      line(524, 538, 560, 532, "#e8b13c", 4.4); line(574, 534, 610, 528, "#e8b13c", 4.4);
      for (let i = 0; i < 8; i++) circ(rr(516, 552), rr(522, 542), rr(2, 4.4), "#ffffff");
    }
    // sled
    if (A(9)) {
      rrect(140, 532, 82, 13, 6, "#c93a2e");
      for (let i = 0; i < 4; i++) rect(148 + i * 19, 518, 8, 16, "#a87c4f");
      g.strokeStyle = "#8a94a8"; g.lineWidth = 4;
      g.beginPath(); g.moveTo(132, 556); g.lineTo(224, 556); g.quadraticCurveTo(238, 556, 236, 542); g.stroke();
      line(150, 545, 150, 556, "#8a94a8", 4); line(206, 545, 206, 556, "#8a94a8", 4);
      circ(180, 508, 10, "#f2c49b"); poly([[169, 502], [191, 502], [180, 488]], "#2e8a9b");
      rrect(166, 516, 28, 20, 7, "#2e8a9b");
    }
    // snowman
    circ(700, 492, 30, "#f4f8fd"); circ(700, 440, 21, "#f8fbfd");
    circ(693, 436, 2.8, "#2c3044"); circ(707, 436, 2.8, "#2c3044");
    if (!A(6)) poly([[696, 438], [696, 454], [734, 446]], "#ff8c42");
    rect(681, 456, 38, 10, "#2e8a9b"); rect(708, 464, 11, 28, "#2e8a9b");
    circ(700, 482, 3.2, "#2c3044"); circ(700, 498, 3.2, "#2c3044");
    for (let i = 0; i < 130; i++) { g.globalAlpha = rr(0.3, 0.9); circ(rng() * W, rng() * H, rr(1, 3), "#ffffff"); }
    g.globalAlpha = 1;
  });

scene("bazaar", "The Spice Bazaar", "Saffron, brass and woven light", 515,
  [{x:400,y:150,r:40,label:"The great dome changes colour"},
   {x:140,y:380,r:36,label:"A spice pyramid changes colour"},
   {x:660,y:380,r:36,label:"A carpet pattern changes"},
   {x:250,y:500,r:30,label:"A brass pot changes colour"},
   {x:540,y:500,r:30,label:"A cat sleeps on the rugs"},
   {x:96,y:220,r:32,label:"A hanging lamp goes out"},
   {x:704,y:220,r:32,label:"A hanging lamp changes colour"},
   {x:330,y:290,r:30,label:"The arch sign glyph changes"},
   {x:470,y:290,r:30,label:"A birdcage empties"},
   {x:180,y:540,r:30,label:"A sack of grain changes"},
   {x:620,y:540,r:30,label:"A teapot changes colour"},
   {x:400,y:506,r:34,label:"The fountain tile pattern changes"}],
  A => {
    vgrad(0, 0, W, H, "#3a2438", "#241828");
    // arched hall
    for (const x of [40, 240, 440, 640]) {
      g.fillStyle = "#5e3a4a"; g.beginPath();
      g.moveTo(x, 470); g.lineTo(x, 220); g.quadraticCurveTo(x + 80, 130, x + 160, 220);
      g.lineTo(x + 160, 470); g.closePath(); g.fill();
      g.fillStyle = "#472c3a"; g.beginPath();
      g.moveTo(x + 18, 470); g.lineTo(x + 18, 228); g.quadraticCurveTo(x + 80, 152, x + 142, 228);
      g.lineTo(x + 142, 470); g.closePath(); g.fill();
    }
    // great dome window
    glow(400, 150, 110, "rgba(255,200,120,0.4)");
    g.fillStyle = A(0) ? "#4fb8a8" : "#e8a84d"; g.beginPath();
    g.moveTo(318, 216); g.lineTo(318, 150); g.quadraticCurveTo(400, 62, 482, 150);
    g.lineTo(482, 216); g.closePath(); g.fill();
    g.strokeStyle = "rgba(90,50,30,0.65)"; g.lineWidth = 3.4;
    for (const dx of [-52, -26, 0, 26, 52]) line(400 + dx, 216, 400 + dx * 0.4, 96, "rgba(90,50,30,0.65)", 3.4);
    for (const y of [150, 184]) line(322, y, 478, y, "rgba(90,50,30,0.55)", 3);
    circ(400, 128, 15, "rgba(255,246,220,0.85)");
    // hanging lamps
    const lamp = (x, y, c, lit) => {
      line(x, 60, x, y - 30, "#1c1220", 2.6);
      if (lit) glow(x, y, 46, "rgba(255,190,100,0.5)");
      poly([[x - 17, y + 18], [x + 17, y + 18], [x + 10, y - 16], [x - 10, y - 16]], c);
      ell(x, y + 2, 11, 15, lit ? "#ffe9a8" : "#5a4a52");
      circ(x, y - 22, 5, "#c8a86a"); circ(x, y + 26, 4.4, "#c8a86a");
    };
    lamp(96, 220, "#c9764f", !A(5));
    lamp(704, 220, A(6) ? "#4fb8e3" : "#c9764f", true);
    lamp(250, 180, "#b0563a", true); lamp(550, 180, "#b0563a", true);
    stringLights(30, 300, 330, 286, 30, 8, ["#ffb347", "#ff8c42", "#ffd94d"], 0.5);
    stringLights(470, 286, 786, 302, 30, 8, ["#ffd94d", "#ffb347", "#ff6b8a"], 0.5);
    sign(302, 264, 56, 52, "#7a3a2c", A(7) ? "香" : "市", "#ffe9c4");
    // birdcage
    line(470, 240, 470, 262, "#1c1220", 2.6);
    g.strokeStyle = "#c8a86a"; g.lineWidth = 2.6;
    g.beginPath(); g.arc(470, 292, 30, Math.PI, 0); g.stroke();
    for (const dx of [-22, -11, 0, 11, 22]) line(470 + dx, 322, 470 + dx * 0.72, 268, "#c8a86a", 2.2);
    rect(438, 320, 64, 8, "#a87c4f");
    if (!A(8)) {
      ell(470, 300, 13, 9, "#4fb8e3", -0.3); circ(482, 292, 7, "#4fb8e3");
      poly([[488, 290], [498, 294], [488, 298]], "#e8b13c");
      circ(484, 290, 2, "#1c1428");
      poly([[458, 304], [442, 316], [460, 314]], "#2e8a9b");
    }
    // floor
    vgrad(0, 470, W, 130, "#6e4630", "#4c2e20");
    for (let i = 0; i < 8; i++) line(i * 110, 470, i * 110 - 44, 600, "rgba(30,16,10,0.4)", 2.4);
    // spice pyramids
    const spice = (x, y, c) => {
      ell(x, y + 26, 52, 13, "#8a623f");
      poly([[x - 44, y + 26], [x + 44, y + 26], [x, y - 38]], c);
      poly([[x - 44, y + 26], [x, y + 26], [x, y - 38]], "rgba(255,255,255,0.16)");
      circ(x, y - 40, 5, c);
    };
    spice(140, 380, A(1) ? "#7ac28a" : "#e8452c");
    spice(240, 404, "#ffb347"); spice(56, 412, "#c94f8c");
    rect(30, 424, 240, 14, "#6e4a2c"); rect(44, 438, 12, 40, "#54341f"); rect(244, 438, 12, 40, "#54341f");
    // carpets hanging
    const carpet = (x, y, w, h, base, pattern) => {
      rect(x, y, w, h, base);
      g.strokeStyle = "#e8d8ae"; g.lineWidth = 3; g.strokeRect(x + 7, y + 7, w - 14, h - 14);
      g.fillStyle = pattern;
      for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) {
        const cx = x + w * (0.28 + c * 0.44), cy = y + h * (0.22 + r * 0.28);
        poly([[cx, cy - 17], [cx + 14, cy], [cx, cy + 17], [cx - 14, cy]], pattern);
        circ(cx, cy, 4.4, "#e8d8ae");
      }
      for (let i = 0; i < 9; i++) line(x + 6 + i * (w - 12) / 8, y + h, x + 6 + i * (w - 12) / 8, y + h + 12, "#e8d8ae", 2.2);
    };
    carpet(606, 320, 108, 128, A(2) ? "#2e6a72" : "#8c2f39", A(2) ? "#ffd94d" : "#e8b13c");
    carpet(516, 344, 76, 104, "#3d4a7a", "#c9764f");
    // fountain
    ell(400, 512, 74, 20, "#7a8aa8"); ell(400, 506, 62, 16, "#bfe8e0");
    rect(390, 452, 20, 56, "#8a9ab8"); ell(400, 452, 36, 11, "#7a8aa8"); ell(400, 448, 28, 9, "#bfe8e0");
    g.strokeStyle = "rgba(190,235,250,0.9)"; g.lineWidth = 3;
    for (const dx of [-26, 0, 26]) {
      g.beginPath(); g.moveTo(400, 438);
      g.quadraticCurveTo(400 + dx * 1.4, 420, 400 + dx * 1.9, 452); g.stroke();
    }
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      circ(400 + Math.cos(a) * 56, 512 + Math.sin(a) * 14, 5.4, A(11) ? "#ff6b8a" : "#4fb8c9");
    }
    // brass pots + teapot
    const pot = (x, y, s, c) => {
      ell(x, y, 26 * s, 21 * s, c); rect(x - 11 * s, y - 30 * s, 22 * s, 13 * s, c);
      ell(x, y - 30 * s, 14 * s, 4.6 * s, "#5a4028");
      g.strokeStyle = "rgba(255,255,255,0.55)"; g.lineWidth = 3 * s;
      g.beginPath(); g.arc(x, y + 2 * s, 17 * s, 0.4, Math.PI - 0.4); g.stroke();
    };
    pot(250, 500, 1.1, A(3) ? "#7ac2d8" : "#c8963c");
    pot(310, 522, 0.85, "#b8883c");
    ell(620, 544, 27, 19, A(10) ? "#4fb8a8" : "#c8963c");
    poly([[644, 536], [666, 526], [646, 550]], A(10) ? "#4fb8a8" : "#c8963c");
    circ(620, 522, 7, A(10) ? "#4fb8a8" : "#c8963c");
    g.strokeStyle = A(10) ? "#4fb8a8" : "#c8963c"; g.lineWidth = 5.4;
    g.beginPath(); g.arc(592, 544, 12, Math.PI * 0.6, Math.PI * 1.5); g.stroke();
    // grain sack
    poly([[146, 570], [214, 570], [204, 516], [156, 516]], "#c9b088");
    ell(180, 518, 25, 9, A(9) ? "#e8843c" : "#f2d86a");
    rect(154, 528, 52, 9, "#a87c4f");
    // rug stack + cat
    rrect(492, 522, 104, 17, 6, "#8c2f39"); rrect(498, 505, 92, 17, 6, "#3d4a7a"); rrect(504, 488, 80, 17, 6, "#2e6a72");
    if (A(4)) cat(544, 476, 1.05, "#e8e0d0");
    lantern(96, 500, 0.8, "#ffb347"); lantern(716, 500, 0.8, "#ff8c42");
  });

scene("rainy-tram", "Rainy Tram Street", "Neon reflections on wet stone", 616,
  [{x:400,y:340,r:44,label:"The tram changes colour"},
   {x:140,y:200,r:34,label:"A neon sign changes colour"},
   {x:660,y:200,r:34,label:"A neon sign glyph changes"},
   {x:250,y:500,r:30,label:"An umbrella changes colour"},
   {x:560,y:510,r:30,label:"A puddle reflection appears"},
   {x:96,y:448,r:30,label:"A cat under the awning vanishes"},
   {x:684,y:404,r:32,label:"A streetlamp goes out"},
   {x:330,y:130,r:30,label:"A window lights up"},
   {x:480,y:150,r:30,label:"A bird on the wire appears"},
   {x:180,y:560,r:30,label:"A fallen leaf cluster changes"},
   {x:620,y:560,r:30,label:"A bicycle appears"},
   {x:400,y:90,r:32,label:"The moon appears through cloud"}],
  A => {
    sky("#232a44", "#3a4468", "#5a5a7e");
    if (A(11)) { glow(400, 90, 60, "rgba(240,240,220,0.5)"); circ(400, 90, 27, "#f2f0dc"); }
    clouds(6, "rgba(40,46,72,0.85)", 170);
    // buildings
    const bld = (x, w, h, c) => {
      rect(x, 470 - h, w, h, c);
      windows(x + 15, 470 - h + 22, Math.max(1, Math.floor(w / 44)), Math.floor(h / 58), 44, 58, 21, 28, 0.62, "#ffd98a", "#1c2238");
    };
    bld(0, 170, 380, "#333c5c"); bld(176, 130, 320, "#3d4668");
    bld(506, 130, 336, "#384264"); bld(642, 158, 396, "#2e3654");
    if (A(7)) { rrect(319, 116, 21, 28, 2, "#ffe9a8"); glow(330, 130, 30, "rgba(255,210,120,0.55)"); }
    else rrect(319, 116, 21, 28, 2, "#1c2238");
    // neon signs
    const neon = (x, y, w, h, c, glyph) => {
      glow(x + w / 2, y + h / 2, w * 0.95, c + "55");
      rrect(x, y, w, h, 9, "#161c30");
      g.strokeStyle = c; g.lineWidth = 3.4;
      g.beginPath(); g.roundRect(x + 4, y + 4, w - 8, h - 8, 7); g.stroke();
      g.fillStyle = c; g.font = "bold " + Math.round(h * 0.58) + "px Georgia,serif";
      g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText(glyph, x + w / 2, y + h / 2 + 2);
    };
    neon(104, 168, 72, 64, A(1) ? "#4fe3c1" : "#ff6b8a", "酒");
    neon(624, 168, 72, 64, "#ffb347", A(2) ? "麺" : "茶");
    neon(216, 252, 56, 50, "#7ac2ff", "本");
    // tram wires + bird
    g.strokeStyle = "rgba(16,20,36,0.9)"; g.lineWidth = 2.6;
    g.beginPath(); g.moveTo(0, 168); g.quadraticCurveTo(400, 196, 800, 158); g.stroke();
    g.beginPath(); g.moveTo(0, 196); g.quadraticCurveTo(400, 224, 800, 186); g.stroke();
    if (A(8)) {
      ell(480, 150, 13, 9, "#1c2238", -0.25); circ(492, 142, 7, "#1c2238");
      poly([[498, 140], [508, 144], [498, 148]], "#e8b13c");
      poly([[468, 154], [452, 166], [470, 164]], "#1c2238");
      line(478, 158, 478, 168, "#1c2238", 2.4); line(486, 158, 486, 168, "#1c2238", 2.4);
    }
    // street
    vgrad(0, 470, W, 130, "#3a4060", "#262c48");
    for (let i = 0; i < 30; i++) ell(rng() * W, rr(486, 592), rr(24, 70), 5, "rgba(160,180,230,0.13)");
    // tram tracks
    line(0, 528, W, 528, "#8a94b8", 3.4); line(0, 548, W, 548, "#8a94b8", 3.4);
    for (let x = 10; x < W; x += 52) line(x, 522, x - 8, 554, "rgba(90,100,140,0.55)", 5);
    // tram
    const tramC = A(0) ? "#2e8a9b" : "#c94f4f";
    line(400, 226, 352, 196, "#161c30", 4.4); line(400, 226, 448, 196, "#161c30", 4.4);
    rect(352, 190, 96, 9, "#161c30");
    rrect(272, 252, 256, 196, 22, tramC);
    rrect(272, 252, 256, 44, 22, "rgba(0,0,0,0.22)");
    sign(368, 258, 64, 34, "#161c30", "7", "#ffd94d");
    for (let i = 0; i < 4; i++) {
      rrect(292 + i * 56, 310, 44, 56, 8, "#ffe9b8");
      glow(314 + i * 56, 338, 34, "rgba(255,210,130,0.35)");
    }
    circ(314, 344, 11, "#8a5a44"); circ(426, 344, 11, "#5a4632"); circ(482, 344, 10, "#c9764f");
    rect(272, 386, 256, 12, "rgba(255,255,255,0.75)");
    rrect(384, 398, 34, 50, 6, "rgba(0,0,0,0.3)");
    glow(292, 424, 30, "rgba(255,240,190,0.8)"); circ(292, 424, 10, "#fff3cf");
    glow(508, 424, 30, "rgba(255,240,190,0.8)"); circ(508, 424, 10, "#fff3cf");
    circ(330, 462, 21, "#1c2238"); circ(470, 462, 21, "#1c2238");
    circ(330, 462, 9, "#8a94b8"); circ(470, 462, 9, "#8a94b8");
    // tram reflection
    g.globalAlpha = 0.3; ell(400, 512, 140, 17, tramC); g.globalAlpha = 1;
    // awnings + cat
    for (let i = 0; i < 4; i++)
      poly([[36 + i * 36, 396], [72 + i * 36, 396], [66 + i * 36, 428], [42 + i * 36, 428]],
        i % 2 ? "#f4ead8" : "#2e7d6b");
    rect(44, 432, 128, 44, "#1c2238");
    windows(58, 438, 2, 1, 52, 10, 36, 32, 1, "#ffe9b8", "#1c2238");
    if (!A(5)) cat(96, 452, 1, "#e8e0d0");
    // streetlamp
    line(704, 476, 704, 396, "#1c2238", 6);
    line(704, 396, 676, 382, "#1c2238", 5);
    if (A(6)) ell(672, 388, 13, 16, "#4a5468");
    else { glow(672, 388, 52, "rgba(255,210,130,0.6)"); ell(672, 388, 13, 16, "#ffe9a8"); }
    poly([[656, 378], [688, 378], [672, 362]], "#1c2238");
    line(120, 476, 120, 404, "#1c2238", 6);
    glow(120, 392, 46, "rgba(255,210,130,0.55)"); ell(120, 392, 12, 15, "#ffe9a8");
    // pedestrian with umbrella
    poly([[196, 500], [304, 500], [250, 438]], A(3) ? "#7a5aa8" : "#e8b13c");
    poly([[223, 500], [277, 500], [250, 438]], A(3) ? "#9678c4" : "#f2c95c");
    line(250, 438, 250, 540, "#33302a", 4);
    circ(250, 516, 12, "#f2c49b");
    rrect(234, 528, 32, 42, 9, "#3d5a80");
    line(242, 570, 236, 594, "#2c3a52", 7); line(258, 570, 266, 594, "#2c3a52", 7);
    ell(250, 596, 34, 5, "rgba(160,180,230,0.35)");
    // puddle reflection
    ell(560, 524, 66, 15, "rgba(140,170,230,0.4)");
    if (A(4)) {
      g.globalAlpha = 0.75;
      ell(536, 524, 16, 6, "#ff6b8a"); ell(566, 520, 13, 5, "#ffb347"); ell(590, 526, 11, 5, "#4fe3c1");
      g.globalAlpha = 1;
    }
    for (let i = 0; i < 9; i++) {
      g.strokeStyle = "rgba(220,235,255,0.65)"; g.lineWidth = 1.8;
      g.beginPath(); g.ellipse(560 + rr(-44, 44), 524 + rr(-8, 8), rr(5, 13), rr(2, 4), 0, 0, 7); g.stroke();
    }
    // fallen leaves
    for (let i = 0; i < 14; i++) {
      const lx = 180 + rr(-52, 52), ly = 560 + rr(-16, 22);
      const lc = pick(["#e8843c", "#c94f2e", "#e8b13c"]), la = rr(0, 3);
      ell(lx, ly, 8, 5, A(9) ? "#7ac28a" : lc, la);
    }
    // bicycle
    if (A(10)) {
      const wheel = x => { g.strokeStyle = "#c8d2e8"; g.lineWidth = 3.6; g.beginPath(); g.arc(x, 562, 20, 0, 7); g.stroke(); };
      wheel(586); wheel(654);
      line(586, 562, 618, 526, "#e8b13c", 4); line(618, 526, 654, 562, "#e8b13c", 4);
      line(618, 526, 612, 562, "#e8b13c", 4); line(586, 562, 612, 562, "#e8b13c", 3.6);
      line(608, 520, 628, 520, "#33302a", 4.6); line(654, 562, 646, 524, "#e8b13c", 4);
    }
    // rain
    g.strokeStyle = "rgba(190,215,250,0.5)"; g.lineWidth = 1.7; g.lineCap = "round";
    for (let i = 0; i < 170; i++) {
      const x = rng() * (W + 60) - 30, y = rng() * H;
      line(x, y, x - 5, y + 15, "rgba(190,215,250,0.5)", 1.7);
    }
  });

scene("starship-garden", "Starship Garden", "Hydroponics among the stars", 717,
  [{x:640,y:130,r:44,label:"The planet gains a ring"},
   {x:180,y:300,r:36,label:"A tomato vine fruit changes"},
   {x:400,y:420,r:36,label:"The robot gardener's eye changes"},
   {x:120,y:500,r:32,label:"A glowing mushroom changes colour"},
   {x:700,y:480,r:32,label:"A sleeping pod lights up"},
   {x:300,y:150,r:30,label:"A satellite passes the window"},
   {x:520,y:320,r:36,label:"A hanging fern is missing"},
   {x:96,y:140,r:32,label:"A comet appears"},
   {x:580,y:540,r:30,label:"A water droplet hologram appears"},
   {x:260,y:540,r:30,label:"A seedling sprouts"},
   {x:460,y:120,r:30,label:"A star cluster brightens"},
   {x:720,y:300,r:30,label:"The control panel glyph changes"}],
  A => {
    vgrad(0, 0, W, H, "#141c38", "#0d1226");
    // great window
    g.save();
    g.beginPath(); g.roundRect(56, 44, 688, 330, 90); g.clip();
    sky("#0a1030", "#1c2450", "#33356e");
    stars(190, 374);
    if (A(7)) {
      glow(96, 140, 28, "rgba(160,220,255,0.75)"); circ(96, 140, 5.4, "#dff4ff");
      for (let i = 0; i < 4; i++) line(96, 140, 96 + 66 + i * 17, 140 - 24 - i * 9, "rgba(160,220,255," + (0.55 - i * 0.12) + ")", 3 - i * 0.5);
    }
    for (const [x, y] of [[436, 104], [460, 120], [484, 102], [460, 88]]) {
      if (A(10)) { glow(x, y, 17, "rgba(255,240,200,0.8)"); circ(x, y, 4.4, "#fff6dd"); }
      else circ(x, y, 2.2, "#c8d2f0");
    }
    // planet
    glow(640, 130, 96, "rgba(150,200,255,0.4)");
    circ(640, 130, 52, "#7ab8d8");
    ell(640, 112, 52, 15, "#9acce8"); ell(640, 150, 52, 13, "#5a9ac4");
    ell(618, 122, 17, 10, "#8ac8a8"); ell(664, 146, 14, 9, "#8ac8a8");
    if (A(0)) {
      g.strokeStyle = "#d8ecf8"; g.lineWidth = 7;
      g.beginPath(); g.ellipse(640, 130, 92, 24, -0.24, 0, 7); g.stroke();
      g.strokeStyle = "rgba(170,210,240,0.75)"; g.lineWidth = 3;
      g.beginPath(); g.ellipse(640, 130, 108, 29, -0.24, 0, 7); g.stroke();
    }
    moon(150, 110, 24, "#e8ecf8", "#141c44");
    if (A(5)) {
      rect(286, 142, 28, 14, "#c8d2e8"); rect(258, 138, 24, 22, "#3d5a9b"); rect(318, 138, 24, 22, "#3d5a9b");
      circ(300, 164, 3.4, "#ff6b8a");
    }
    g.restore();
    g.strokeStyle = "#8a94b8"; g.lineWidth = 10;
    g.beginPath(); g.roundRect(56, 44, 688, 330, 90); g.stroke();
    g.strokeStyle = "rgba(138,148,184,0.5)"; g.lineWidth = 4;
    line(400, 48, 400, 370, "rgba(138,148,184,0.5)", 4);
    for (let i = 0; i < 12; i++) circ(76 + i * 59, 40, 4, "#c8d2e8");
    // deck
    vgrad(0, 440, W, 160, "#2c3454", "#1a2038");
    for (let x = 0; x < W; x += 80) line(x, 440, x - 26, 600, "rgba(120,140,200,0.25)", 2.4);
    line(0, 440, W, 440, "#4a5680", 4);
    // hydroponic shelves left
    rect(36, 300, 250, 12, "#8a94b8"); rect(36, 392, 250, 12, "#8a94b8");
    rect(44, 312, 10, 132, "#6e7898"); rect(268, 312, 10, 132, "#6e7898");
    glow(160, 292, 90, "rgba(255,160,220,0.3)"); rect(48, 282, 226, 7, "#ff9ad8");
    glow(160, 384, 90, "rgba(160,220,255,0.28)"); rect(48, 374, 226, 7, "#8adce8");
    // tomato vine
    g.strokeStyle = "#4c9a5c"; g.lineWidth = 4.4; g.lineCap = "round";
    g.beginPath(); g.moveTo(90, 392); g.bezierCurveTo(120, 340, 150, 350, 180, 306); g.stroke();
    g.beginPath(); g.moveTo(180, 306); g.bezierCurveTo(214, 330, 238, 330, 258, 386); g.stroke();
    for (let i = 0; i < 14; i++) ell(rr(84, 262), rr(302, 388), rr(10, 17), rr(6, 9), pick(["#4c9a5c", "#5ea86e", "#3d8a4c"]), rr(0, 3));
    for (const [x, y] of [[128, 336], [214, 330], [160, 366], [240, 362]])
      circ(x, y, 11, "#e8452c");
    circ(180, 300, 12.5, A(1) ? "#b388ff" : "#e8452c");
    // seedlings row
    for (let i = 0; i < 5; i++) {
      const x = 76 + i * 46;
      poly([[x - 15, 300], [x + 15, 300], [x + 11, 276], [x - 11, 276]], "#e8ecf8");
      line(x, 276, x, 258, "#5ea86e", 3.4);
      ell(x - 9, 254, 10, 5.4, "#7ac28a", -0.6); ell(x + 9, 254, 10, 5.4, "#5ea86e", 0.6);
    }
    if (A(9)) {
      poly([[244, 566], [276, 566], [270, 540], [250, 540]], "#e8ecf8");
      line(260, 540, 260, 520, "#5ea86e", 3.6);
      ell(250, 514, 11, 6, "#7ac28a", -0.6); ell(270, 514, 11, 6, "#5ea86e", 0.6);
      flower(260, 504, 0.85, "#ff9ad8");
    } else poly([[244, 566], [276, 566], [270, 540], [250, 540]], "#c8d2e8");
    // hanging fern
    if (!A(6)) {
      line(520, 374, 520, 300, "#6e7898", 2.6);
      poly([[494, 300], [546, 300], [536, 328], [504, 328]], "#8a94b8");
      for (let i = 0; i < 8; i++) {
        const a = rr(-1, 1);
        g.strokeStyle = "#4c9a5c"; g.lineWidth = 3.6;
        g.beginPath(); g.moveTo(520, 300);
        g.quadraticCurveTo(520 + Math.sin(a) * 52, 322, 520 + Math.sin(a) * 62, 356 + rng() * 26); g.stroke();
      }
      circ(520, 292, 19, "#5ea86e"); circ(500, 300, 13, "#4c9a5c"); circ(540, 300, 13, "#6ab87a");
    }
    // robot gardener
    ell(400, 522, 44, 12, "rgba(0,0,0,0.35)");
    rrect(366, 442, 68, 66, 16, "#d8dee8");
    rrect(378, 458, 44, 30, 8, "#2c3454");
    circ(392, 473, 5, "#4fe3c1"); circ(408, 473, 5, "#ffb347");
    line(400, 442, 400, 412, "#8a94b8", 5);
    rrect(362, 366, 76, 52, 20, "#e8ecf8");
    rrect(372, 378, 56, 30, 13, "#1a2038");
    glow(400, 393, 26, A(2) ? "rgba(255,140,160,0.8)" : "rgba(120,240,220,0.8)");
    circ(388, 393, 7, A(2) ? "#ff8ca0" : "#7fe8d8");
    circ(412, 393, 7, A(2) ? "#ff8ca0" : "#7fe8d8");
    circ(400, 358, 6, "#ffb347"); line(400, 366, 400, 358, "#8a94b8", 3.4);
    g.strokeStyle = "#b8c2d8"; g.lineWidth = 11; g.lineCap = "round";
    g.beginPath(); g.moveTo(368, 462); g.quadraticCurveTo(330, 486, 322, 516); g.stroke();
    g.beginPath(); g.moveTo(432, 462); g.quadraticCurveTo(466, 448, 486, 420); g.stroke();
    // watering can in robot hand
    ell(494, 414, 17, 13, "#4fb8a8");
    poly([[508, 406], [528, 396], [512, 418]], "#4fb8a8");
    g.strokeStyle = "rgba(150,225,250,0.9)"; g.lineWidth = 2.6;
    for (let i = 0; i < 5; i++) line(528, 398, 540 + i * 5, 428 + i * 3, "rgba(150,225,250,0.9)", 2.6);
    circ(400, 516, 15, "#8a94b8"); circ(400, 516, 7, "#5a6478");
    // glowing mushrooms
    const gmush = (x, y, s, c) => {
      glow(x, y - 14 * s, 34 * s, c + "66");
      rect(x - 6 * s, y - 16 * s, 12 * s, 20 * s, "#d8e8e0");
      g.fillStyle = c; g.beginPath(); g.arc(x, y - 14 * s, 19 * s, Math.PI, 0); g.fill();
      circ(x - 8 * s, y - 24 * s, 3.4 * s, "rgba(255,255,255,0.85)");
      circ(x + 7 * s, y - 28 * s, 2.6 * s, "rgba(255,255,255,0.85)");
    };
    gmush(120, 522, 1.25, A(3) ? "#ffb347" : "#4fe3c1");
    gmush(172, 540, 0.9, "#b388ff"); gmush(80, 548, 0.75, "#ff9ad8");
    // sleeping pod
    rrect(648, 420, 104, 116, 42, "#3a4468");
    rrect(662, 434, 76, 88, 34, A(4) ? "#ffe9b8" : "#232c4c");
    if (A(4)) {
      glow(700, 478, 66, "rgba(255,220,150,0.55)");
      circ(700, 466, 15, "#f2c49b");
      ell(700, 502, 24, 17, "#7a9ac4");
      g.strokeStyle = "#8a5a44"; g.lineWidth = 2.4;
      g.beginPath(); g.arc(694, 464, 4, 0.15, Math.PI - 0.15); g.stroke();
      g.beginPath(); g.arc(706, 464, 4, 0.15, Math.PI - 0.15); g.stroke();
    } else {
      g.strokeStyle = "rgba(140,170,230,0.5)"; g.lineWidth = 3;
      g.beginPath(); g.ellipse(700, 478, 26, 36, 0, 0, 7); g.stroke();
    }
    for (let i = 0; i < 4; i++) circ(664 + i * 24, 548, 4.4, i % 2 ? "#4fe3c1" : "#ffb347");
    // control panel
    rrect(682, 262, 76, 76, 10, "#2c3454");
    g.strokeStyle = "#8a94b8"; g.lineWidth = 3; g.strokeRect(682, 262, 76, 76);
    sign(700, 272, 40, 40, "rgba(0,0,0,0)", A(11) ? "星" : "葉", "#7fe8d8");
    for (let i = 0; i < 3; i++) circ(698 + i * 22, 326, 5, pick(["#4fe3c1", "#ffb347", "#ff6b8a"]));
    // hologram droplet
    if (A(8)) {
      glow(580, 540, 40, "rgba(120,220,255,0.55)");
      g.fillStyle = "rgba(140,225,255,0.85)";
      g.beginPath(); g.moveTo(580, 508);
      g.bezierCurveTo(598, 532, 600, 546, 592, 556);
      g.quadraticCurveTo(580, 566, 568, 556);
      g.bezierCurveTo(560, 546, 562, 532, 580, 508); g.fill();
      ell(572, 542, 5, 9, "rgba(255,255,255,0.8)", 0.4);
      g.strokeStyle = "rgba(140,225,255,0.7)"; g.lineWidth = 2.4;
      g.beginPath(); g.ellipse(580, 570, 30, 7, 0, 0, 7); g.stroke();
    }
    // planters right
    for (const x of [556, 612]) {
      poly([[x - 24, 566], [x + 24, 566], [x + 18, 532], [x - 18, 532]], "#8a94b8");
      circ(x, 518, 19, "#5ea86e"); circ(x - 15, 528, 13, "#4c9a5c"); circ(x + 15, 528, 13, "#6ab87a");
      flower(x, 506, 0.8, "#ff9ad8");
    }
  });

/* ================= GAME ENGINE ================= */
const MODES = {
  relaxed: { label: "Relaxed", time: 0,   hints: 5, radius: 1.0,  misclick: -25, hintCost: 50 },
  timed:   { label: "Timed",   time: 180, hints: 3, radius: 0.92, misclick: -40, hintCost: 75 },
  expert:  { label: "Expert",  time: 150, hints: 0, radius: 0.66, misclick: -90, hintCost: 0 },
  daily:   { label: "Daily Seed", time: 240, hints: 2, radius: 0.92, misclick: -40, hintCost: 75 }
};
const SAVE_KEY = "twin-lanterns-atlas-v1";
let save = { stars: {}, best: {}, sound: true, dailyDone: "" };
try { Object.assign(save, JSON.parse(localStorage.getItem(SAVE_KEY) || "{}")); } catch (e) { /* fresh save */ }
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* private mode */ } }
function unlocked(i) { return i < 4 || (save.stars[SCENES[i - 1].id] || 0) > 0; }

const $ = id => document.getElementById(id);
const els = {};
["screen-atlas", "screen-game", "scene-grid", "journal", "atlas-summary",
 "hud-scene", "hud-sub", "remaining", "dots", "stat-score", "stat-combo",
 "stat-clock", "stat-clock-label", "stat-mode", "panel-a", "panel-b",
 "caption-b", "stage", "lens", "lens-canvas", "toast", "btn-hint",
 "hint-count", "btn-blink", "btn-lens", "toolbar-note", "overlay",
 "overlay-stars", "overlay-title", "overlay-sub", "breakdown", "btn-next",
 "btn-sound"].forEach(id => els[id] = $(id));

let mode = "relaxed";
let G = null; // active game state

/* ---------- sound (WebAudio, no assets) ---------- */
let audioCtx = null;
function tone(freq, t0, dur, type, vol) {
  if (!save.sound) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(), gn = audioCtx.createGain();
    o.type = type || "sine"; o.frequency.value = freq;
    gn.gain.setValueAtTime(vol || 0.16, audioCtx.currentTime + t0);
    gn.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + t0 + dur);
    o.connect(gn); gn.connect(audioCtx.destination);
    o.start(audioCtx.currentTime + t0); o.stop(audioCtx.currentTime + t0 + dur);
  } catch (e) { /* audio unavailable */ }
}
const sfx = {
  found: combo => { const base = 523 * Math.pow(1.059, Math.min(combo, 8)); tone(base, 0, 0.16); tone(base * 1.5, 0.07, 0.2); },
  bad: () => tone(150, 0, 0.22, "sawtooth", 0.07),
  hint: () => { tone(880, 0, 0.14); tone(1174, 0.1, 0.18); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.13, 0.34)),
  click: () => tone(660, 0, 0.06, "triangle", 0.08)
};

/* ---------- atlas ---------- */
function buildAtlas() {
  els["scene-grid"].innerHTML = "";
  let totalStars = 0, done = 0;
  SCENES.forEach((sc, i) => {
    const st = save.stars[sc.id] || 0;
    totalStars += st; if (st > 0) done++;
    const card = document.createElement("button");
    card.className = "scene-card" + (unlocked(i) ? "" : " locked");
    card.type = "button";
    if (!unlocked(i)) card.disabled = true;
    const cv = document.createElement("canvas");
    cv.width = 400; cv.height = 300;
    const ctx = cv.getContext("2d");
    ctx.save(); ctx.scale(0.5, 0.5); renderScene(ctx, sc, false, null); ctx.restore();
    card.appendChild(cv);
    const badge = document.createElement("span");
    badge.className = "badge";
    badge.textContent = (i + 1) + " · 12 differences";
    card.appendChild(badge);
    if (!unlocked(i)) {
      const lock = document.createElement("span");
      lock.className = "lock"; lock.textContent = "🔒";
      card.appendChild(lock);
    }
    const meta = document.createElement("div");
    meta.className = "meta";
    const starsHtml = [1, 2, 3].map(k =>
      k <= st ? "★" : '<span class="off">★</span>').join("");
    meta.innerHTML = "<div><h3>" + sc.name + "</h3><p>" + sc.sub + "</p></div>" +
      '<div class="stars">' + starsHtml + "</div>";
    card.appendChild(meta);
    card.addEventListener("click", () => { sfx.click(); startGame(i, mode); });
    els["scene-grid"].appendChild(card);
  });
  const pct = Math.round(done / SCENES.length * 100);
  els["journal"].innerHTML =
    "<div><strong>" + done + " / " + SCENES.length + "</strong><small>scenes charted</small></div>" +
    "<div><strong>★ " + totalStars + " / " + (SCENES.length * 3) + "</strong><small>stars</small></div>" +
    "<div><strong>" + pct + "%</strong><small>atlas complete</small></div>";
  els["atlas-summary"].textContent = done === SCENES.length
    ? "The atlas is complete — every lantern lit. Replay in Expert to gild your stars."
    : "Chart every scene. Earn up to ★★★ in each. Finish a scene to unlock the next.";
  document.querySelectorAll(".mode-card").forEach(b =>
    b.classList.toggle("selected", b.dataset.mode === mode));
}
function showAtlas() {
  stopTimer();
  els["screen-game"].classList.add("hidden");
  els["overlay"].classList.add("hidden");
  els["screen-atlas"].classList.remove("hidden");
  buildAtlas();
  window.scrollTo(0, 0);
}

/* ---------- daily seed ---------- */
function dailySetup() {
  const d = new Date();
  const key = d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
  const r = mulberry32(hashStr("tla-daily-" + key));
  const sceneIdx = Math.floor(r() * SCENES.length);
  const order = SCENES[sceneIdx].diffs.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return { key, sceneIdx, active: new Set(order.slice(0, 8)) };
}

/* ---------- game flow ---------- */
function startGame(sceneIdx, modeKey, daily) {
  const sc = SCENES[sceneIdx];
  const cfg = MODES[modeKey];
  const active = daily ? daily.active : new Set(sc.diffs.map((_, i) => i));
  G = {
    sceneIdx, sc, modeKey, cfg, daily: daily || null, active,
    found: new Set(), score: 0, base: 0, comboBonus: 0, penalties: 0,
    combo: 0, bestCombo: 0, misclicks: 0, hintsLeft: cfg.hints, hintsUsed: 0,
    elapsed: 0, timeLeft: cfg.time, over: false, blink: false,
    lensOn: false, hintIdx: -1, hintUntil: 0, particles: [], marks: [],
    cross: null, startedAt: Date.now()
  };
  els["screen-atlas"].classList.add("hidden");
  els["overlay"].classList.add("hidden");
  els["screen-game"].classList.remove("hidden");
  els["hud-scene"].textContent = sc.name;
  els["hud-sub"].textContent = daily
    ? "Daily Seed · " + daily.key + " · 8 of 12 differences in play"
    : sc.sub + " · find all " + active.size + " differences";
  els["stat-mode"].textContent = cfg.label;
  els["caption-b"].textContent = "Twin — spot the changes";
  els["btn-lens"].classList.remove("active");
  els["btn-lens"].setAttribute("aria-pressed", "false");
  els["lens"].classList.add("hidden");
  updateHud(); drawPanels(); startTimer();
  toast(active.size + " differences hide in " + sc.name + " — good hunting!", "good");
  window.scrollTo(0, 0);
}
function startDaily() {
  const d = dailySetup();
  mode = "daily";
  startGame(d.sceneIdx, "daily", d);
}
let timerId = null;
function startTimer() {
  stopTimer();
  timerId = setInterval(() => {
    if (!G || G.over) return;
    G.elapsed++;
    if (G.cfg.time > 0) {
      G.timeLeft = Math.max(0, G.cfg.time - G.elapsed);
      if (G.timeLeft === 0) { endGame(false); return; }
    }
    updateClock();
  }, 1000);
}
function stopTimer() { if (timerId) { clearInterval(timerId); timerId = null; } }
function fmtTime(s) { return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }
function updateClock() {
  const el = els["stat-clock"];
  if (G.cfg.time > 0) {
    els["stat-clock-label"].textContent = "LEFT";
    el.textContent = fmtTime(G.timeLeft);
    el.classList.toggle("danger", G.timeLeft <= 20);
  } else {
    els["stat-clock-label"].textContent = "TIME";
    el.textContent = fmtTime(G.elapsed);
    el.classList.remove("danger");
  }
}
function updateHud() {
  const left = G.active.size - G.found.size;
  els["remaining"].textContent = left;
  els["stat-score"].textContent = G.score;
  const mult = 1 + Math.min(G.combo, 10) * 0.2;
  els["stat-combo"].textContent = "×" + mult.toFixed(1).replace(/\.0$/, "");
  els["stat-combo"].classList.toggle("hot", G.combo >= 3);
  els["dots"].innerHTML = [...G.active].map(i =>
    '<i class="' + (G.found.has(i) ? "found" : "") + '"></i>').join("");
  els["hint-count"].textContent = G.cfg.hints ? "(" + G.hintsLeft + ")" : "(none)";
  els["btn-hint"].disabled = G.hintsLeft <= 0 || G.over;
  els["toolbar-note"].textContent = G.modeKey === "expert"
    ? "Expert: tight hit-zones, misclicks cost " + (-G.cfg.misclick) + "."
    : "Chain finds for combo bonus · hold B to blink-compare.";
  updateClock();
}
let toastTimer = null;
function toast(msg, kind) {
  const t = els["toast"];
  t.textContent = msg;
  t.className = kind || "";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add("hidden"), 2400);
}

/* ---------- rendering panels + overlays ---------- */
function drawPanel(canvas, alt) {
  const ctx = canvas.getContext("2d");
  renderScene(ctx, G.sc, alt && !G.blink, G.active);
  const now = performance.now();
  // found markers
  for (const i of G.found) {
    const d = G.sc.diffs[i];
    ctx.strokeStyle = "#4fe3c1"; ctx.lineWidth = 4.4;
    ctx.beginPath(); ctx.arc(d.x, d.y, d.r * 0.82, 0, 7); ctx.stroke();
    ctx.strokeStyle = "rgba(10,40,34,0.85)"; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(d.x, d.y, d.r * 0.82, 0, 7); ctx.globalAlpha = 0.25; ctx.stroke();
    ctx.globalAlpha = 1;
    const bx = d.x + d.r * 0.62, by = d.y - d.r * 0.62;
    ctx.fillStyle = "#4fe3c1"; ctx.beginPath(); ctx.arc(bx, by, 13, 0, 7); ctx.fill();
    ctx.strokeStyle = "#0a2e26"; ctx.lineWidth = 3.6; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(bx - 6, by); ctx.lineTo(bx - 1.6, by + 4.6); ctx.lineTo(bx + 6.4, by - 4.6); ctx.stroke();
  }
  // hint pulse
  if (G.hintIdx >= 0 && now < G.hintUntil) {
    const d = G.sc.diffs[G.hintIdx];
    const phase = (now % 700) / 700;
    ctx.strokeStyle = "rgba(255,217,77," + (1 - phase) + ")";
    ctx.lineWidth = 4.4;
    ctx.beginPath(); ctx.arc(d.x, d.y, d.r * (0.7 + phase * 0.9), 0, 7); ctx.stroke();
    ctx.strokeStyle = "#ffd94d"; ctx.lineWidth = 3;
    ctx.setLineDash([7, 7]);
    ctx.beginPath(); ctx.arc(d.x, d.y, d.r * 0.85, 0, 7); ctx.stroke();
    ctx.setLineDash([]);
  }
  // misclick marks
  G.marks = G.marks.filter(m => now - m.at < 650);
  for (const m of G.marks) {
    const a = 1 - (now - m.at) / 650;
    ctx.strokeStyle = "rgba(255,107,138," + a + ")"; ctx.lineWidth = 5; ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(m.x - 13, m.y - 13); ctx.lineTo(m.x + 13, m.y + 13);
    ctx.moveTo(m.x + 13, m.y - 13); ctx.lineTo(m.x - 13, m.y + 13);
    ctx.stroke();
  }
  // particles
  G.particles = G.particles.filter(p => now - p.at < 750);
  for (const p of G.particles) {
    const t = (now - p.at) / 750;
    ctx.globalAlpha = 1 - t;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x + p.vx * t * 90, p.y + p.vy * t * 90 + t * t * 46, 4.4 * (1 - t) + 1, 0, 7);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // keyboard crosshair
  if (G.cross) {
    const { x, y } = G.cross;
    ctx.strokeStyle = "#ffd94d"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, 20, 0, 7); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 30, y); ctx.lineTo(x - 10, y); ctx.moveTo(x + 10, y); ctx.lineTo(x + 30, y);
    ctx.moveTo(x, y - 30); ctx.lineTo(x, y - 10); ctx.moveTo(x, y + 10); ctx.lineTo(x, y + 30);
    ctx.stroke();
    ctx.fillStyle = "#ffd94d"; ctx.beginPath(); ctx.arc(x, y, 3.4, 0, 7); ctx.fill();
  }
  if (G.blink && alt) {
    ctx.fillStyle = "rgba(12,8,26,0.55)";
    ctx.fillRect(0, 0, W, 44);
    ctx.fillStyle = "#ffd94d";
    ctx.font = "bold 24px system-ui,sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("👁 BLINK — showing the original", W / 2, 23);
  }
}
function drawPanels() {
  if (!G) return;
  drawPanel(els["panel-a"], false);
  drawPanel(els["panel-b"], true);
}
let rafId = null;
function animateWhileFx() {
  if (rafId) return;
  const step = () => {
    rafId = null;
    if (!G || els["screen-game"].classList.contains("hidden")) return;
    drawPanels();
    const now = performance.now();
    if (G.particles.length || G.marks.length || now < G.hintUntil)
      rafId = requestAnimationFrame(step);
  };
  rafId = requestAnimationFrame(step);
}

/* ---------- guessing ---------- */
function guess(x, y) {
  if (!G || G.over) return;
  let best = -1, bestDist = 1e9;
  for (const i of G.active) {
    if (G.found.has(i)) continue;
    const d = G.sc.diffs[i];
    const dist = Math.hypot(x - d.x, y - d.y);
    if (dist <= d.r * G.cfg.radius && dist < bestDist) { best = i; bestDist = dist; }
  }
  if (best >= 0) {
    G.found.add(best);
    G.combo++; G.bestCombo = Math.max(G.bestCombo, G.combo);
    const mult = 1 + Math.min(G.combo - 1, 10) * 0.2;
    const gained = Math.round(100 * mult);
    G.base += 100; G.comboBonus += gained - 100; G.score += gained;
    if (G.hintIdx === best) G.hintIdx = -1;
    const d = G.sc.diffs[best];
    for (let k = 0; k < 18; k++) {
      const a = Math.random() * Math.PI * 2, sp = 0.4 + Math.random();
      G.particles.push({ x: d.x, y: d.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.4,
        at: performance.now(), color: ["#4fe3c1", "#ffd94d", "#ffb347", "#ffffff"][k % 4] });
    }
    sfx.found(G.combo);
    const left = G.active.size - G.found.size;
    toast("✓ " + d.label + "  +" + gained + (left ? " · " + left + " to go" : ""), "good");
    updateHud(); drawPanels(); animateWhileFx();
    if (left === 0) setTimeout(() => endGame(true), 650);
  } else {
    G.combo = 0; G.misclicks++;
    G.penalties += -G.cfg.misclick;
    G.score = Math.max(0, G.score + G.cfg.misclick);
    G.marks.push({ x, y, at: performance.now() });
    sfx.bad();
    els["stage"].classList.remove("shake");
    void els["stage"].offsetWidth;
    els["stage"].classList.add("shake");
    toast("✗ Nothing differs there (" + G.cfg.misclick + ")", "bad");
    updateHud(); drawPanels(); animateWhileFx();
  }
}
function useHint() {
  if (!G || G.over || G.hintsLeft <= 0) return;
  const remaining = [...G.active].filter(i => !G.found.has(i));
  if (!remaining.length) return;
  G.hintsLeft--; G.hintsUsed++;
  G.penalties += G.cfg.hintCost;
  G.score = Math.max(0, G.score - G.cfg.hintCost);
  G.hintIdx = remaining[Math.floor(Math.random() * remaining.length)];
  G.hintUntil = performance.now() + 2800;
  sfx.hint();
  toast("💡 A difference glows… (−" + G.cfg.hintCost + ")", "");
  updateHud(); animateWhileFx();
}
function endGame(won) {
  if (!G || G.over) return;
  G.over = true; stopTimer();
  const timeBonus = won && G.cfg.time > 0 ? G.timeLeft * 5 : 0;
  G.score += timeBonus;
  const clicks = G.found.size + G.misclicks;
  const accuracy = clicks ? Math.round(G.found.size / clicks * 100) : 100;
  let stars = 0;
  if (won) {
    stars = 1;
    if (G.misclicks <= 3 && G.hintsUsed <= 1) stars = 2;
    if (G.misclicks <= 1 && G.hintsUsed === 0 && accuracy >= 90) stars = 3;
    if (G.modeKey === "expert" && G.misclicks <= 3) stars = 3;
  }
  if (won && !G.daily) {
    save.stars[G.sc.id] = Math.max(save.stars[G.sc.id] || 0, stars);
    save.best[G.sc.id] = Math.max(save.best[G.sc.id] || 0, G.score);
  }
  if (won && G.daily) save.dailyDone = G.daily.key;
  persist();
  const allDone = SCENES.every(sc => (save.stars[sc.id] || 0) > 0);
  els["overlay-stars"].innerHTML = [1, 2, 3].map(k =>
    k <= stars ? "★" : '<span class="off">★</span>').join("");
  els["overlay-title"].textContent = !won ? "⏰ Time's up!"
    : allDone && !G.daily ? "🏮 Atlas complete!"
    : G.daily ? "📅 Daily Seed solved!" : "Scene complete!";
  els["overlay-sub"].textContent = !won
    ? G.found.size + " of " + G.active.size + " found in " + G.sc.name + ". The twin keeps its secrets… this time."
    : G.sc.name + " · " + G.cfg.label + " · " + fmtTime(G.elapsed) +
      " · best combo ×" + (1 + Math.min(G.bestCombo - 1, 10) * 0.2).toFixed(1).replace(/\.0$/, "");
  const rows = [
    ["Differences found", G.found.size + " / " + G.active.size],
    ["Base points", G.base],
    ["Combo bonus", "+" + G.comboBonus],
    ["Time bonus", "+" + timeBonus],
    ["Misclicks (" + G.misclicks + ") & hints (" + G.hintsUsed + ")", '<span class="neg">−' + G.penalties + "</span>"],
    ["Accuracy", accuracy + "%"]
  ];
  els["breakdown"].innerHTML = rows.map(([k, v]) =>
    "<tr><td>" + k + "</td><td>" + v + "</td></tr>").join("") +
    '<tr class="total"><td>Final score</td><td>' + G.score + "</td></tr>";
  const nextIdx = G.sceneIdx + 1;
  els["btn-next"].style.display = (!G.daily && nextIdx < SCENES.length) ? "" : "none";
  els["btn-next"].textContent = "Next scene →";
  els["overlay"].classList.remove("hidden");
  if (won) sfx.win();
  updateHud();
}

/* ---------- input ---------- */
function panelPos(canvas, ev) {
  const r = canvas.getBoundingClientRect();
  return { x: (ev.clientX - r.left) / r.width * W, y: (ev.clientY - r.top) / r.height * H };
}
for (const id of ["panel-a", "panel-b"]) {
  els[id].addEventListener("pointerdown", ev => {
    const p = panelPos(els[id], ev);
    guess(p.x, p.y);
  });
  els[id].addEventListener("pointermove", ev => {
    if (!G || !G.lensOn) return;
    const p = panelPos(els[id], ev);
    const stageR = els["stage"].getBoundingClientRect();
    const lens = els["lens"];
    lens.style.left = (ev.clientX - stageR.left - 110) + "px";
    lens.style.top = (ev.clientY - stageR.top - 110) + "px";
    const lc = els["lens-canvas"].getContext("2d");
    const zoom = 2.3, src = 220 / zoom;
    lc.fillStyle = "#0d0a1a"; lc.fillRect(0, 0, 220, 220);
    lc.drawImage(els[id], p.x - src / 2, p.y - src / 2, src, src, 0, 0, 220, 220);
    lc.strokeStyle = "rgba(255,217,77,0.9)"; lc.lineWidth = 2;
    lc.beginPath(); lc.moveTo(110, 92); lc.lineTo(110, 128);
    lc.moveTo(92, 110); lc.lineTo(128, 110); lc.stroke();
  });
  els[id].addEventListener("pointerleave", () => els["lens"].classList.add("hidden"));
  els[id].addEventListener("pointerenter", () => {
    if (G && G.lensOn) els["lens"].classList.remove("hidden");
  });
}
function setBlink(on) {
  if (!G || G.blink === on) return;
  G.blink = on;
  els["btn-blink"].classList.toggle("active", on);
  els["caption-b"].textContent = on ? "Blink — original overlaid" : "Twin — spot the changes";
  drawPanels();
}
function setLens(on) {
  if (!G) return;
  G.lensOn = on;
  els["btn-lens"].classList.toggle("active", on);
  els["btn-lens"].setAttribute("aria-pressed", String(on));
  if (!on) els["lens"].classList.add("hidden");
  toast(on ? "🔍 Magnifier on — hover a painting" : "Magnifier off", "");
}
els["btn-hint"].addEventListener("click", useHint);
els["btn-lens"].addEventListener("click", () => setLens(!G.lensOn));
for (const evName of ["pointerdown", "pointerup", "pointerleave", "pointercancel"])
  els["btn-blink"].addEventListener(evName, () => setBlink(evName === "pointerdown"));
$("btn-back").addEventListener("click", showAtlas);
$("btn-atlas").addEventListener("click", showAtlas);
$("btn-overlay-atlas").addEventListener("click", showAtlas);
$("btn-daily").addEventListener("click", () => { sfx.click(); startDaily(); });
$("btn-restart").addEventListener("click", () => {
  if (G) startGame(G.sceneIdx, G.modeKey, G.daily);
});
$("btn-replay").addEventListener("click", () => {
  if (G) startGame(G.sceneIdx, G.modeKey, G.daily);
});
els["btn-next"].addEventListener("click", () => {
  if (G && G.sceneIdx + 1 < SCENES.length) startGame(G.sceneIdx + 1, G.modeKey === "daily" ? "relaxed" : G.modeKey);
});
function syncSoundBtn() {
  els["btn-sound"].textContent = save.sound ? "🔊 Sound" : "🔇 Muted";
  els["btn-sound"].setAttribute("aria-pressed", String(save.sound));
}
els["btn-sound"].addEventListener("click", () => {
  save.sound = !save.sound; persist(); syncSoundBtn();
  if (save.sound) sfx.click();
});
document.querySelectorAll(".mode-card").forEach(b =>
  b.addEventListener("click", () => {
    mode = b.dataset.mode;
    sfx.click();
    if (mode === "daily") { startDaily(); return; }
    buildAtlas();
    toast(MODES[mode].label + " mode — pick a scene", "good");
  }));
document.addEventListener("keydown", ev => {
  if (els["screen-game"].classList.contains("hidden") || !G) return;
  const k = ev.key.toLowerCase();
  if (k === "h") useHint();
  else if (k === "b") setBlink(true);
  else if (k === "m") setLens(!G.lensOn);
  else if (k === "escape") showAtlas();
  else if (k.startsWith("arrow")) {
    ev.preventDefault();
    G.cross = G.cross || { x: W / 2, y: H / 2 };
    const step = ev.shiftKey ? 42 : 14;
    if (k === "arrowleft") G.cross.x = Math.max(0, G.cross.x - step);
    if (k === "arrowright") G.cross.x = Math.min(W, G.cross.x + step);
    if (k === "arrowup") G.cross.y = Math.max(0, G.cross.y - step);
    if (k === "arrowdown") G.cross.y = Math.min(H, G.cross.y + step);
    drawPanels();
  } else if (k === "enter" && G.cross) {
    guess(G.cross.x, G.cross.y);
  }
});
document.addEventListener("keyup", ev => {
  if (ev.key.toLowerCase() === "b") setBlink(false);
});

/* ---------- screenshot staging + self-verification ----------
   ?shot=1..4 stages deterministic demo states for the entry screenshots.
   ?verify=1 renders every scene both ways and reports, per difference,
   how many pixels actually change inside its hit-zone. */
function stageShot(n) {
  save.sound = false;
  if (n === 3) {
    save.stars = {};
    SCENES.forEach((sc, i) => { if (i < 9) save.stars[sc.id] = [3, 3, 2, 3, 2, 3, 1, 2, 3][i]; });
    mode = "timed";
    showAtlas();
    return;
  }
  if (n === 1) {
    startGame(0, "timed");
    G.elapsed = 47; G.timeLeft = 133;
    [0, 1, 3, 4, 7].forEach(i => { G.found.add(i); });
    G.combo = 5; G.bestCombo = 5; G.base = 500; G.comboBonus = 200; G.score = 700;
    G.hintIdx = 2; G.hintUntil = performance.now() + 60000;
    updateHud(); drawPanels();
  } else if (n === 2) {
    startGame(12, "expert");
    G.elapsed = 63; G.timeLeft = 87;
    [0, 2, 5].forEach(i => G.found.add(i));
    G.combo = 3; G.bestCombo = 3; G.base = 300; G.comboBonus = 60; G.score = 360;
    G.cross = { x: 620, y: 200 };
    setBlink(true);
    updateHud(); drawPanels();
  } else if (n === 4) {
    startGame(12, "daily", dailySetup());
    G.sc = SCENES[12]; G.sceneIdx = 12;
    G.active = new Set([0, 1, 2, 3, 4, 5, 6, 7]);
    G.active.forEach(i => G.found.add(i));
    G.elapsed = 96; G.timeLeft = 144;
    G.base = 800; G.comboBonus = 560; G.bestCombo = 8; G.combo = 8;
    G.score = 1360; G.misclicks = 1; G.penalties = 40; G.hintsUsed = 0;
    els["hud-scene"].textContent = G.sc.name;
    els["hud-sub"].textContent = "Daily Seed · 8 of 12 differences in play";
    updateHud(); drawPanels();
    endGame(true);
  }
}
function verifyAll() {
  const a = document.createElement("canvas"); a.width = W; a.height = H;
  const b = document.createElement("canvas"); b.width = W; b.height = H;
  const report = { scenes: SCENES.length, totalDiffs: 0, weak: [] };
  for (const sc of SCENES) {
    report.totalDiffs += sc.diffs.length;
    renderScene(a.getContext("2d"), sc, false, null);
    const da = a.getContext("2d").getImageData(0, 0, W, H).data;
    sc.diffs.forEach((d, i) => {
      renderScene(b.getContext("2d"), sc, true, new Set([i]));
      const db = b.getContext("2d").getImageData(0, 0, W, H).data;
      let changed = 0, far = 0;
      const farR = Math.max(d.r * 2.4, 110);
      for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) {
        const o = (y * W + x) * 4;
        if (Math.abs(da[o] - db[o]) + Math.abs(da[o + 1] - db[o + 1]) + Math.abs(da[o + 2] - db[o + 2]) <= 60) continue;
        changed++;
        if (Math.hypot(x - d.x, y - d.y) > farR) far++;
      }
      if (changed < 60) report.weak.push(sc.id + "#" + i + " " + d.label + " changed=" + changed);
      if (far > 260) report.weak.push(sc.id + "#" + i + " " + d.label + " FAR=" + far);
    });
  }
  document.title = "VERIFY " + JSON.stringify(report);
  document.body.innerHTML = "<pre id='verify-report'>" + JSON.stringify(report, null, 2) + "</pre>";
}

/* ---------- boot ---------- */
syncSoundBtn();
const params = new URLSearchParams(location.search);
if (params.has("verify")) verifyAll();
else if (params.has("shot")) stageShot(parseInt(params.get("shot"), 10) || 1);
else showAtlas();
window.__TLA = { SCENES, renderScene, MODES };
