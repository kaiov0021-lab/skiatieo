/* jogo.js - simulação oficial (roda só no anfitrião / no treino) */
'use strict';
const PONTOS_VITORIA = 5;

class Mundo {
  constructor() { this.placar = [0, 0]; this.eventos = []; this.rodada = 0; this.t = 0; this.in = [{ x: 0, y: 0, s: 0 }, { x: 0, y: 0, s: 0 }]; this.arenaId = Math.floor(Math.random() * ARENAS.length); this.novaRodada(); }
  ev(e) { this.eventos.push(e); }
  sorteiaArma(exceto) { let a; do a = IDS[Math.floor(Math.random() * IDS.length)]; while (a === exceto); return a; }

  novaRodada() {
    if (this.fim) { this.placar = [0, 0]; this.fim = false; this.rodada = 0; }
    this.rodada++;
    this.arenaId = (this.arenaId + 1) % ARENAS.length;
    const a = this.arena = ARENAS[this.arenaId];
    this.t = 0; this.intro = 1.6; this.over = 0; this.lento = 0; this.parada = 0; this.vencedor = -2;
    const arma0 = this.sorteiaArma();
    this.lut = a.spawn.map(([x, y], i) => criarLutador(i, x, y, i ? this.sorteiaArma(arma0) : arma0));
    this.lut.forEach((f, i) => { f.in = this.in[i]; f.sVisto = this.in[i].s; });
    this.tiros = []; this.itens = []; this.raios = [];
    this.caixas = (a.caixas || []).map(([x, y, tipo]) => ({ x, y, vx: 0, vy: 0, tipo, hp: 16, hit: 0, ok: true }));
    this.proxItem = 6; this.proxPerigo = 9; this.nivel = a.nivel; this.apertou = false;
  }

  solidos() {
    return this.arena.p.map(([x, y, w, h, o]) => {
      const [nx, ny] = movido(x, y, o, this.t), [ax, ay] = movido(x, y, o, this.t - DT);
      return { x: nx, y: ny, w, h, vx: nx - ax, vy: ny - ay, pula: o && o.pula };
    });
  }

  dano(f, qtd, vx, vy, x, y, crit) {
    if (!f.vivo || f.inv > 0 || this.over) return false;
    qtd = Math.round(qtd);
    f.hp = Math.max(0, f.hp - qtd);
    impulso(f, vx, vy, [0, 1, 2]); impulso(f, vx * .7, vy * .7, [3, 4, 5, 6, 7, 8, 9, 10]);
    f.stun = Math.max(f.stun, clamp(qtd / 70, .08, .4));
    f.chao = 0; f.gelado = 0;
    this.ev(['hit', Math.round(x), Math.round(y), qtd, crit ? 1 : 0, f.i]);
    if (crit) this.parada = .09;
    if (f.hp <= 0) this.morrer(f);
    return true;
  }

  morrer(f) {
    if (!f.vivo) return;
    f.vivo = false; f.hp = 0; f.giro = 0; f.gelado = 0;
    this.ev(['ko', Math.round(f.pts[2].x), Math.round(f.pts[2].y), f.i]);
    this.lento = 1.3;
    if (!this.over) this.over = 2.6;
  }

  explodir(x, y, raio, dano, dono, poupaDono) {
    this.ev(['boom', Math.round(x), Math.round(y), raio]);
    for (const f of this.lut) {
      const p = f.pts[2], dx = p.x - x, dy = p.y - 20 - y, d = Math.hypot(dx, dy);
      if (d > raio + 25 || (poupaDono && f.i === dono)) continue;
      const q = 1 - .5 * Math.min(1, d / raio), n = d || 1;
      this.dano(f, dano * q * (f.i === dono ? .4 : 1), dx / n * 720 * q, dy / n * 500 * q - 280, p.x, p.y - 20, false);
    }
    for (const c of this.caixas) if (c.ok && Math.hypot(c.x - x, c.y - y) < raio + 25) this.danoCaixa(c, 30, (c.x - x) * 4, -250);
  }

  danoCaixa(c, q, vx, vy) {
    if (!c.ok) return;
    c.hp -= q; c.vx += vx; c.vy += vy; c.hit = .3;
    this.ev(['clash', Math.round(c.x), Math.round(c.y)]);
    if (c.hp > 0) return;
    c.ok = false;
    if (c.tipo === 'barril') this.explodir(c.x, c.y, 140, 28, -1);
    else {
      this.ev(['quebra', Math.round(c.x), Math.round(c.y)]);
      this.itens.push({ x: c.x, y: c.y, vy: -300, arma: Math.random() < .35 ? 'vida' : this.sorteiaArma(), vida: 14, espera: .5 });
    }
  }

  atirar(tipo, f, ang, vel, extra) {
    const p = f.pts[9];
    this.tiros.push(Object.assign({ tipo, dono: f.i, x: p.x + Math.cos(ang) * 28, y: p.y + Math.sin(ang) * 28, vx: Math.cos(ang) * vel, vy: Math.sin(ang) * vel, vida: 3, g: 0 }, extra));
  }

  especial(f) {
    const def = ARMAS[f.arma], o = this.lut[1 - f.i];
    const m = Math.hypot(f.in.x, f.in.y);
    // sem direção no joystick, mira no oponente
    const ang = m > .3 ? Math.atan2(f.in.y, f.in.x) : Math.atan2(o.pts[1].y - f.pts[1].y, o.pts[1].x - f.pts[1].x);
    const cx = Math.cos(ang), cy = Math.sin(ang);
    f.cd = def.cd; f.face = cx < 0 ? -1 : 1;
    this.ev(['txt', Math.round(f.pts[0].x), Math.round(f.pts[0].y - 34), def.esp + '!', f.i]);
    this.ev(['snd', 'especial']);
    const v = velocidade(f);
    switch (f.arma) {
      case 'espada': impulso(f, cx * 850 - v.x, cy * 550 - 120 - v.y); f.investida = .28; f.ang = ang - 1.6 * f.face; f.om = 24 * f.face; f.inv = Math.max(f.inv, .25); break;
      case 'escudo': impulso(f, cx * 780 - v.x, cy * 450 - 100 - v.y); f.investida = .4; f.ang = ang; f.om = 0; f.inv = Math.max(f.inv, .4); break;
      case 'martelo': impulso(f, cx * 200, -650 - v.y); f.pancada = .28; f.chao = 0; break;
      case 'machado': f.giro = 1; impulso(f, cx * 260, -260); break;
      case 'frigideira': f.giro = .55; break;
      case 'lanca': this.atirar('lanca', f, ang, 1150, { g: 500 }); break;
      case 'arco': for (const d of [-.16, 0, .16]) this.atirar('flecha', f, ang + d, 980, { g: 600 }); break;
      case 'gelo': this.atirar('gelo', f, ang, 640); break;
      case 'raio': this.raios.push({ x: o.pts[2].x, t: .6, dono: f.i }); break;
      case 'gancho': this.atirar('gancho', f, ang, 1250, { vida: .5 }); break;
      case 'bazuca': this.atirar('foguete', f, ang, 620); impulso(f, -cx * 260, -cy * 160); break;
      case 'frango': this.atirar('ovo', f, ang - .25 * f.face, 640, { g: 1300, vida: 1.5 }); break;
    }
  }

  armas() {
    for (const f of this.lut) {
      if (!f.vivo || f.gelado > 0) continue;
      const def = ARMAS[f.arma], o = this.lut[1 - f.i], mao = f.pts[9];
      const cx = Math.cos(f.ang), cy = Math.sin(f.ang), v = velocidade(f);
      const ponta = def.len;
      // velocidade da ponta = corpo + giro
      const tvx = v.x - cy * f.om * (ponta + 20), tvy = v.y + cx * f.om * (ponta + 20);
      const ov = velocidade(o), rel = Math.hypot(tvx - ov.x, tvy - ov.y);
      const amostras = [];
      for (let s = .3; s <= 1.01; s += .14) amostras.push([mao.x + cx * ponta * s, mao.y + cy * ponta * s]);

      // caixas e barris
      for (const c of this.caixas) if (c.ok && c.hit <= 0 && rel > 220 && amostras.some(([x, y]) => Math.abs(x - c.x) < 28 && Math.abs(y - c.y) < 28))
        this.danoCaixa(c, def.dano * .8, tvx * .25, tvy * .25 - 100);

      // choque entre armas
      if (o.vivo && f.i === 0 && f.hitCd <= 0 && o.hitCd <= 0) {
        const od = ARMAS[o.arma], om = o.pts[9];
        for (const [x, y] of amostras) {
          const ox = Math.cos(o.ang), oy = Math.sin(o.ang);
          const s = clamp((x - om.x) * ox + (y - om.y) * oy, 12, od.len);
          if (Math.hypot(om.x + ox * s - x, om.y + oy * s - y) < 11 && Math.abs(f.om - o.om) > 4) {
            const a = f.om; f.om = -a * .7; o.om = -o.om * .7;
            const n = Math.sign(o.pts[2].x - f.pts[2].x) || 1;
            impulso(f, -n * od.kb * .35, -90); impulso(o, n * def.kb * .35, -90);
            f.hitCd = o.hitCd = .18; this.ev(['clash', Math.round(x), Math.round(y)]);
            break;
          }
        }
      }

      if (!o.vivo || f.hitCd > 0) continue;
      const investindo = f.investida > 0, girando = f.giro > 0;
      if (rel < 240 && !investindo && !girando && !f.in.x && !f.in.y) continue;
      if (rel < 170 && !investindo) continue;
      busca: for (const [x, y] of amostras) for (const n of [0, 1, 2, 3, 4]) {
        const p = o.pts[n];
        const q = n === 1 ? { x: (p.x + o.pts[2].x) / 2, y: (p.y + o.pts[2].y) / 2 } : p;
        if (Math.hypot(q.x - x, q.y - y) > RAIO[n] + 8) continue;
        const forca = clamp(rel / 750, .45, 1.45) * (investindo ? 1.25 : 1);
        const crit = n === 0 && forca > .85;
        let dx = o.pts[2].x - f.pts[2].x, dy = o.pts[2].y - f.pts[2].y; const d = Math.hypot(dx, dy) || 1;
        dx = dx / d * .7 + tvx / (rel || 1) * .3; dy = dy / d * .5 + tvy / (rel || 1) * .3;
        const kb = def.kb * clamp(forca, .7, 1.3);
        if (this.dano(o, def.dano * forca * (crit ? 1.5 : 1), dx * kb, dy * kb - kb * .4, x, y, crit)) f.hitCd = .42;
        break busca;
      }
    }
  }

  projeteis() {
    const solidos = this.solidos();
    for (const b of this.tiros) {
      b.vida -= DT; b.vy += b.g * DT;
      const passos = 3;
      for (let k = 0; k < passos && b.vida > 0; k++) {
        b.x += b.vx * DT / passos; b.y += b.vy * DT / passos;
        // rebatida por frigideira ou escudo
        for (const f of this.lut) {
          if (!f.vivo || f.i === b.dono || (f.arma !== 'frigideira' && f.arma !== 'escudo')) continue;
          const m = f.pts[9], r = f.giro > 0 ? 80 : 34;
          const px = m.x + Math.cos(f.ang) * 26, py = m.y + Math.sin(f.ang) * 26;
          if (Math.hypot(b.x - px, b.y - py) < r) { b.vx *= -1.15; b.vy = -Math.abs(b.vy) * .5 - 60; b.dono = f.i; b.x += b.vx * DT; this.ev(['clash', Math.round(b.x), Math.round(b.y)]); }
        }
        for (const f of this.lut) {
          if (!f.vivo || f.i === b.dono || b.vida <= 0) continue;
          if (![0, 1, 2, 3, 4].some(n => Math.hypot(f.pts[n].x - b.x, f.pts[n].y - b.y) < RAIO[n] + 11)) continue;
          this.impacto(b, f);
        }
        if (b.vida <= 0) break;
        const c = this.caixas.find(c => c.ok && Math.abs(c.x - b.x) < 24 && Math.abs(c.y - b.y) < 24);
        if (c) { this.danoCaixa(c, 14, b.vx * .15, -120); this.impacto(b, null); }
        const s = solidos.find(s => b.x > s.x && b.x < s.x + s.w && b.y > s.y && b.y < s.y + s.h);
        if (s) {
          if (b.tipo === 'ovo') { b.y = s.y - 2; b.vy = -Math.abs(b.vy) * .65; }
          else this.impacto(b, null);
        }
      }
      if ((b.tipo === 'ovo' || b.tipo === 'foguete') && b.vida <= 0 && !b.fim) this.impacto(b, null);
    }
    this.tiros = this.tiros.filter(b => b.vida > 0 && b.x > -100 && b.x < W + 100 && b.y < H + 100 && b.y > -600);
  }

  impacto(b, f) {
    b.vida = 0; b.fim = true;
    const n = Math.sign(b.vx) || 1;
    if (b.tipo === 'foguete') return this.explodir(b.x, b.y, 125, 24, b.dono);
    if (b.tipo === 'ovo') return this.explodir(b.x, b.y, 115, 20, b.dono);
    if (!f) return this.ev(['clash', Math.round(b.x), Math.round(b.y)]);
    if (b.tipo === 'flecha') this.dano(f, 9, n * 220, -120, b.x, b.y);
    if (b.tipo === 'lanca') this.dano(f, 20, n * 600, -250, b.x, b.y, true);
    if (b.tipo === 'gelo' && this.dano(f, 10, n * 100, -80, b.x, b.y)) { f.gelado = 1.5; f.stun = 0; this.ev(['snd', 'gelo']); }
    if (b.tipo === 'gancho') {
      const d = this.lut[b.dono], dx = d.pts[2].x - f.pts[2].x, dy = d.pts[2].y - f.pts[2].y;
      if (this.dano(f, 11, 0, 0, b.x, b.y)) impulso(f, dx * 2.6, dy * 2 - 320);
    }
  }

  cenario() {
    const a = this.arena, solidos = this.solidos();
    // caixas
    for (const c of this.caixas) {
      if (!c.ok) continue;
      c.hit -= DT; c.vy += a.g * DT; const ay = c.y;
      c.x += c.vx * DT; c.y += c.vy * DT; c.vx *= .97;
      for (const s of solidos) if (c.x > s.x - 18 && c.x < s.x + s.w + 18 && ay + 20 <= s.y - s.vy + 6 && c.y + 20 > s.y) { c.y = s.y - 20; c.vy = 0; c.x += s.vx; c.vx *= .9; }
      for (const f of this.lut) for (const n of [2, 5, 6]) {
        const p = f.pts[n], dx = p.x - c.x, dy = p.y - c.y;
        if (Math.abs(dx) < 24 && Math.abs(dy) < 24) { c.vx -= Math.sign(dx) * 12; p.x += Math.sign(dx) * 1.5; }
      }
      if (c.y > this.nivel) { c.ok = false; this.ev(['splash', Math.round(c.x), this.nivel]); }
    }
    // itens caídos
    for (const it of this.itens) {
      it.vida -= DT; it.espera -= DT; it.vy = Math.min(it.vy + 700 * DT, 260); const ay = it.y; it.y += it.vy * DT;
      for (const s of solidos) if (it.x > s.x && it.x < s.x + s.w && ay + 16 <= s.y + 6 && it.y + 16 > s.y) { it.y = s.y - 16; it.vy = 0; it.x += s.vx; }
      if (it.espera > 0) continue;
      for (const f of this.lut) {
        if (!f.vivo || it.vida <= 0 || !f.pts.some(p => Math.hypot(p.x - it.x, p.y - it.y) < 28)) continue;
        it.vida = 0;
        if (it.arma === 'vida') { f.hp = Math.min(100, f.hp + 30); this.ev(['txt', Math.round(it.x), Math.round(it.y - 30), '+30', f.i]); }
        else { f.arma = it.arma; f.cd = .5; f.giro = 0; this.ev(['txt', Math.round(it.x), Math.round(it.y - 30), ARMAS[it.arma].nome, f.i]); }
        this.ev(['snd', 'pega']);
      }
    }
    this.itens = this.itens.filter(i => i.vida > 0 && i.y < this.nivel);
    if ((this.proxItem -= DT) <= 0) {
      this.proxItem = 8;
      const s = solidos[Math.floor(Math.random() * solidos.length)];
      if (this.itens.length < 2) this.itens.push({ x: s.x + 20 + Math.random() * (s.w - 40), y: -20, vy: 0, arma: Math.random() < .25 ? 'vida' : this.sorteiaArma(), vida: 16, espera: 0 });
    }
    // chuva de meteoros / estalactites
    if (a.chuva && (this.proxPerigo -= DT) <= 0) {
      this.proxPerigo = 3.5 + Math.random() * 3;
      const x = 150 + Math.random() * 980, met = a.chuva === 'meteoro';
      this.tiros.push({ tipo: met ? 'foguete' : 'lanca', dono: -1, x, y: -500, vx: met ? (Math.random() - .5) * 160 : 0, vy: 380, g: met ? 0 : 300, vida: 4 });
      this.ev(['aviso', Math.round(x)]);
    }
    // relâmpagos
    for (const r of this.raios) {
      r.t -= DT;
      if (r.t <= 0) {
        this.ev(['bolt', Math.round(r.x)]);
        for (const f of this.lut) if (f.i !== r.dono && Math.abs(f.pts[2].x - r.x) < 55) this.dano(f, 24, 0, -450, f.pts[0].x, f.pts[0].y, true);
        for (const c of this.caixas) if (c.ok && Math.abs(c.x - r.x) < 55) this.danoCaixa(c, 30, 0, -200);
      }
    }
    this.raios = this.raios.filter(r => r.t > 0);
    // serras
    for (const [x, y, r, o] of a.serras || []) {
      const [sx, sy] = movido(x, y, o, this.t);
      for (const f of this.lut) {
        if (f.hitSerra > 0) continue;
        const p = f.pts.find(p => Math.hypot(p.x - sx, p.y - sy) < r + 6);
        if (p && this.dano(f, 16, Math.sign(p.x - sx) * 450, -560, p.x, p.y)) f.hitSerra = .6;
      }
    }
  }

  perigos() {
    const a = this.arena;
    // morte súbita: rodada longa demais faz o perigo subir
    if (this.t > 40 && !this.over) {
      if (!this.apertou) { this.apertou = true; this.ev(['txt', W / 2, 190, 'MORTE SÚBITA!', 1]); this.ev(['snd', 'especial']); }
      if (a.perigo === 'vazio') { for (const f of this.lut) if (f.vivo && (f.hp -= DT * 5) <= 0) this.morrer(f); }
      else this.nivel = Math.max(150, a.nivel - (this.t - 40) * 12);
    }
    for (const f of this.lut) {
      const h = f.pts[2];
      const fora = h.x < -90 || h.x > W + 90 || h.y > H + 120;
      if (!fora && (a.perigo === 'vazio' || h.y < this.nivel)) continue;
      if (a.perigo === 'lava' && !fora) {
        if (f.lavaCd <= 0) {
          f.lavaCd = .5; this.ev(['splash', Math.round(h.x), this.nivel]);
          if (f.vivo) { f.inv = 0; this.dano(f, 34, 0, 0, h.x, this.nivel - 20); }
          const v = velocidade(f); impulso(f, (W / 2 - h.x) * .5 - v.x, -1150 - v.y);
          f.pulos = 1;
        }
      } else if (f.vivo) {
        this.ev(['splash', Math.round(clamp(h.x, 0, W)), Math.min(this.nivel, H - 5)]);
        this.morrer(f);
      }
      if (!f.vivo && a.perigo !== 'vazio') for (const p of f.pts) { p.px = p.x - (p.x - p.px) * .9; p.py = p.y - (p.y - p.py) * .8; }
    }
  }

  // um quadro da simulação; devolve false quando congelado pelo "hit stop"
  passo() {
    if (this.parada > 0) { this.parada -= DT; return; }
    if (this.fim) { this.animar(); return; }
    if (this.intro > 0) { this.intro -= DT; this.lut.forEach(f => { f.sVisto = f.in.s; }); this.animar(true); return; }
    this.animar();
    if (this.over && (this.over -= DT) <= 0) {
      const vivos = this.lut.filter(f => f.vivo);
      if (this.vencedor === -2) {
        this.vencedor = vivos.length === 1 ? vivos[0].i : -1;
        if (this.vencedor >= 0) this.placar[this.vencedor]++;
        if (this.vencedor >= 0 && this.placar[this.vencedor] >= PONTOS_VITORIA) { this.fim = true; this.over = 0; this.ev(['snd', 'vitoria']); return; }
        this.over = 1.3; this.ev(['snd', 'ponto']);
      } else this.novaRodada();
    }
  }

  animar(parado) {
    this.t += DT; this.lento -= DT;
    const solidos = this.solidos();
    for (const f of this.lut) {
      f.cd -= DT; f.hitCd -= DT; f.stun -= DT; f.gelado -= DT; f.inv -= DT; f.lavaCd -= DT; f.hitSerra = (f.hitSerra || 0) - DT;
      f.investida -= DT; f.giro -= DT;
      if (!parado && f.vivo) {
        if (f.in.s !== f.sVisto) { f.sVisto = f.in.s; if (f.cd <= 0 && f.gelado <= 0) this.especial(f); }
        if (f.pancada > 0) { f.pancada -= DT; if (f.pancada <= 0) { impulso(f, 0, 1100); f.pancada = -1; } }
        else if (f.pancada === -1 && f.chaoRef !== null) { f.pancada = false; this.explodir(f.pts[2].x, f.chaoRef - 15, 175, 24, f.i, true); }
        // arco dispara sozinho enquanto mira
        if (f.arma === 'arco' && f.gelado <= 0 && Math.hypot(f.in.x, f.in.y) > .4 && (f.tiroAuto -= DT) <= 0) { f.tiroAuto = .85; this.atirar('flecha', f, Math.atan2(f.in.y, f.in.x), 850, { g: 650 }); }
      }
      apoio(f, solidos);
      controlar(f, this);
      integrar(f, this);
    }
    for (let k = 0; k < 5; k++) for (const f of this.lut) { restricoes(f); colidir(f, solidos); }
    for (const f of this.lut) firmar(f, this);
    // os corpos se empurram
    const [a, b] = this.lut;
    for (const n of [1, 2]) for (const m of [1, 2]) {
      const p = a.pts[n], q = b.pts[m], dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy);
      if (d < 22 && d > .1) { const c = (22 - d) / d * .25; p.x -= dx * c; p.y -= dy * c; q.x += dx * c; q.y += dy * c; }
    }
    if (parado) return;
    this.armas(); this.projeteis(); this.cenario(); this.perigos();
  }

  // foto do estado: é o que se desenha na tela e o que vai pela rede
  foto() {
    const r = Math.round;
    return {
      a: this.arenaId, nv: Math.round(this.nivel), t: +this.t.toFixed(3), in: +Math.max(0, this.intro).toFixed(2), rd: this.rodada,
      sc: this.placar.slice(), v: this.vencedor, fim: this.fim ? 1 : 0, lm: this.lento > 0 ? 1 : 0,
      f: this.lut.map(f => ({ p: f.pts.flatMap(p => [r(p.x), r(p.y)]), hp: Math.ceil(f.hp), w: f.arma, g: +f.ang.toFixed(2), cd: +Math.max(0, f.cd).toFixed(1), ice: f.gelado > 0 ? 1 : 0, inv: f.inv > 0 ? 1 : 0, live: f.vivo ? 1 : 0, giro: f.giro > 0 ? 1 : 0 })),
      pr: this.tiros.map(b => [b.tipo, r(b.x), r(b.y), +Math.atan2(b.vy, b.vx).toFixed(2), b.dono]),
      it: this.itens.map(i => [r(i.x), r(i.y), i.arma]),
      cx: this.caixas.filter(c => c.ok).map(c => [r(c.x), r(c.y), c.tipo]),
      ry: this.raios.map(x => r(x.x)),
    };
  }
}

/* bot simples para treinar sozinho */
function bot(m, i) {
  const f = m.lut[i], o = m.lut[1 - i], c = m.in[i];
  if (!f.vivo) { c.x = c.y = 0; return; }
  const dx = o.pts[2].x - f.pts[2].x, dy = o.pts[2].y - f.pts[2].y, d = Math.hypot(dx, dy) || 1;
  const h = f.pts[2], sol = m.solidos();
  const temChao = (x) => sol.some(s => x > s.x && x < s.x + s.w && s.y > h.y - 20);
  let x = clamp(dx / 90, -.8, .8), y = dy < -70 ? -1 : 0;
  if (d < 130) { x = Math.cos(m.t * 6) * .9; y = Math.sin(m.t * 6) * .9; }
  if (!temChao(h.x + Math.sign(x) * 60)) {
    const alvo = sol.reduce((a, s) => Math.abs(s.x + s.w / 2 - h.x) < Math.abs(a.x + a.w / 2 - h.x) ? s : a);
    x = Math.sign(alvo.x + alvo.w / 2 - h.x) * .7;
    if (!temChao(h.x)) y = -1; else if (dy > -70) x = temChao(h.x + Math.sign(dx) * 140) ? x : 0;
  }
  if (y === -1 && Math.floor(m.t * 3) % 2) y = 0; // solta para pular de novo
  c.x = x; c.y = y;
  if (f.cd <= 0 && m.intro <= 0 && d < 420 && Math.random() < .02) c.s++;
}
