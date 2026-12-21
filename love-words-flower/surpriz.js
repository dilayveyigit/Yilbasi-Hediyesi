// ===== AYARLAR (her şeyi buradan yönetebilirsin) =====
const CONFIG = {
  flowerUrl: "./love-flower-standalone.html",
  // Çiçek yaklaşık 30 saniyede tamamen açılıyor.
  // Hızlı test için burayı geçici olarak 3000 yapabilirsin.
  noteDelayMs: 30000,
  noteText:
    "Herkes yeni yıla girsin, sen benim tüm yıllarıma... 2027'de mesafeler kısalır, yerin hiç değişmez. İyi ki varsın, bir tanem.",
  // Şarkıyı seçince dosyayı bu klasöre koyup burayı "./muzik.mp3" yap.
 musicSrc: "./sarki1.mp3",
musicVolume: 0.45, // 0 ile 1 arası (0.35–0.50 genelde ideal)
};

// Çiçeğin kendi src/phrases.json dosyasındaki çok dilli "Seni seviyorum" cümleleri
const AMBIENT_PHRASES = [
  { text: "Seni seviyorum", lang: "latin" },
  { text: "I Love You", lang: "latin" },
  { text: "Je t'aime", lang: "latin" },
  { text: "Te amo", lang: "latin" },
  { text: "Ti amo", lang: "latin" },
  { text: "Ich liebe dich", lang: "latin" },
  { text: "Eu te amo", lang: "latin" },
  { text: "Ik hou van jou", lang: "latin" },
  { text: "Aku cinta kamu", lang: "latin" },
  { text: "Σ' αγαπώ", lang: "greek" },
  { text: "Я тебя люблю", lang: "cyrillic" },
  { text: "愛してる", lang: "cjk" },
  { text: "사랑해", lang: "cjk" },
  { text: "我爱你", lang: "cjk" },
  { text: "我愛你", lang: "cjk" },
  { text: "أحبك", lang: "arabic", rtl: true },
];

// ===== DOM Elemanları =====
const introScreen = document.getElementById("intro-screen");
const introAmbient = document.getElementById("intro-ambient");
const introDate = document.getElementById("intro-date");
const openEnvelopeBtn = document.getElementById("open-envelope");
const envelopeFloat = document.querySelector(".envelope-float");
const introTitle = document.getElementById("intro-title");
const envelopeSeal = openEnvelopeBtn.querySelector(".envelope-seal");
const flowerFrame = document.getElementById("flower-frame");
const hud = document.getElementById("hud");
const openNoteBtn = document.getElementById("open-note-btn");
const replayBtn = document.getElementById("replay-btn");
const musicToggleBtn = document.getElementById("music-toggle");
const noteOverlay = document.getElementById("note-overlay");
const noteAmbient = document.getElementById("note-ambient");
const noteCard = document.getElementById("note-card");
const noteYearEl = document.getElementById("note-year");
const noteTextEl = document.getElementById("note-text");
const closeNoteBtn = document.getElementById("close-note-btn");
const bgMusic = document.getElementById("bg-music");
const particleCanvas = document.getElementById("particle-canvas");
const pCtx = particleCanvas.getContext("2d");

const introACtx = introAmbient.getContext("2d");
const noteACtx = noteAmbient.getContext("2d");

// ===== Not Metnini + Sondaki Kalbi Yerleştir =====
function renderNoteContent() {
  noteTextEl.textContent = CONFIG.noteText + "\u00A0";
  const heartSpan = document.createElement("span");
  heartSpan.id = "note-heart";
  heartSpan.className = "note-heart";
  heartSpan.setAttribute("aria-hidden", "true");
  heartSpan.innerHTML =
    '<svg viewBox="0 0 24 24" fill="currentColor">' +
    '<path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>' +
    "</svg>";
  noteTextEl.appendChild(heartSpan);
}
renderNoteContent();

// ===== Durum Değişkenleri =====
let hasStarted = false;
let hasRevealed = false;
let isFlowerLoaded = false;
let vortexMinDone = false;
let isNoteReady = false;
let isNoteOpen = false;
let isNoteTransitioning = false;
let isMusicMuted = false;

let noteTimer = null;
let noteRevealTimer = null;
let noteCloseTimer = null;
let vortexStartTimer = null;
let vortexMinTimer = null;
let revealFallbackTimer = null;

// ===== Tuval Boyutlandırma =====
let vw = window.innerWidth;
let vh = window.innerHeight;

function setupCanvasSize(canvas, ctx) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(vw * dpr);
  canvas.height = Math.floor(vh * dpr);
  canvas.style.width = `${vw}px`;
  canvas.style.height = `${vh}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function resizeAllCanvases() {
  vw = window.innerWidth;
  vh = window.innerHeight;
  setupCanvasSize(particleCanvas, pCtx);
  setupCanvasSize(introAmbient, introACtx);
  setupCanvasSize(noteAmbient, noteACtx);
}
resizeAllCanvases();
window.addEventListener("resize", resizeAllCanvases);

// ===== Hazır Işık Sprite'ları =====
function createGlowSprite(inner, mid, outer) {
  const s = 32;
  const c = document.createElement("canvas");
  c.width = s;
  c.height = s;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, inner);
  g.addColorStop(0.32, mid);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  return c;
}

const SPRITES = {
  blush: createGlowSprite("#ffffff", "rgba(255, 225, 236, 0.92)", "rgba(255, 179, 200, 0)"),
  rose: createGlowSprite("#fff0f5", "rgba(255, 117, 159, 0.92)", "rgba(230, 57, 99, 0)"),
  gold: createGlowSprite("#fff9ed", "rgba(255, 226, 184, 0.9)", "rgba(255, 200, 140, 0)"),
  seal: createGlowSprite("#ffd9e4", "rgba(235, 58, 102, 0.95)", "rgba(157, 23, 57, 0)"),
};

// ===== 1) Arka Plan Çok Dilli Yazı + Altın Toz Motoru =====
let ambientMode = "intro"; // "intro" | "note" | "off"
let ambientRafId = null;
let ambientLastTime = 0;
let ambientPhrases = [];
let ambientDust = [];
let phraseCursor = 0;

function getPhraseFont(item, size) {
  if (item.lang === "cjk" || item.lang === "arabic") {
    return `400 ${size}px "Plus Jakarta Sans", system-ui, sans-serif`;
  }
  return `italic 400 ${size}px "Cormorant Garamond", Georgia, serif`;
}

function pickAmbientPosition(mode) {
  const cx = vw / 2;
  const cy = vh / 2;
  const isNarrow = vw < 620;

  for (let attempt = 0; attempt < 24; attempt++) {
    const x = 36 + Math.random() * Math.max(40, vw - 72);
    const y = 32 + Math.random() * Math.max(40, vh - 64);

    if (mode === "intro") {
      const exX = Math.min(vw * 0.25, 195);
      const exY = 165;
      if (Math.abs(x - cx) < exX && Math.abs(y - cy) < exY) continue;
    } else if (mode === "note") {
      if (isNarrow) {
        if (Math.abs(y - cy) < Math.min(vh * 0.26, 175)) continue;
      } else {
        const exX = Math.min(vw * 0.34, 290);
        const exY = 185;
        if (Math.abs(x - cx) < exX && Math.abs(y - cy) < exY) continue;
      }
    }
    return { x, y };
  }
  return {
    x: 40 + Math.random() * Math.max(40, vw - 80),
    y: Math.random() < 0.5 ? 40 + Math.random() * 90 : vh - 40 - Math.random() * 90,
  };
}

function createAmbientPhrase(mode, prewarm = false) {
  const item = AMBIENT_PHRASES[phraseCursor % AMBIENT_PHRASES.length];
  phraseCursor += 1;
  const pos = pickAmbientPosition(mode);
  const size = (vw < 600 ? 14 : 16) + Math.random() * (vw < 600 ? 8 : 13);
  const life = 9 + Math.random() * 8;
  const isGold = Math.random() < 0.36;

  return {
    item,
    x: pos.x,
    y: pos.y,
    vx: (Math.random() < 0.5 ? 1 : -1) * (5 + Math.random() * 8),
    vy: -3 - Math.random() * 6,
    size,
    maxAlpha: mode === "note" ? 0.08 + Math.random() * 0.08 : 0.09 + Math.random() * 0.1,
    alpha: 0,
    color: isGold ? "255, 226, 184" : "255, 210, 226",
    age: prewarm ? Math.random() * life * 0.72 : 0,
    delay: prewarm ? 0 : Math.random() * 1.4,
    life,
    width: 80,
  };
}

function createAmbientDust(prewarm = false) {
  const spriteKeys = ["gold", "blush", "rose"];
  return {
    x: Math.random() * vw,
    y: Math.random() * vh,
    vx: (Math.random() - 0.5) * 9,
    vy: -6 - Math.random() * 14,
    size: 1.8 + Math.random() * 3.1,
    baseAlpha: 0.2 + Math.random() * 0.45,
    twinkleFreq: 1.2 + Math.random() * 2.2,
    phase: Math.random() * Math.PI * 2,
    sprite: spriteKeys[Math.floor(Math.random() * spriteKeys.length)],
    age: prewarm ? Math.random() * 4 : 0,
    alpha: 0.3,
  };
}

function seedAmbient(mode, staggerFade = false) {
  const phraseCount = vw < 600 ? 12 : 20;
  const dustCount = vw < 600 ? 36 : 66;
  ambientPhrases = [];
  ambientDust = [];
  for (let i = 0; i < phraseCount; i++) {
    ambientPhrases.push(createAmbientPhrase(mode, !staggerFade));
  }
  for (let i = 0; i < dustCount; i++) {
    ambientDust.push(createAmbientDust(!staggerFade));
  }
}

function clearAmbientCanvas(ctx) {
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, vw, vh);
}

function setAmbientMode(mode, staggerFade = false) {
  ambientMode = mode;
  clearAmbientCanvas(introACtx);
  clearAmbientCanvas(noteACtx);

  if (mode === "off") {
    if (ambientRafId !== null) {
      cancelAnimationFrame(ambientRafId);
      ambientRafId = null;
    }
    return;
  }

  seedAmbient(mode, staggerFade);
  ambientLastTime = performance.now();
  if (ambientRafId === null) {
    ambientRafId = requestAnimationFrame(tickAmbient);
  }
}

function tickAmbient(now) {
  if (ambientMode === "off") {
    ambientRafId = null;
    return;
  }

  const dt = Math.min((now - ambientLastTime) / 1000, 0.05);
  ambientLastTime = now;
  const ctx = ambientMode === "intro" ? introACtx : noteACtx;

  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, vw, vh);

  // Çok dilli silik "Seni seviyorum" akışı
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let i = 0; i < ambientPhrases.length; i++) {
    const p = ambientPhrases[i];
    p.age += dt;
    if (p.age < p.delay) continue;

    const t = p.age - p.delay;
    if (t >= p.life) {
      ambientPhrases[i] = createAmbientPhrase(ambientMode, false);
      continue;
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;

    let fade = 1;
    if (t < 2.2) fade = t / 2.2;
    else if (t > p.life - 2.6) fade = (p.life - t) / 2.6;
    p.alpha = Math.max(0, Math.min(1, fade)) * p.maxAlpha;

    ctx.font = getPhraseFont(p.item, p.size);
    if ("direction" in ctx) ctx.direction = p.item.rtl ? "rtl" : "ltr";
    p.width = ctx.measureText(p.item.text).width;
    ctx.fillStyle = `rgba(${p.color}, ${p.alpha.toFixed(3)})`;
    ctx.fillText(p.item.text, p.x, p.y);
  }
  if ("direction" in ctx) ctx.direction = "ltr";

  // Yavaşça süzülüp göz kırpan pembe & altın ışık tozları
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < ambientDust.length; i++) {
    const d = ambientDust[i];
    d.age += dt;
    d.x += (d.vx + Math.sin(d.age * 0.65 + d.phase) * 7) * dt;
    d.y += d.vy * dt;

    if (d.y < -12) {
      d.y = vh + 10;
      d.x = Math.random() * vw;
    }
    if (d.x < -12) d.x = vw + 10;
    else if (d.x > vw + 12) d.x = -10;

    const fadeIn = Math.min(1, d.age / 1.5);
    const twinkle = 0.55 + 0.45 * Math.sin(d.age * d.twinkleFreq + d.phase);
    d.alpha = d.baseAlpha * twinkle * fadeIn;
    ctx.globalAlpha = d.alpha;
    ctx.drawImage(SPRITES[d.sprite], d.x - d.size * 2, d.y - d.size * 2, d.size * 4, d.size * 4);
  }

  ambientRafId = requestAnimationFrame(tickAmbient);
}

// Açılışta hemen başlat
setAmbientMode("intro", false);

// ===== 2) Vortex, Toplanma ve Dağılma Partikül Motoru =====
const particles = [];
let rafId = null;
let lastTime = 0;

// Ortada toplanıp çiçeğin ilk tomurcuğuna köprü olan parlak çekirdek (tohum)
const coreState = {
  active: false,
  phase: "charging", // "charging" | "releasing"
  age: 0,
  energy: 0,
  releaseAge: 0,
};

function ensureLoop() {
  if (rafId !== null) return;
  lastTime = performance.now();
  rafId = requestAnimationFrame(tickParticles);
}

function drawCoreGlow(dt) {
  if (!coreState.active) return;

  const cx = vw / 2;
  const cy = vh / 2;
  let alpha = 0;
  let radius = 0;

  if (coreState.phase === "charging") {
    coreState.age += dt;
    const grow = Math.min(1, coreState.age / 1.0);
    coreState.energy = 1 - Math.pow(1 - grow, 2.2);
    const breath = 1 + 0.08 * Math.sin(coreState.age * 5.2);
    alpha = coreState.energy * 0.95;
    radius = (26 + coreState.energy * 64) * breath;
  } else {
    coreState.releaseAge += dt;
    const k = Math.min(1, coreState.releaseAge / 1.05);
    const eased = 1 - Math.pow(1 - k, 2.4);
    alpha = coreState.energy * Math.pow(1 - k, 1.55);
    radius = 86 + eased * 145;
    if (k >= 1) {
      coreState.active = false;
      return;
    }
  }

  pCtx.globalCompositeOperation = "lighter";
  // Geniş pembe hale
  pCtx.globalAlpha = Math.max(0, alpha * 0.52);
  pCtx.drawImage(SPRITES.rose, cx - radius * 1.6, cy - radius * 1.6, radius * 3.2, radius * 3.2);
  // Orta şampanya parıltısı
  pCtx.globalAlpha = Math.max(0, alpha * 0.78);
  pCtx.drawImage(SPRITES.gold, cx - radius * 0.78, cy - radius * 0.78, radius * 1.56, radius * 1.56);
  // Keskin sıcak çekirdek
  pCtx.globalAlpha = Math.max(0, alpha * 0.95);
  pCtx.drawImage(SPRITES.blush, cx - radius * 0.34, cy - radius * 0.34, radius * 0.68, radius * 0.68);
}

function tickParticles(now) {
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  pCtx.globalCompositeOperation = "source-over";
  pCtx.globalAlpha = 1;
  pCtx.clearRect(0, 0, vw, vh);
  pCtx.globalCompositeOperation = "lighter";

  const cx = vw / 2;
  const cy = vh / 2;

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.age += dt;
    if (p.age < p.delay) continue;

    const t = p.age - p.delay;

    if (p.mode === "converge") {
      // Polar spiral vortex: tüm partiküller ve yazılar merkeze girdapla çekilir
      const u = t / p.life;
      if (u >= 1) {
        particles.splice(i, 1);
        continue;
      }
      const rEase = Math.pow(1 - u, p.pullPower);
      const r = p.r0 * rEase;
      const angle = p.a0 + p.spin * (u * u * 1.15 + u * 0.45);
      const x = cx + Math.cos(angle) * r;
      const y = cy + Math.sin(angle) * r;

      let alpha = Math.min(1, u * 4.2) * p.maxAlpha;
      if (u > 0.78) alpha *= Math.max(0, (1 - u) / 0.22);
      const size = p.size * (0.55 + 0.65 * (1 - u * 0.5));

      // Kısa kuyruk izi (ipeksi hareket hissi)
      if (u > 0.06 && u < 0.94 && p.trail) {
        const up = Math.max(0, u - 0.045);
        const rp = p.r0 * Math.pow(1 - up, p.pullPower);
        const ap = p.a0 + p.spin * (up * up * 1.15 + up * 0.45);
        const xp = cx + Math.cos(ap) * rp;
        const yp = cy + Math.sin(ap) * rp;
        pCtx.globalAlpha = Math.max(0, alpha * 0.36);
        pCtx.drawImage(SPRITES[p.sprite], xp - size * 0.8, yp - size * 0.8, size * 1.6, size * 1.6);
      }

      pCtx.globalAlpha = Math.max(0, alpha);
      pCtx.drawImage(SPRITES[p.sprite], x - size, y - size, size * 2, size * 2);
    } else if (p.mode === "dissolve") {
      const k = t / p.life;
      if (k >= 1) {
        particles.splice(i, 1);
        continue;
      }
      p.vx += p.ax * dt;
      p.vy += p.ay * dt;
      p.x += (p.vx + Math.sin(t * p.freq + p.phase) * p.sway) * dt;
      p.y += p.vy * dt;

      const alpha = Math.pow(1 - k, 1.35) * p.maxAlpha;
      const size = p.size * (0.45 + 0.7 * (1 - k));
      pCtx.globalAlpha = Math.max(0, alpha);
      pCtx.drawImage(SPRITES[p.sprite], p.x - size, p.y - size, size * 2, size * 2);
    } else {
      // "assemble": partiküller dışarıdan kıvrılarak not kartını oluşturur
      const total = p.life + p.hold;
      if (t >= total) {
        particles.splice(i, 1);
        continue;
      }
      const u = Math.min(1, t / p.life);
      const eased = 1 - Math.pow(1 - u, 3);
      const arc = Math.sin(u * Math.PI) * p.arc;
      const x = p.sx + (p.tx - p.sx) * eased + p.perpX * arc;
      const y = p.sy + (p.ty - p.sy) * eased + p.perpY * arc;

      let alpha = Math.min(1, u * 3.2) * p.maxAlpha;
      if (t > p.life) alpha *= Math.max(0, 1 - (t - p.life) / p.hold);
      const size = p.size * (1.2 - 0.3 * eased);
      pCtx.globalAlpha = Math.max(0, alpha);
      pCtx.drawImage(SPRITES[p.sprite], x - size, y - size, size * 2, size * 2);
    }
  }

  drawCoreGlow(dt);

  if (particles.length > 0 || coreState.active) {
    rafId = requestAnimationFrame(tickParticles);
  } else {
    pCtx.globalCompositeOperation = "source-over";
    pCtx.globalAlpha = 1;
    pCtx.clearRect(0, 0, vw, vh);
    rafId = null;
  }
}

function addConvergeParticle(sx, sy, sprite, options = {}) {
  const cx = vw / 2;
  const cy = vh / 2;
  const dx = sx - cx;
  const dy = sy - cy;
  const r0 = Math.max(12, Math.hypot(dx, dy));
  const a0 = Math.atan2(dy, dx);

  particles.push({
    mode: "converge",
    r0,
    a0,
    spin: options.spin ?? 1.6 + Math.random() * 1.1,
    pullPower: options.pullPower ?? 1.35 + Math.random() * 0.45,
    size: options.size ?? 3.8 + Math.random() * 3.4,
    sprite,
    maxAlpha: options.maxAlpha ?? 0.92,
    delay: options.delay ?? Math.random() * 0.24,
    life: options.life ?? 0.85 + Math.random() * 0.36,
    trail: options.trail ?? true,
    age: 0,
  });
}

function addDissolveParticle(x, y, sprite, options = {}) {
  const angle = options.angle ?? -Math.PI / 2 + (Math.random() - 0.5) * 1.4;
  const speed = options.speed ?? 38 + Math.random() * 115;
  particles.push({
    mode: "dissolve",
    x,
    y,
    vx: Math.cos(angle) * speed + (options.windX ?? 26),
    vy: Math.sin(angle) * speed + (options.windY ?? -20),
    ax: options.ax ?? 22 + Math.random() * 28,
    ay: options.ay ?? -32 - Math.random() * 28,
    sway: 8 + Math.random() * 18,
    freq: 2.5 + Math.random() * 3,
    phase: Math.random() * Math.PI * 2,
    size: options.size ?? 3.6 + Math.random() * 5.2,
    sprite,
    maxAlpha: options.maxAlpha ?? 0.85,
    delay: options.delay ?? Math.random() * 0.25,
    life: options.life ?? 0.95 + Math.random() * 0.85,
    age: 0,
  });
}

function addAssembleParticle(tx, ty, sprite, originX, originY, options = {}) {
  const scatter = 120 + Math.random() * Math.min(vw, vh) * 0.42;
  const theta = Math.random() * Math.PI * 2;
  const fromBtn = Math.random() < 0.35;
  const sx = fromBtn ? originX + (Math.random() - 0.5) * 90 : tx + Math.cos(theta) * scatter;
  const sy = fromBtn ? originY + (Math.random() - 0.5) * 40 : ty + Math.sin(theta) * scatter * 0.85;

  const dx = tx - sx;
  const dy = ty - sy;
  const len = Math.hypot(dx, dy) || 1;
  particles.push({
    mode: "assemble",
    sx,
    sy,
    tx,
    ty,
    perpX: -dy / len,
    perpY: dx / len,
    arc: (Math.random() > 0.5 ? 1 : -1) * (18 + Math.random() * 58),
    size: options.size ?? 3.6 + Math.random() * 4.4,
    sprite,
    maxAlpha: options.maxAlpha ?? 0.9,
    delay: options.delay ?? Math.random() * 0.22,
    life: options.life ?? 0.72 + Math.random() * 0.32,
    hold: options.hold ?? 0.28 + Math.random() * 0.22,
    age: 0,
  });
}

function wrapTextLines(ctx, text, maxWidth) {
  const words = text.split(/\s+/);
  const lines = [];
  let current = "";
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function burstFromElement(el, count, sprite = "gold") {
  const r = el.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  for (let i = 0; i < count; i++) {
    addDissolveParticle(
      cx + (Math.random() - 0.5) * r.width * 0.7,
      cy + (Math.random() - 0.5) * r.height * 0.7,
      i % 3 === 0 ? "blush" : sprite,
      {
        angle: Math.random() * Math.PI * 2,
        speed: 45 + Math.random() * 145,
        windX: 0,
        windY: -15,
        ax: 0,
        ay: -18,
        delay: Math.random() * 0.08,
        life: 0.55 + Math.random() * 0.45,
        size: 3.4 + Math.random() * 4.2,
      }
    );
  }
  ensureLoop();
}

function emitCenterRipple(count = 34) {
  const cx = vw / 2;
  const cy = vh / 2;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
    addDissolveParticle(cx, cy, i % 3 === 0 ? "gold" : i % 2 === 0 ? "blush" : "rose", {
      angle: a,
      speed: 35 + Math.random() * 95,
      windX: 0,
      windY: 0,
      ax: 0,
      ay: 0,
      sway: 6,
      delay: Math.random() * 0.08,
      life: 0.75 + Math.random() * 0.45,
      size: 3.2 + Math.random() * 3.4,
      maxAlpha: 0.8,
    });
  }
  ensureLoop();
}

// ===== Açılışta Zarf + Çok Dilli Yazıları Merkeze Girdapla Topla =====
function playEnvelopeConverge() {
  const envRect = openEnvelopeBtn.getBoundingClientRect();
  const dateRect = introDate.getBoundingClientRect();
  const titleRect = introTitle.getBoundingClientRect();
  const sealRect = envelopeSeal.getBoundingClientRect();

  // 1) Arka plandaki görünür çok dilli "Seni seviyorum" yazıları
  ambientPhrases.forEach((p) => {
    if (p.alpha < 0.015) return;
    const count = Math.min(18, Math.max(8, Math.round(p.width / 10)));
    const sprite = p.color.startsWith("255, 226") ? "gold" : "blush";
    for (let i = 0; i < count; i++) {
      const frac = count === 1 ? 0.5 : i / (count - 1);
      const sx = p.x + (frac - 0.5) * p.width;
      const sy = p.y + (Math.random() - 0.5) * p.size * 0.55;
      addConvergeParticle(sx, sy, i % 3 === 0 ? "gold" : sprite, {
        spin: 1.85 + Math.random() * 0.9,
        delay: Math.random() * 0.16,
        life: 0.92 + Math.random() * 0.34,
        size: 3.2 + Math.random() * 2.8,
        maxAlpha: 0.88,
      });
    }
  });

  // 2) Arka plan tozları
  ambientDust.forEach((d) => {
    addConvergeParticle(d.x, d.y, d.sprite, {
      spin: 1.55 + Math.random() * 0.85,
      delay: Math.random() * 0.18,
      life: 0.88 + Math.random() * 0.4,
      size: 2.8 + d.size * 0.8,
      maxAlpha: 0.78,
      trail: false,
    });
  });

  // 3) Zarf gövdesi ve altın kat izleri
  const cols = 18;
  const rows = 12;
  const midX = envRect.left + envRect.width / 2;
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const px = envRect.left + (c / cols) * envRect.width;
      const py = envRect.top + (r / rows) * envRect.height;
      const isEdge = r === 0 || r === rows || c === 0 || c === cols;
      const isFlap = Math.abs(py - (envRect.top + Math.abs(px - midX) * 0.74)) < 11;
      if (!isEdge && !isFlap && Math.random() < 0.42) continue;

      const sprite = isEdge || isFlap ? "gold" : Math.random() < 0.55 ? "rose" : "blush";
      addConvergeParticle(
        px + (Math.random() - 0.5) * 5,
        py + (Math.random() - 0.5) * 5,
        sprite,
        {
          spin: 1.7 + Math.random() * 0.65,
          delay: Math.random() * 0.14,
          life: 0.76 + Math.random() * 0.28,
          size: isEdge || isFlap ? 4.4 : 3.8 + Math.random() * 2.5,
          maxAlpha: 0.95,
        }
      );
    }
  }

  // 4) Kalp mührü
  const scx = sealRect.left + sealRect.width / 2;
  const scy = sealRect.top + sealRect.height / 2;
  for (let i = 0; i < 48; i++) {
    addConvergeParticle(
      scx + (Math.random() - 0.5) * 26,
      scy + (Math.random() - 0.5) * 26,
      i % 4 === 0 ? "blush" : "seal",
      {
        spin: 2.1 + Math.random() * 1.1,
        delay: Math.random() * 0.08,
        life: 0.7 + Math.random() * 0.25,
        size: 4.2 + Math.random() * 3.8,
        maxAlpha: 0.98,
      }
    );
  }

  // 5) "Senin için" başlığı ve "2027" satırı
  for (let i = 0; i < 44; i++) {
    addConvergeParticle(
      titleRect.left + Math.random() * titleRect.width,
      titleRect.top + Math.random() * titleRect.height,
      i % 3 === 0 ? "gold" : "blush",
      {
        spin: 1.65 + Math.random() * 0.85,
        delay: 0.05 + Math.random() * 0.16,
        life: 0.8 + Math.random() * 0.28,
        size: 3.4 + Math.random() * 2.8,
      }
    );
  }
  for (let i = 0; i < 20; i++) {
    addConvergeParticle(
      dateRect.left + Math.random() * dateRect.width,
      dateRect.top + Math.random() * dateRect.height,
      "gold",
      {
        spin: 1.75 + Math.random() * 0.7,
        delay: 0.06 + Math.random() * 0.14,
        life: 0.82 + Math.random() * 0.28,
        size: 3.2 + Math.random() * 2.6,
      }
    );
  }

  // Merkezde çiçeğin ilk tomurcuğuna bağlanan parlak çekirdeği başlat
  coreState.active = true;
  coreState.phase = "charging";
  coreState.age = 0;
  coreState.energy = 0;
  coreState.releaseAge = 0;

  ensureLoop();
}

// ===== Not Kartının Kenar, Metin ve Kalp Koordinatları =====
function collectNotePoints() {
  const cardRect = noteCard.getBoundingClientRect();
  const textRect = noteTextEl.getBoundingClientRect();
  const yearRect = noteYearEl.getBoundingClientRect();
  const heartEl = document.getElementById("note-heart");
  const heartRect = heartEl ? heartEl.getBoundingClientRect() : null;
  const points = [];

  const perimeterCount = 210;
  for (let i = 0; i < perimeterCount; i++) {
    const edge = i % 4;
    const t = Math.random();
    let x, y;
    if (edge === 0) { x = cardRect.left + t * cardRect.width; y = cardRect.top; }
    else if (edge === 1) { x = cardRect.right; y = cardRect.top + t * cardRect.height; }
    else if (edge === 2) { x = cardRect.left + t * cardRect.width; y = cardRect.bottom; }
    else { x = cardRect.left; y = cardRect.top + t * cardRect.height; }
    points.push({ x, y, sprite: i % 2 === 0 ? "gold" : "rose", size: 4.1 });
  }

  for (let i = 0; i < 120; i++) {
    points.push({
      x: cardRect.left + Math.random() * cardRect.width,
      y: cardRect.top + Math.random() * cardRect.height,
      sprite: i % 3 === 0 ? "gold" : "rose",
      size: 3.2,
      maxAlpha: 0.48,
    });
  }

  const off = document.createElement("canvas");
  off.width = Math.max(1, Math.round(cardRect.width));
  off.height = Math.max(1, Math.round(cardRect.height));
  const ctx = off.getContext("2d");

  const tStyle = getComputedStyle(noteTextEl);
  const fontSize = parseFloat(tStyle.fontSize) || 28;
  const lineHeight = parseFloat(tStyle.lineHeight) || fontSize * 1.48;
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `italic 500 ${fontSize}px ${tStyle.fontFamily}`;

  const lines = wrapTextLines(ctx, CONFIG.noteText, textRect.width * 0.96);
  const blockH = lines.length * lineHeight;
  const startY =
    textRect.top - cardRect.top + (textRect.height - blockH) / 2 + lineHeight / 2;
  const centerX = cardRect.width / 2;
  lines.forEach((line, idx) => {
    ctx.fillText(line, centerX, startY + idx * lineHeight);
  });

  ctx.font = `500 13px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText(
    noteYearEl.textContent,
    centerX,
    yearRect.top - cardRect.top + yearRect.height / 2
  );

  const img = ctx.getImageData(0, 0, off.width, off.height).data;
  const step = off.width < 360 ? 5 : 6;
  for (let y = 0; y < off.height; y += step) {
    for (let x = 0; x < off.width; x += step) {
      if (img[(y * off.width + x) * 4 + 3] > 110) {
        points.push({
          x: cardRect.left + x,
          y: cardRect.top + y,
          sprite: Math.random() < 0.22 ? "gold" : "blush",
          size: 3.4,
        });
      }
    }
  }

  if (heartRect && heartRect.width > 0) {
    const hcx = heartRect.left + heartRect.width / 2;
    const hcy = heartRect.top + heartRect.height / 2;
    for (let i = 0; i < 42; i++) {
      points.push({
        x: hcx + (Math.random() - 0.5) * heartRect.width * 0.9,
        y: hcy + (Math.random() - 0.5) * heartRect.height * 0.9,
        sprite: "seal",
        size: 4.4,
      });
    }
  }

  return { points, cardRect };
}

function playNoteAssemble() {
  const { points } = collectNotePoints();
  const btnRect = openNoteBtn.getBoundingClientRect();
  const originX = btnRect.left + btnRect.width / 2;
  const originY = btnRect.top + btnRect.height / 2;
  points.forEach((pt) => {
    addAssembleParticle(pt.x, pt.y, pt.sprite, originX, originY, {
      size: pt.size + Math.random() * 2.2,
      maxAlpha: pt.maxAlpha ?? 0.92,
    });
  });
  ensureLoop();
}

function playNoteDissolve() {
  const { points, cardRect } = collectNotePoints();
  points.forEach((pt) => {
    const nx = (pt.x - cardRect.left) / Math.max(1, cardRect.width);
    const ny = 1 - (pt.y - cardRect.top) / Math.max(1, cardRect.height);
    const delay = nx * 0.34 + ny * 0.1 + Math.random() * 0.14;
    addDissolveParticle(pt.x, pt.y, pt.sprite, {
      delay,
      angle: -0.65 + (Math.random() - 0.5) * 1.1,
      speed: 48 + Math.random() * 130,
      windX: 48 + Math.random() * 32,
      windY: -28 - Math.random() * 22,
      size: pt.size + Math.random() * 2.4,
      maxAlpha: pt.maxAlpha ?? 0.9,
      life: 0.95 + Math.random() * 0.75,
    });
  });
  ensureLoop();
}

// ===== Müzik Hazırlığı =====
if (CONFIG.musicSrc) {
  bgMusic.src = CONFIG.musicSrc;
  bgMusic.volume = CONFIG.musicVolume;
  musicToggleBtn.hidden = false;
}

function startMusic() {
  if (!CONFIG.musicSrc || isMusicMuted) return;
  bgMusic.play().catch(() => {});
}

// ===== Akış Fonksiyonları =====
function startNoteCountdown() {
  clearTimeout(noteTimer);
  isNoteReady = false;
  openNoteBtn.classList.remove("is-ready");
  noteTimer = setTimeout(() => {
    isNoteReady = true;
    if (!isNoteOpen) openNoteBtn.classList.add("is-ready");
  }, CONFIG.noteDelayMs);
}

function revealFlower() {
  if (hasRevealed) return;
  hasRevealed = true;
  clearTimeout(revealFallbackTimer);

  coreState.phase = "releasing";
  coreState.releaseAge = 0;
  emitCenterRipple(36);

  introScreen.classList.add("is-hidden");
  hud.classList.add("is-visible");
  hud.setAttribute("aria-hidden", "false");
}

flowerFrame.addEventListener("load", () => {
  if (!hasStarted) return;
  isFlowerLoaded = true;
  startNoteCountdown();
  if (vortexMinDone) revealFlower();
});

function openExperience() {
  if (hasStarted) return;
  hasStarted = true;

  envelopeFloat.classList.add("is-paused");
  openEnvelopeBtn.classList.add("is-opening");
  startMusic();

  // Çiçeği arka planda hemen 0. saniyeden yükle
  flowerFrame.src = CONFIG.flowerUrl;

  // Kapak hafifçe aralanıp mektup görününce tüm sahneyi merkeze çek
  vortexStartTimer = setTimeout(() => {
    playEnvelopeConverge();
    setAmbientMode("off");
    introScreen.classList.add("is-dissolving");
  }, 290);

  // En az ~1.35s girdap aksın; çiçek de yüklendiyse yumuşakça sahneyi aç
  vortexMinTimer = setTimeout(() => {
    vortexMinDone = true;
    if (isFlowerLoaded) revealFlower();
  }, 1350);

  // Her ihtimale karşı load olayı gecikirse ekranı kilitli bırakma
  revealFallbackTimer = setTimeout(revealFlower, 2800);
}

function openNote() {
  if (isNoteOpen || isNoteTransitioning) return;
  isNoteOpen = true;
  isNoteTransitioning = true;

  clearTimeout(noteRevealTimer);
  clearTimeout(noteCloseTimer);

  burstFromElement(openNoteBtn, 28, "gold");
  openNoteBtn.classList.remove("is-ready");

  // Notun arkasında silik çok dilli akış + altın tozu yavaşça belirsin
  setAmbientMode("note", true);

  noteOverlay.classList.remove("is-closing");
  noteOverlay.classList.add("is-open");
  noteCard.classList.remove("is-dissolving", "is-visible");
  noteCard.classList.add("is-assembling");

  void noteCard.offsetWidth;
  playNoteAssemble();

  noteRevealTimer = setTimeout(() => {
    noteCard.classList.remove("is-assembling");
    noteCard.classList.add("is-visible");
  }, 560);

  noteCloseTimer = setTimeout(() => {
    isNoteTransitioning = false;
  }, 1250);
}

function closeNote() {
  if (!isNoteOpen || isNoteTransitioning) return;
  isNoteOpen = false;
  isNoteTransitioning = true;

  clearTimeout(noteRevealTimer);
  clearTimeout(noteCloseTimer);

  playNoteDissolve();

  noteOverlay.classList.add("is-closing");
  noteCard.classList.remove("is-visible", "is-assembling");
  noteCard.classList.add("is-dissolving");

  noteCloseTimer = setTimeout(() => {
    noteOverlay.classList.remove("is-open", "is-closing");
    noteCard.classList.remove("is-dissolving");
    setAmbientMode("off");
    if (isNoteReady) openNoteBtn.classList.add("is-ready");
    isNoteTransitioning = false;
  }, 560);
}

function replayExperience() {
  clearTimeout(noteTimer);
  clearTimeout(noteRevealTimer);
  clearTimeout(noteCloseTimer);
  clearTimeout(vortexStartTimer);
  clearTimeout(vortexMinTimer);
  clearTimeout(revealFallbackTimer);

  isNoteReady = false;
  isNoteOpen = false;
  isNoteTransitioning = false;

  noteOverlay.classList.remove("is-open", "is-closing");
  noteCard.classList.remove("is-visible", "is-assembling", "is-dissolving");
  openNoteBtn.classList.remove("is-ready");
  setAmbientMode("off");

  emitCenterRipple(26);
  flowerFrame.src = `${CONFIG.flowerUrl}?replay=${Date.now()}`;
}

// ===== Olay Dinleyicileri =====
openEnvelopeBtn.addEventListener("click", openExperience);
replayBtn.addEventListener("click", replayExperience);
openNoteBtn.addEventListener("click", openNote);
closeNoteBtn.addEventListener("click", closeNote);

noteOverlay.addEventListener("click", (e) => {
  if (e.target === noteOverlay) closeNote();
});
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && isNoteOpen) closeNote();
});

musicToggleBtn.addEventListener("click", () => {
  isMusicMuted = !isMusicMuted;
  bgMusic.muted = isMusicMuted;
  musicToggleBtn.textContent = isMusicMuted ? "Müziği Aç" : "Müziği Kapat";
  if (!isMusicMuted && bgMusic.paused) startMusic();
});