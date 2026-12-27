// 蕎麦だけで描く。名前、作品をつなぐ束、売上の棒は、すべて同じ色と太さの麺
const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const INK = css("--rim"), SOBA = css("--noodle"), LIGHT = css("--shine");
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x) => Math.max(0, Math.min(1, x)), ease = (x) => x * x * (3 - 2 * x);
// 毎回同じ形になる乱数
const rng = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
const LANES = 9;
const laneW = () => (innerWidth > 820 ? 13 : 8.5);
const columnX = () => innerWidth * (innerWidth > 820 ? .36 : .5);

// 点をなめらかな曲線でつなぎ、n 個の点を等間隔に取り直す
function curve(pts, n) {
  const d = [], at = (i) => pts[Math.max(0, Math.min(pts.length - 1, i))];
  for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < 24; k++) {
    const t = k / 24, [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d.push([0, 1].map((j) => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - e[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + e[j]) * t ** 3)));
  }
  d.push(pts.at(-1));
  const L = [0]; for (let i = 1; i < d.length; i++) L.push(L[i - 1] + Math.hypot(d[i][0] - d[i - 1][0], d[i][1] - d[i - 1][1]));
  const out = []; let j = 1;
  for (let i = 0; i < n; i++) { const t = L.at(-1) * i / (n - 1); while (j < L.length - 1 && L[j] < t) j++; const q = (t - L[j - 1]) / (L[j] - L[j - 1] || 1); out.push([lerp(d[j - 1][0], d[j][0], q), lerp(d[j - 1][1], d[j][1], q)]); }
  return out;
}
const normal = (p, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [-y / l, x / l]; };

/* ---- 名前 ---- */
let bites = 0;
(() => {
  const GLYPHS = [
    [[[17, 10], [12, 34], [12, 62], [15, 82], [23, 94]], [[42, 20], [64, 21], [90, 17]], [[41, 45], [64, 46], [92, 42]], [[67, 19], [68, 46], [67, 74], [57, 90], [41, 86], [44, 72], [62, 71], [78, 78], [93, 91]]],
    [[[27, 12], [22, 32], [23, 48], [31, 62]], [[68, 9], [75, 36], [70, 66], [42, 95]]],
    [[[37, 6], [50, 12], [64, 14]], [[22, 38], [48, 35], [73, 31], [50, 57], [16, 92], [42, 64], [57, 62], [61, 80], [72, 91], [92, 87]]],
  ];
  const cv = document.getElementById("name"), g = cv.getContext("2d"), hero = document.getElementById("hero"), hint = document.getElementById("hint"), who = document.querySelector(".who");
  let W, H, D, S = [], thick, mouse = { x: -1e4, y: -1e4, vx: 0, vy: 0 }, grab = null, words = [];
  function build() {
    W = cv.clientWidth; H = cv.clientHeight; D = Math.min(devicePixelRatio || 1, 2); cv.width = W * D; cv.height = H * D;
    // 狭い画面では、上の注意書きと下の肩書きのあいだに3文字を収める
    const wide = W > 820, r = rng(7), top = hint.offsetTop + hint.offsetHeight + 8, size = wide ? Math.min(W * .315, H * .8) : Math.min(W * .86, (who.offsetTop - top) / 3.04), lanes = 6;
    const gap = size * (wide ? .0265 : .026); thick = gap * .92; S = [];
    GLYPHS.forEach((G, gi) => {
      const ox = wide ? W / 2 + (gi - 1) * size * 1.0 - size / 2 : W / 2 - size / 2, oy = wide ? (H - size) * .4 : top + gi * size * 1.03;
      for (const stroke of G) {
        const n = 16 + stroke.length * 4, c = curve(stroke.map(([x, y]) => [ox + x / 100 * size, oy + y / 100 * size]), n);
        for (let l = 0; l < lanes; l++) {
          const off = (l - (lanes - 1) / 2) * gap, w1 = r() * 6, w2 = r() * 6, cut = [-r() * gap * 2.6, r() * gap * 2.6];
          const home = c.map((p, i) => { const [nx, ny] = normal(c, i), u = i / (n - 1), o = off + Math.sin(u * 7 + w1) * gap * .42, e = i === 0 ? cut[0] : i === n - 1 ? cut[1] : 0; return [p[0] + nx * o + ny * e, p[1] + ny * o - nx * e + Math.sin(u * 5 + w2) * gap * .2]; });
          S.push({ home, p: home.map(([x, y]) => ({ x, y, vx: 0, vy: 0 })), lane: S.length % LANES, gone: 0, order: r(), delay: r() * .28 });
        }
      }
    });
    S.sort((a, b) => a.order - b.order);
  }
  const prog = () => clamp((scrollY - innerHeight * .08) / (hero.offsetHeight - innerHeight * 1.12));
  function target(s, i, p) {
    const q = ease(clamp((p - s.delay) / .68)); if (!q) return s.home[i];
    const n = s.home.length, lw = laneW(), x = columnX() + (s.lane - (LANES - 1) / 2) * lw, y = lerp(-H * .25, H * 1.25, i / (n - 1));
    // 下端は次の画面の束とつながるので、揺れは上に行くほど大きくする
    const sway = clamp((H - y) / (H * .6)) * lw * 2.2 * Math.sin(y / H * 5 + s.lane * 1.9 + s.delay * 9);
    return [lerp(s.home[i][0], x + sway, q) + Math.sin(q * Math.PI) * Math.sin(i * .5 + s.lane) * 40, lerp(s.home[i][1], y, q)];
  }
  function step(p, now) {
    for (const s of S) {
      if (s.gone) {
        if (now - s.gone > 2600) { s.gone = 0; s.p.forEach((a, i) => { a.x = s.home[i][0]; a.y = -80 - i * 14; a.vx = a.vy = 0; }); }
        else { s.p.forEach((a, i) => { const t = i ? s.p[i - 1] : { x: s.mx, y: -300 }; a.x += (t.x - a.x) * .5; a.y += (t.y - a.y) * .5; }); }
        continue;
      }
      const held = grab ? grab.set.get(s) : undefined;
      s.p.forEach((a, i) => {
        const [tx, ty] = target(s, i, p); let k = held !== undefined ? .012 : .055 + p * .12;
        a.vx += (tx - a.x) * k; a.vy += (ty - a.y) * k;
        if (held === undefined && !p) { const dx = a.x - mouse.x, dy = a.y - mouse.y, d2 = dx * dx + dy * dy, R = thick * 4.2; if (d2 < R * R) { const f = 1 - Math.sqrt(d2) / R; a.vx += mouse.vx * f * .16; a.vy += mouse.vy * f * .16; } }
      });
      // 隣の点に引かれるので、つまむと全体が付いてくる
      const st = held !== undefined ? .34 : .1;
      for (let i = 0; i < s.p.length; i++) { const a = s.p[i], l = s.p[i - 1] || a, r = s.p[i + 1] || a, h = s.home, hx = ((h[i - 1] || h[i])[0] + (h[i + 1] || h[i])[0]) / 2 - h[i][0], hy = ((h[i - 1] || h[i])[1] + (h[i + 1] || h[i])[1]) / 2 - h[i][1], m = 1 - p; a.vx += ((l.x + r.x) / 2 - a.x - hx * m) * st; a.vy += ((l.y + r.y) / 2 - a.y - hy * m) * st; }
      for (const a of s.p) { a.vx *= .82; a.vy *= .82; a.x += a.vx; a.y += a.vy; }
      if (held !== undefined) { const a = s.p[held]; a.x = mouse.x + grab.off.get(s); a.y = mouse.y; a.vx = a.vy = 0; for (const [d, f] of [[1, .55], [2, .25]]) for (const j of [held - d, held + d]) if (s.p[j]) { s.p[j].x = lerp(s.p[j].x, a.x, f * .5); s.p[j].y = lerp(s.p[j].y, a.y, f * .5); } }
    }
    mouse.vx *= .8; mouse.vy *= .8;
  }
  function line(p) { g.beginPath(); g.moveTo(p[0].x, p[0].y); for (let i = 1; i < p.length - 1; i++) g.quadraticCurveTo(p[i].x, p[i].y, (p[i].x + p[i + 1].x) / 2, (p[i].y + p[i + 1].y) / 2); g.lineTo(p.at(-1).x, p.at(-1).y); }
  function draw(p, now) {
    g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(0, 0, W, H); g.lineCap = "butt"; g.lineJoin = "round";
    const t = lerp(thick, laneW() * .92, ease(p)), rim = W > 820 ? 2.6 : 1.8;
    for (const s of S) { line(s.p); g.strokeStyle = INK; g.lineWidth = t + rim; g.stroke(); g.strokeStyle = SOBA; g.lineWidth = t - rim; g.stroke(); g.strokeStyle = LIGHT; g.lineWidth = Math.max(1, t * .2); g.stroke(); }
    words = words.filter((w) => now - w.t < 900);
    for (const w of words) { g.font = `700 ${W > 820 ? 58 : 36}px "BIZ UDPGothic",sans-serif`; g.textAlign = "center"; g.lineWidth = 12; g.strokeStyle = "#fff"; const y = w.y - (now - w.t) * .09; g.strokeText(w.s, w.x, y); g.fillStyle = INK; g.fillText(w.s, w.x, y); }
  }
  const pos = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.addEventListener("pointerdown", (e) => {
    if (prog() > .05) return; [mouse.x, mouse.y] = pos(e); const R = thick * 3.2, set = new Map(), off = new Map();
    S.forEach((s, k) => { if (s.gone) return; let b = R, i = -1; s.p.forEach((a, j) => { const d = Math.hypot(a.x - mouse.x, a.y - mouse.y); if (d < b) { b = d; i = j; } }); if (i >= 0) { set.set(s, i); off.set(s, (k % 5 - 2) * thick * .4); } });
    if (set.size) { grab = { set, off, x: mouse.x, y: mouse.y }; cv.setPointerCapture(e.pointerId); cv.classList.add("on"); }
  });
  cv.addEventListener("pointermove", (e) => { const [x, y] = pos(e); if (mouse.x > -9e3) { mouse.vx = Math.max(-40, Math.min(40, x - mouse.x)); mouse.vy = Math.max(-40, Math.min(40, y - mouse.y)); } mouse.x = x; mouse.y = y; });
  cv.addEventListener("pointerleave", () => { if (!grab) mouse.x = -1e4; });
  const drop = () => {
    if (!grab) return; const far = Math.hypot(mouse.x - grab.x, mouse.y - grab.y) > Math.min(W, H) * .16;
    if (far) { const now = performance.now(); for (const s of grab.set.keys()) { s.gone = now; s.mx = mouse.x; } bites++; words.push({ s: ["ずずっ", "ずるずるっ", "つるっ"][bites % 3], x: Math.max(120, Math.min(W - 120, mouse.x)), y: Math.max(90, mouse.y), t: now }); }
    grab = null; cv.classList.remove("on");
  };
  cv.addEventListener("pointerup", drop); cv.addEventListener("pointercancel", () => { grab = null; cv.classList.remove("on"); });
  let acc = 0, prev = 0;
  function loop(now) {
    if (scrollY < hero.offsetHeight) {
      const p = prog(); who.style.opacity = hint.style.opacity = 1 - clamp(p * 5);
      acc = Math.min(50, acc + now - prev);
      if (still) { for (const s of S) if (s.gone) { if (now - s.gone > 2600) s.gone = 0; } if (!grab) S.forEach((s) => s.p.forEach((a, i) => { [a.x, a.y] = target(s, i, p); if (s.gone) a.y = -200; })); else step(p, now); }
      else while (acc >= 16) { step(p, now); acc -= 16; }
      draw(p, now);
    }
    prev = now; requestAnimationFrame(loop);
  }
  let lw = 0; const size = () => { if (innerWidth !== lw || innerWidth > 820) { lw = innerWidth; build(); } };
  addEventListener("resize", size); size(); document.fonts.ready.then(build); requestAnimationFrame(loop);
  window.__name = () => ({ n: S.length, gone: S.filter((s) => s.gone).length, bites, a: S[0].p[3], mid: S.find((s) => !s.gone).p[8] });
})();

/* ---- 作品をつないで猪口に入る束 ---- */
(() => {
  const main = document.getElementById("main"), svg = document.getElementById("noodle");
  function draw() {
    const m = main.getBoundingClientRect(), W = m.width, wide = innerWidth > 820, lw = laneW(), r = rng(11);
    const box = (e) => { const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, t: b.top - m.top, b: b.bottom - m.top }; };
    const x0 = columnX(), P = [[x0, -4], [x0, 60]];
    for (const e of document.querySelectorAll(".pic")) { const b = box(e); P.push([b.x, b.t + 20], [b.x, b.b - 20]); }
    const cup = box(document.getElementById("cup")), me = box(document.querySelector(".me-in")), side = W + 110;
    // 狭い画面では、文章に重ならないように一度画面の外へ出す
    if (!wide) P.push([side, me.t], [side, me.b - 60], [W * .72, me.b + 70], [cup.x, cup.t - 40]);
    P.push([cup.x, cup.t + 130], [cup.x, cup.t + 170]);
    const c = curve(P, Math.round(m.height / 9)), out = [];
    for (const l of [0, 4, 8, 2, 6, 1, 5, 3, 7]) {
      const w1 = r() * 6, w2 = r() * 6, d = c.map((p, i) => { const [nx, ny] = normal(c, i), damp = Math.min(1, i / 40), o = (l - (LANES - 1) / 2) * lw + damp * (Math.sin(i * .045 + w1) * lw * 1.3 + Math.sin(i * .017 + w2) * lw * 1.1); return `${(p[0] - nx * o).toFixed(1)} ${(p[1] - ny * o).toFixed(1)}`; }).join("L");
      const rim = wide ? 2.6 : 1.8, t = lw * .92;
      out.push(`<path d="M${d}" stroke="${INK}" stroke-width="${t + rim}"/><path d="M${d}" stroke="${SOBA}" stroke-width="${t - rim}"/><path d="M${d}" stroke="${LIGHT}" stroke-width="${t * .2}"/>`);
    }
    svg.setAttribute("viewBox", `0 0 ${W} ${m.height}`); svg.innerHTML = `<g fill="none" stroke-linejoin="round">${out.join("")}</g>`;
  }
  new ResizeObserver(draw).observe(main); document.fonts.ready.then(draw);
})();

/* ---- MMM。売上 = 切片とトレンド + 季節性 + Σ β Hill(Adstock(広告費)) + ノイズ を計算して積み上げる ---- */
(() => {
  const svg = document.getElementById("mmm"), N = 78, r = rng(23);
  const adstock = (x, a) => { let c = 0; return x.map((v) => (c = v + a * c)); };
  const hill = (x, K, S) => x.map((v) => v ** S / (K ** S + v ** S));
  const weeks = (f) => Array.from({ length: N }, (_, t) => f(t));
  // 広告費。数式の広告の項と同じ緑の系統で塗る。テレビは短期集中、ウェブは出し続ける、チラシは月1回
  const media = [
    { name: "テレビ", color: css("--ad1"), x: weeks((t) => ([[8, 12], [34, 39], [60, 64]].some(([a, b]) => t >= a && t < b) ? 1 : 0)), a: .72, K: 1.6, S: 1.7, beta: 34 },
    { name: "ウェブ", color: css("--ad2"), x: weeks((t) => .45 + t / N * .75 + r() * .3), a: .3, K: 1.2, S: 1.3, beta: 34 },
    { name: "チラシ", color: css("--ad3"), x: weeks((t) => (t % 9 === 4 ? 1 : 0)), a: .35, K: .8, S: 1.4, beta: 19 },
  ];
  const layers = [
    { name: "ベース", color: css("--base"), v: weeks((t) => 34 + t * .16) },
    { name: "季節性", color: css("--seas"), v: weeks((t) => 12 + 9 * Math.sin(t / 52 * 6.283 - 1.2)) },
    ...media.map((m) => ({ ...m, v: hill(adstock(m.x, m.a), m.K, m.S).map((h) => h * m.beta) })),
  ];
  const W = 1000, H = innerWidth > 820 ? 440 : 620, X = (t) => t / (N - 1) * W, Y = (v) => H - v / 138 * H;
  let low = weeks(() => 0), out = "";
  const labels = { "ベース": 24, "季節性": 23, "テレビ": 37, "ウェブ": 70 }, size = innerWidth > 820 ? 22 : 30;
  let texts = "";
  for (const l of layers) {
    const top = low.map((b, t) => b + l.v[t]);
    out += `<path fill="${l.color}" d="M${top.map((v, t) => `${X(t).toFixed(1)} ${Y(v).toFixed(1)}`).join("L")}L${low.map((v, t) => `${X(t).toFixed(1)} ${Y(v).toFixed(1)}`).reverse().join("L")}Z"/>`;
    const at = labels[l.name];
    if (at) texts += `<text x="${X(at)}" y="${Y((low[at] + top[at]) / 2) + size * .36}" fill="${l.name === "テレビ" ? "#fff" : INK}">${l.name}</text>`;
    low = top;
  }
  const f = layers.at(-1), k = 49; // チラシは細いので、線を引いて外に名前を置く
  const fy = Y(low[k] - f.v[k] / 2);
  const sales = low.map((v, t) => [X(t), Y(v + (r() - .5) * 9)]), d = curve(sales, 400).map((p) => p.map((n) => n.toFixed(1)).join(" ")).join("L"), w = innerWidth > 820 ? 11 : 16;
  out += `<g fill="none" stroke-linejoin="round"><path d="M${d}" stroke="${INK}" stroke-width="${w + 4}"/><path d="M${d}" stroke="${SOBA}" stroke-width="${w - 1}"/><path d="M${d}" stroke="${LIGHT}" stroke-width="${w * .22}"/></g>`;
  const ty = H * .13;
  texts += `<path d="M${X(k)} ${fy}V${ty + 12}" stroke="${INK}" stroke-width="3"/><circle cx="${X(k)}" cy="${fy}" r="6" fill="${INK}"/><text x="${X(k)}" y="${ty}" fill="${INK}">チラシ</text>`;
  texts += `<text x="28" y="${H * .2}" fill="${INK}" text-anchor="start" style="font-size:${size * 1.35}px">売上</text><path d="M${28 + size * 1.35} ${H * .2 + 14}L${sales[4][0]} ${sales[4][1] - 16}" stroke="${INK}" stroke-width="3"/>`;
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  svg.innerHTML = `${out}<g text-anchor="middle" font-family="BIZ UDPGothic,sans-serif" font-weight="700" font-size="${size}">${texts}</g>`;
})();

/* ---- AutoFill。画面に入るたびに、空のフォームから見せる ---- */
new IntersectionObserver(([e]) => e.target.classList.toggle("go", e.isIntersecting), { threshold: .6 }).observe(document.querySelector(".af"));
