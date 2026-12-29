/* desenho.js - renderização, partículas, câmera e sons sintetizados */
'use strict';
const Som = {
  ctx: null, mudo: false,
  ligar() { if (!this.ctx) { const C = window.AudioContext || window.webkitAudioContext; if (C) this.ctx = new C(); } if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); },
  tom(f1, f2, dur, tipo = 'square', vol = .12, atraso = 0) {
    const c = this.ctx; if (!c || this.mudo) return;
    const t = c.currentTime + atraso, o = c.createOscillator(), g = c.createGain();
    o.type = tipo; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur);
  },
  ruido(dur, freq, vol = .3) {
    const c = this.ctx; if (!c || this.mudo) return;
    const n = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = buf; fl.type = 'lowpass'; fl.frequency.value = freq; g.gain.value = vol;
    s.connect(fl).connect(g).connect(c.destination); s.start();
  },
  tocar(n) {
    if (n === 'pulo') this.tom(260, 520, .1, 'triangle', .08);
    if (n === 'hit') { this.ruido(.12, 1400); this.tom(180, 60, .12, 'square', .1); }
    if (n === 'crit') { this.ruido(.3, 2600, .45); this.tom(520, 60, .3, 'sawtooth', .15); }
    if (n === 'clash') this.tom(1500, 900, .07, 'triangle', .1);
    if (n === 'boom') { this.ruido(.6, 700, .6); this.tom(110, 30, .5, 'sine', .3); }
    if (n === 'especial') this.tom(300, 900, .18, 'sawtooth', .07);
    if (n === 'splash') this.ruido(.4, 900, .35);
    if (n === 'gelo') this.tom(1800, 600, .35, 'sine', .12);
    if (n === 'pega') { this.tom(600, 600, .06); this.tom(900, 900, .1, 'square', .1, .07); }
    if (n === 'ponto') [523, 784].forEach((f, i) => this.tom(f, f, .18, 'square', .09, i * .12));
    if (n === 'vitoria') [523, 659, 784, 1047].forEach((f, i) => this.tom(f, f, .25, 'square', .1, i * .15));
  },
};

const Tela = {
  cv: null, cx: null, parts: [], textos: [], avisos: [], bolts: [], tremor: 0, flash: 0, zoom: 1, zx: W / 2, zy: H / 2, koT: 0, ko: null,
  iniciar(cv) { this.cv = cv; this.cx = cv.getContext('2d'); addEventListener('resize', () => this.ajustar()); this.ajustar(); },
  ajustar() {
    const r = Math.min(devicePixelRatio || 1, 2);
    this.cv.width = innerWidth * r; this.cv.height = innerHeight * r;
  },
  limpar() { this.parts = []; this.textos = []; this.avisos = []; this.bolts = []; this.koT = 0; this.zoom = 1; },
  particulas(x, y, cor, n, vel, g = 900, tam = 5) {
    for (let i = 0; i < n && this.parts.length < 500; i++) {
      const a = Math.random() * 6.283, v = vel * (.3 + Math.random() * .7);
      this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - vel * .3, cor, g, t: .35 + Math.random() * .5, tam: tam * (.5 + Math.random()) });
    }
  },
  evento(e, arena) {
    const [tipo, x, y] = e;
    if (tipo === 'snd') return Som.tocar(e[1]);
    if (tipo === 'hit') {
      const [, , , q, crit, i] = e;
      Som.tocar(crit ? 'crit' : 'hit');
      this.particulas(x, y, CORES[i], 6 + q / 2, 320); this.particulas(x, y, '#fff', 5, 420, 0, 3);
      this.textos.push({ x, y: y - 10, s: (crit ? 'CRÍTICO! ' : '') + q, cor: crit ? '#fde047' : '#fff', t: .8, tam: crit ? 34 : 22 + q / 3 });
      this.tremor = Math.max(this.tremor, crit ? 16 : q / 2.5);
      if (crit) this.flash = .18;
    }
    if (tipo === 'clash') { Som.tocar('clash'); this.particulas(x, y, '#fde68a', 8, 300, 600, 3); }
    if (tipo === 'quebra') { Som.tocar('hit'); this.particulas(x, y, '#b45309', 22, 320, 900, 8); }
    if (tipo === 'boom') {
      Som.tocar('boom'); this.tremor = 20; this.flash = .2;
      this.particulas(x, y, '#fb923c', 35, y_(e[3]), 200, 10); this.particulas(x, y, '#fde047', 20, 300, 0, 7); this.particulas(x, y, '#57534e', 20, 180, -120, 12);
      this.textos.push({ x, y, s: 'BUM!', cor: '#fdba74', t: .6, tam: 40 });
    }
    if (tipo === 'splash') {
      Som.tocar('splash');
      this.particulas(x, e[2], { agua: '#bae6fd', lava: '#fb923c', acido: '#bef264', vazio: '#c4b5fd' }[arena.perigo], 30, 520, 1400, 7);
    }
    if (tipo === 'txt') this.textos.push({ x, y, s: e[3], cor: CORES[e[4]], t: 1, tam: 22 });
    if (tipo === 'aviso') this.avisos.push({ x, t: 1.2 });
    if (tipo === 'bolt') { this.bolts.push({ x, t: .25 }); this.flash = .3; this.tremor = 14; Som.tocar('crit'); }
    if (tipo === 'ko') { this.ko = [x, y]; this.koT = 1.4; this.tremor = 18; Som.tocar('crit'); this.textos.push({ x, y: y - 80, s: 'K.O.!', cor: CORES[1 - e[3]], t: 1.3, tam: 64 }); }
  },

  desenhar(s, dt, eu) {
    const c = this.cx, a = ARENAS[s.a], cv = this.cv;
    const esc = Math.min(cv.width / W, cv.height / H);
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#0b0b14'; c.fillRect(0, 0, cv.width, cv.height);
    // câmera lenta: aproxima no golpe final
    this.koT -= dt;
    const alvoZ = this.koT > 0 && this.ko ? 1.35 : 1;
    this.zoom += (alvoZ - this.zoom) * Math.min(1, dt * 6);
    const tx = this.koT > 0 && this.ko ? clamp(this.ko[0], 320, 960) : W / 2, ty = this.koT > 0 && this.ko ? clamp(this.ko[1], 180, 540) : H / 2;
    this.zx += (tx - this.zx) * Math.min(1, dt * 6); this.zy += (ty - this.zy) * Math.min(1, dt * 6);
    this.tremor *= Math.exp(-9 * dt);
    c.save();
    c.translate((cv.width - W * esc) / 2, (cv.height - H * esc) / 2); c.scale(esc, esc);
    c.beginPath(); c.rect(0, 0, W, H); c.clip();
    c.save();
    c.translate(W / 2 + (Math.random() - .5) * this.tremor, H / 2 + (Math.random() - .5) * this.tremor);
    c.scale(this.zoom, this.zoom);
    c.translate(-(this.zoom < 1.01 ? W / 2 : this.zx), -(this.zoom < 1.01 ? H / 2 : this.zy));
    this.fundo(c, a, s);
    for (const [x, y, w, h, o] of a.p) {
      const [px, py] = movido(x, y, o, s.t);
      c.fillStyle = a.chao; caixaR(c, px, py, w, h, 8); c.fill();
      c.fillStyle = o && o.pula ? '#f472b6' : a.topo; caixaR(c, px, py, w, 9, 4); c.fill();
      c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 3; caixaR(c, px, py, w, h, 8); c.stroke();
    }
    for (const [x, y, r, o] of a.serras || []) { const [sx, sy] = movido(x, y, o, s.t); serra(c, sx, sy, r, s.t * 9); }
    for (const [x, y, tipo] of s.cx) caixote(c, x, y, tipo);
    for (const [x, y, arma] of s.it) {
      const by = y + Math.sin(s.t * 5) * 3;
      c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.arc(x, by, 19, 0, 7); c.fill();
      c.font = '22px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#000';
      c.fillText(arma === 'vida' ? '❤️' : ARMAS[arma].ico, x, by + 1);
    }
    for (const x of s.ry) { c.fillStyle = `rgba(253,224,71,${.15 + .15 * Math.sin(s.t * 40)})`; c.fillRect(x - 55, 0, 110, H); }
    s.f.forEach((f, i) => this.lutador(c, f, i, eu, s.t));
    for (const p of s.pr) projetil(c, p, s.t);
    // líquido por cima
    if (a.perigo !== 'vazio') {
      const cor = { agua: 'rgba(14,116,194,.82)', lava: 'rgba(249,88,22,.93)', acido: 'rgba(101,190,30,.85)' }[a.perigo];
      for (let cam = 0; cam < 2; cam++) {
        c.fillStyle = cor; c.beginPath(); c.moveTo(-100, H + 100);
        for (let x = -100; x <= W + 100; x += 40) c.lineTo(x, s.nv + cam * 16 + Math.sin(x / 90 + s.t * (2 + cam) + cam * 2) * 7);
        c.lineTo(W + 100, H + 100); c.fill();
      }
    }
    // efeitos
    for (const p of this.parts) { p.t -= dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; c.globalAlpha = clamp(p.t * 3, 0, 1); c.fillStyle = p.cor; c.fillRect(p.x - p.tam / 2, p.y - p.tam / 2, p.tam, p.tam); }
    c.globalAlpha = 1; this.parts = this.parts.filter(p => p.t > 0);
    for (const b of this.bolts) {
      b.t -= dt; c.strokeStyle = '#fef9c3'; c.lineWidth = 9; c.shadowColor = '#facc15'; c.shadowBlur = 25; c.beginPath(); c.moveTo(b.x, -20);
      for (let y = 40; y < H; y += 60) c.lineTo(b.x + (Math.random() - .5) * 60, y);
      c.stroke(); c.shadowBlur = 0;
    }
    this.bolts = this.bolts.filter(b => b.t > 0);
    for (const v of this.avisos) { v.t -= dt; texto(c, '⚠️', v.x, 130, 34, '#fde047'); }
    this.avisos = this.avisos.filter(v => v.t > 0);
    for (const t of this.textos) { t.t -= dt; t.y -= 45 * dt; c.globalAlpha = clamp(t.t * 3, 0, 1); texto(c, t.s, t.x, t.y, t.tam, t.cor); }
    c.globalAlpha = 1; this.textos = this.textos.filter(t => t.t > 0);
    c.restore();
    if (s.lm) { const g = c.createRadialGradient(W / 2, H / 2, 250, W / 2, H / 2, 760); g.addColorStop(0, 'transparent'); g.addColorStop(1, 'rgba(0,0,0,.55)'); c.fillStyle = g; c.fillRect(0, 0, W, H); }
    if (this.flash > 0) { c.fillStyle = `rgba(255,255,255,${this.flash})`; c.fillRect(0, 0, W, H); this.flash -= dt; }
    this.hud(c, s, a, eu);
    c.restore();
    return esc;
  },

  fundo(c, a, s) {
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, a.ceu[0]); g.addColorStop(1, a.ceu[1]);
    c.fillStyle = g; c.fillRect(-200, -200, W + 400, H + 400);
    if (a.g < 1000) { c.fillStyle = '#fff'; for (let i = 0; i < 90; i++) c.fillRect((i * 137) % W, (i * 89) % 600, i % 3 ? 2 : 3, 2); c.fillStyle = '#60a5fa'; c.beginPath(); c.arc(1080, 130, 60, 0, 7); c.fill(); }
    else {
      c.fillStyle = 'rgba(255,255,255,.18)';
      for (let i = 0; i < 6; i++) { const x = ((i * 260 + s.t * (8 + i * 2)) % (W + 300)) - 150, y = 90 + (i * 71) % 220; c.beginPath(); c.arc(x, y, 34, 0, 7); c.arc(x + 40, y - 14, 42, 0, 7); c.arc(x + 85, y, 30, 0, 7); c.fill(); }
      c.fillStyle = 'rgba(0,0,0,.16)'; c.beginPath(); c.moveTo(-100, H);
      for (let x = -100; x <= W + 100; x += 190) { c.lineTo(x, 560); c.lineTo(x + 95, 390 + (x * 7 % 90)); }
      c.lineTo(W + 100, H); c.fill();
    }
    if (a.nome === 'Navio Pirata') { c.fillStyle = '#7c4a23'; c.fillRect(632, 120, 16, 380); c.fillStyle = 'rgba(255,251,235,.85)'; c.beginPath(); c.moveTo(656, 140); c.quadraticCurveTo(820, 200, 656, 290); c.fill(); }
  },

  lutador(c, f, i, eu, t) {
    const p = f.p, P = (n) => [p[n * 2], p[n * 2 + 1]];
    const cor = f.ice ? '#bae6fd' : CORES[i];
    const membro = (lista, larg, co) => { c.strokeStyle = co; c.lineWidth = larg; c.beginPath(); c.moveTo(...P(lista[0])); for (const n of lista.slice(1)) c.lineTo(...P(n)); c.stroke(); };
    c.lineCap = c.lineJoin = 'round';
    c.globalAlpha = f.inv && f.live && Math.floor(t * 16) % 2 ? .55 : 1;
    const linhas = [[1, 8, 10], [2, 3, 5], [2, 4, 6], [1, 2], [1, 7, 9]];
    for (const l of linhas) membro(l, 13, '#111827');
    c.fillStyle = '#111827'; c.beginPath(); c.arc(...P(0), 18, 0, 7); c.fill();
    for (const l of linhas) membro(l, 8, cor);
    c.fillStyle = cor; c.beginPath(); c.arc(...P(0), 15, 0, 7); c.fill();
    // olhos
    const [hx, hy] = P(0), d = Math.cos(f.g) < 0 ? -1 : 1;
    c.strokeStyle = c.fillStyle = '#111827'; c.lineWidth = 2.5;
    for (const o of [2, 9]) {
      if (f.live) { c.beginPath(); c.arc(hx + d * o, hy - 2, 2.4, 0, 7); c.fill(); }
      else { const x = hx + d * o; c.beginPath(); c.moveTo(x - 3, hy - 5); c.lineTo(x + 3, hy + 1); c.moveTo(x + 3, hy - 5); c.lineTo(x - 3, hy + 1); c.stroke(); }
    }
    // arma
    const [mx, my] = P(9);
    c.save(); c.translate(mx, my); c.rotate(f.g);
    if (f.giro) { c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 12; c.beginPath(); c.arc(0, 0, ARMAS[f.w].len - 8, -2.2, 0); c.stroke(); }
    desenharArma(c, f.w);
    c.restore();
    if (f.ice) { c.fillStyle = 'rgba(186,230,253,.45)'; c.strokeStyle = '#fff'; const [qx, qy] = P(2); caixaR(c, qx - 34, qy - 84, 68, 140, 12); c.fill(); c.stroke(); }
    c.globalAlpha = 1;
    if (f.live) {
      c.fillStyle = 'rgba(0,0,0,.55)'; caixaR(c, hx - 32, hy - 40, 64, 10, 4); c.fill();
      c.fillStyle = f.hp > 50 ? '#4ade80' : f.hp > 25 ? '#facc15' : '#ef4444'; c.fillRect(hx - 30, hy - 38, 60 * f.hp / 100, 6);
      if (i === eu) texto(c, '▼ VOCÊ', hx, hy - 52, 13, '#fff');
    }
  },

  hud(c, s, a, eu) {
    for (let i = 0; i < 2; i++) {
      const f = s.f[i], x = i ? W - 330 : 30, def = ARMAS[f.w];
      c.fillStyle = 'rgba(0,0,0,.45)'; caixaR(c, x, 18, 300, 74, 14); c.fill();
      c.fillStyle = CORES[i]; caixaR(c, x + 12, 30, 276 * f.hp / 100, 16, 6); c.fill();
      texto(c, `${def.ico} ${def.nome}`, x + 150, 63, 18, '#fff');
      texto(c, f.cd > 0 ? `${def.esp} ${f.cd.toFixed(1)}s` : `${def.esp} PRONTO`, x + 150, 82, 13, f.cd > 0 ? '#9ca3af' : '#fde047');
      for (let k = 0; k < 5; k++) { c.fillStyle = k < s.sc[i] ? CORES[i] : 'rgba(255,255,255,.28)'; c.beginPath(); c.arc(i ? W / 2 + 32 + k * 22 : W / 2 - 32 - k * 22, 36, 8, 0, 7); c.fill(); }
    }
    texto(c, a.nome, W / 2, 70, 18, '#fff');
    if (s.in > 0) { texto(c, s.in > .6 ? `Rodada ${s.rd}` : 'LUTEM!', W / 2, 250, s.in > .6 ? 58 : 86, '#fde047'); }
    else if (s.v > -2 && !s.fim) texto(c, s.v < 0 ? 'EMPATE!' : s.v === eu ? 'PONTO SEU!' : ['PONTO AZUL!', 'PONTO VERMELHO!'][s.v], W / 2, 220, 62, s.v < 0 ? '#fff' : CORES[s.v]);
    if (s.fim) { c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(0, 0, W, H); texto(c, s.v === eu ? '🏆 VOCÊ VENCEU!' : 'VOCÊ PERDEU!', W / 2, 260, 80, CORES[s.v]); texto(c, `${s.sc[0]}  x  ${s.sc[1]}`, W / 2, 350, 54, '#fff'); }
  },
};
const y_ = (raio) => raio * 3.4;

function texto(c, s, x, y, tam, cor) {
  c.font = `900 ${tam}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.lineWidth = Math.max(3, tam / 7); c.strokeStyle = '#111827'; c.lineJoin = 'round';
  c.strokeText(s, x, y); c.fillStyle = cor; c.fillText(s, x, y);
}
function caixaR(c, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function serra(c, x, y, r, a) {
  c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = '#d6d3d1'; c.strokeStyle = '#1c1917'; c.lineWidth = 3; c.beginPath();
  for (let i = 0; i < 24; i++) { const q = i / 24 * 6.283, rr = i % 2 ? r : r * .72; c.lineTo(Math.cos(q) * rr, Math.sin(q) * rr); }
  c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#57534e'; c.beginPath(); c.arc(0, 0, r * .25, 0, 7); c.fill(); c.restore();
}
function caixote(c, x, y, tipo) {
  c.lineWidth = 4;
  if (tipo === 'barril') { c.fillStyle = '#dc2626'; c.strokeStyle = '#450a0a'; caixaR(c, x - 17, y - 20, 34, 40, 9); c.fill(); c.stroke(); texto(c, '!', x, y, 24, '#fde047'); }
  else { c.fillStyle = '#d97706'; c.strokeStyle = '#78350f'; caixaR(c, x - 20, y - 20, 40, 40, 4); c.fill(); c.stroke(); c.beginPath(); c.moveTo(x - 16, y - 16); c.lineTo(x + 16, y + 16); c.moveTo(x + 16, y - 16); c.lineTo(x - 16, y + 16); c.stroke(); }
}
function desenharArma(c, id) {
  const L = ARMAS[id].len, cor = ARMAS[id].cor;
  const linha = (x1, y1, x2, y2, w, k) => { c.strokeStyle = '#111827'; c.lineWidth = w + 4; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); c.strokeStyle = k; c.lineWidth = w; c.stroke(); };
  const forma = (pts, k) => { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.fillStyle = k; c.strokeStyle = '#111827'; c.lineWidth = 3; c.fill(); c.stroke(); };
  const bola = (x, y, r, k) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = k; c.strokeStyle = '#111827'; c.lineWidth = 3; c.fill(); c.stroke(); };
  switch (id) {
    case 'espada': forma([[10, -5], [L - 8, -5], [L, 0], [L - 8, 5], [10, 5]], cor); linha(10, -11, 10, 11, 4, '#f59e0b'); linha(-4, 0, 8, 0, 5, '#78350f'); break;
    case 'martelo': linha(-4, 0, L - 14, 0, 6, '#92400e'); forma([[L - 22, -23], [L + 4, -23], [L + 4, 23], [L - 22, 23]], cor); break;
    case 'machado': linha(-4, 0, L, 0, 6, '#92400e'); forma([[L - 20, -4], [L - 28, -28], [L + 8, -20], [L + 4, -4]], cor); forma([[L - 20, 4], [L - 28, 28], [L + 8, 20], [L + 4, 4]], cor); break;
    case 'lanca': linha(-22, 0, L - 16, 0, 5, '#92400e'); forma([[L - 18, -9], [L + 4, 0], [L - 18, 9]], cor); break;
    case 'arco': c.strokeStyle = cor; c.lineWidth = 5; c.beginPath(); c.arc(-8, 0, 32, -1.25, 1.25); c.stroke(); linha(2, -30, 2, 30, 1, '#fff'); linha(0, 0, L, 0, 2, '#fde68a'); break;
    case 'escudo': bola(20, 0, 8, cor); forma([[16, -30], [30, -24], [36, 0], [30, 24], [16, 30]], cor); break;
    case 'gelo': case 'raio': linha(-10, 0, L - 10, 0, 5, '#6b4423'); bola(L - 4, 0, 11, cor); bola(L - 1, -3, 3, '#fff'); break;
    case 'gancho': linha(-4, 0, L - 12, 0, 5, '#78716c'); c.strokeStyle = cor; c.lineWidth = 6; c.beginPath(); c.arc(L - 12, -10, 11, -1.2, 1.9); c.stroke(); break;
    case 'bazuca': forma([[-18, -10], [L, -10], [L, 10], [-18, 10]], cor); forma([[L - 4, -14], [L + 6, -14], [L + 6, 14], [L - 4, 14]], '#166534'); break;
    case 'frigideira': linha(-4, 0, L - 20, 0, 6, '#44403c'); bola(L - 6, 0, 18, '#57534e'); bola(L - 6, 0, 12, cor); break;
    case 'frango': linha(-2, 0, 16, 0, 5, '#f97316'); c.fillStyle = cor; bola(30, 0, 14, cor); bola(L - 4, -5, 9, cor); forma([[L + 3, -9], [L + 14, -5], [L + 3, -2]], '#f97316'); bola(L - 4, -15, 4, '#ef4444'); bola(L - 2, -7, 1.5, '#111827'); break;
  }
}
function projetil(c, [tipo, x, y, a, dono], t) {
  c.save(); c.translate(x, y); c.rotate(a);
  if (tipo === 'flecha') { c.fillStyle = '#fef3c7'; c.fillRect(-18, -2, 34, 4); c.fillStyle = CORES[dono] || '#fff'; c.fillRect(-22, -5, 8, 10); }
  if (tipo === 'lanca') { c.fillStyle = dono < 0 ? '#e0f2fe' : '#92400e'; c.fillRect(-44, -4, 66, 8); c.fillStyle = dono < 0 ? '#bae6fd' : '#fbbf24'; c.beginPath(); c.moveTo(20, -10); c.lineTo(42, 0); c.lineTo(20, 10); c.fill(); }
  if (tipo === 'gelo') { c.rotate(t * 8); c.fillStyle = '#e0f2fe'; c.fillRect(-10, -10, 20, 20); c.rotate(.78); c.fillStyle = '#7dd3fc'; c.fillRect(-9, -9, 18, 18); }
  if (tipo === 'gancho') { c.fillStyle = '#c084fc'; c.beginPath(); c.arc(0, 0, 10, 0, 7); c.fill(); c.strokeStyle = 'rgba(192,132,252,.6)'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, 0); c.lineTo(-90, 0); c.stroke(); }
  if (tipo === 'foguete') { c.fillStyle = dono < 0 ? '#7c2d12' : '#4ade80'; c.beginPath(); c.ellipse(0, 0, dono < 0 ? 18 : 16, dono < 0 ? 16 : 8, 0, 0, 7); c.fill(); c.fillStyle = '#fb923c'; c.beginPath(); c.moveTo(-14, -8); c.lineTo(-38 - Math.random() * 12, 0); c.lineTo(-14, 8); c.fill(); }
  if (tipo === 'ovo') { c.rotate(t * 10); c.fillStyle = '#fffbeb'; c.strokeStyle = '#111827'; c.lineWidth = 2; c.beginPath(); c.ellipse(0, 0, 8, 11, 0, 0, 7); c.fill(); c.stroke(); }
  c.restore();
}
