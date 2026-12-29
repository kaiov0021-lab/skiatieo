/* fisica.js - boneco ragdoll (integração de Verlet + "músculos") */
'use strict';
// 0 cabeça, 1 pescoço, 2 quadril, 3/4 joelhos, 5/6 pés, 7/8 cotovelos, 9/10 mãos
const RAIO = [15, 6, 8, 5, 5, 6, 6, 4, 4, 5, 5];
const MASSA = [1, 1.4, 1.6, .8, .8, .7, .7, .5, .5, .5, .5];
const OSSOS = [[0, 1, 22], [1, 2, 40], [2, 3, 24], [3, 5, 24], [2, 4, 24], [4, 6, 24], [1, 7, 20], [7, 9, 20], [1, 8, 20], [8, 10, 20]];
const DT = 1 / 60;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const difAng = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

function criarLutador(i, x, y, arma) {
  const dx = [0, 0, 0, -6, 6, -12, 12, -12, 12, -20, 20], dy = [-62, -40, 0, 22, 22, 46, 46, -24, -24, -10, -10];
  return {
    i, pts: dx.map((d, n) => ({ x: x + d, y: y + dy[n], px: x + d, py: y + dy[n] })),
    hp: 100, vivo: true, arma, ang: i ? Math.PI : 0, om: 0, face: i ? -1 : 1,
    chao: 0, chaoRef: null, pulos: 0, cimaAntes: false, passo: 0,
    stun: 0, gelado: 0, inv: 1, cd: 1, hitCd: 0, giro: 0, pancada: false, investida: 0, tiroAuto: 0, lavaCd: 0,
    in: { x: 0, y: 0, s: 0 }, sVisto: 0,
  };
}

function impulso(f, vx, vy, partes) {
  for (let n = 0; n < f.pts.length; n++) {
    if (partes && !partes.includes(n)) continue;
    f.pts[n].px -= vx * DT; f.pts[n].py -= vy * DT;
  }
}
const velocidade = (f) => ({ x: (f.pts[2].x - f.pts[2].px) / DT, y: (f.pts[2].y - f.pts[2].py) / DT });

// puxa um ponto para uma posição alvo sem injetar energia demais
function musculo(p, tx, ty, k) {
  const mx = (tx - p.x) * k, my = (ty - p.y) * k;
  p.x += mx; p.y += my; p.px += mx * .82; p.py += my * .82;
}

function controlar(f, mundo) {
  const P = f.pts, cong = f.gelado > 0;
  let ix = f.in.x, iy = f.in.y;
  if (!f.vivo || cong) ix = iy = 0;
  const mag = Math.hypot(ix, iy), tonto = f.stun > 0;
  if (ix > .2) f.face = 1; else if (ix < -.2) f.face = -1;

  // movimento horizontal: acelera o corpo até a velocidade desejada
  const v = velocidade(f);
  if (f.vivo && !cong && !tonto && f.investida <= 0) {
    const acel = f.chao > 0 ? (mundo.arena.gelo ? 5 : 16) : 5;
    if (Math.abs(ix) > .12 || f.chao > 0) {
      const alvo = ix * 330;
      if (!(Math.abs(v.x) > 340 && Math.sign(v.x) === Math.sign(ix))) impulso(f, (alvo - v.x) * acel * DT, 0);
    }
    // pulo e pulo duplo (empurrar o direcional para cima)
    const cima = iy < -.55;
    if (cima && !f.cimaAntes && (f.chao > 0 || f.pulos > 0)) {
      if (f.chao <= 0) f.pulos--;
      impulso(f, 0, -(mundo.arena.g < 1000 ? 540 : 700) - v.y);
      f.chao = 0; mundo.ev(['snd', 'pulo']);
    }
    f.cimaAntes = cima;
    if (iy > .6 && f.chao <= 0) impulso(f, 0, 38); // queda rápida
  }

  // arma: mola angular em direção ao direcional (é o que gera os golpes)
  const def = ARMAS[f.arma];
  if (f.giro > 0) f.om = 21 * f.face;
  else if (f.vivo && !cong) {
    let alvo = f.face > 0 ? -.35 : Math.PI + .35;
    if (mag > .2) alvo = Math.atan2(iy, ix) + Math.sin(mundo.t * 8 + f.i * 3) * .95;
    f.om += difAng(alvo, f.ang) * def.k * DT;
    f.om *= Math.exp(-(tonto ? 3 : 8.5) * DT);
  } else f.om *= .96;
  f.om = clamp(f.om, -24, 24);
  f.ang += f.om * DT;

  if (!f.vivo) return;
  // postura
  const forca = cong ? .5 : tonto ? .02 : 1;
  const hip = P[2], pesc = P[1];
  if (f.chao > 0 && !tonto) {
    const ch = f.chaoRef; // altura do chão
    if (ch !== null) musculo(hip, hip.x, ch - 47, .16 * forca);
  }
  const inclina = clamp(v.x / 330, -1, 1) * 9;
  musculo(pesc, hip.x + inclina, hip.y - 40, .2 * forca);
  musculo(P[0], pesc.x + inclina * .4, pesc.y - 22, .22 * forca);
  if (cong) return;
  // pernas
  if (f.chao > 0 && f.chaoRef !== null && !tonto) {
    f.passo += Math.abs(v.x) * DT * .055;
    const anda = Math.min(1, Math.abs(v.x) / 120);
    for (let l = 0; l < 2; l++) {
      const fase = f.passo + l * Math.PI;
      const fx = hip.x + (l ? 12 : -12) * (1 - anda) + Math.sin(fase) * 22 * anda * (v.x < 0 ? -1 : 1);
      const fy = f.chaoRef - 6 - Math.max(0, Math.cos(fase)) * 16 * anda;
      musculo(P[5 + l], fx, fy, .22);
      musculo(P[3 + l], (hip.x + fx) / 2 + f.face * 6, (hip.y + fy) / 2, .08);
    }
  } else if (!tonto) {
    musculo(P[5], hip.x - 13, hip.y + 42, .03); musculo(P[6], hip.x + 13, hip.y + 42, .03);
  }
  // braços: a mão principal segue a arma
  const cx = Math.cos(f.ang), cy = Math.sin(f.ang);
  const k = tonto ? .04 : .5;
  musculo(P[9], pesc.x + cx * 34, pesc.y + 6 + cy * 34, k);
  musculo(P[7], pesc.x + cx * 17 - cy * 5 * f.face, pesc.y + 6 + cy * 17 + Math.abs(cx) * 6, k * .5);
  musculo(P[10], pesc.x - f.face * 4 + cx * 14, pesc.y + 24, k * .12);
}

function integrar(f, mundo) {
  const g = mundo.arena.g * DT * DT;
  for (const p of f.pts) {
    let vx = (p.x - p.px) * .995, vy = (p.y - p.py) * .995;
    const s = Math.hypot(vx, vy); if (s > 26) { vx *= 26 / s; vy *= 26 / s; }
    p.px = p.x; p.py = p.y; p.x += vx; p.y += vy + g;
  }
}

function restricoes(f) {
  for (const [a, b, len] of OSSOS) {
    const p = f.pts[a], q = f.pts[b];
    const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || .001;
    const c = (d - len) / d, wp = 1 / MASSA[a], wq = 1 / MASSA[b], s = wp + wq;
    p.x += dx * c * wp / s; p.y += dy * c * wp / s;
    q.x -= dx * c * wq / s; q.y -= dy * c * wq / s;
  }
}

function colidir(f, solidos) {
  for (let n = 0; n < f.pts.length; n++) {
    const p = f.pts[n], r = RAIO[n];
    for (const s of solidos) {
      if (p.x < s.x - r || p.x > s.x + s.w + r || p.y < s.y - r || p.y > s.y + s.h + r) continue;
      // veio de cima?
      const antes = p.py - (s.y - s.vy);
      if (antes <= 2) {
        p.y = s.y - r; p.py = p.y;
        p.px = p.x - (p.x - p.px) * (f.vivo ? .93 : .8) ;
        p.x += s.vx; p.px += s.vx;
        if (s.pula && f.vivo && n === 5) impulso(f, 0, -950);
      } else {
        const e = p.x - (s.x - r), d = s.x + s.w + r - p.x, b = s.y + s.h + r - p.y, c = p.y - (s.y - r);
        const m = Math.min(e, d, b, c);
        if (m === c) { p.y = s.y - r; p.py = p.y; }
        else if (m === b) { p.y += b; p.py = p.y; }
        else if (m === e) { p.x -= e; p.px = p.x; }
        else { p.x += d; p.px = p.x; }
      }
    }
  }
}

// parado no chão: não deixa o boneco "escorregar" sozinho por causa dos músculos
function firmar(f, mundo) {
  const parado = f.vivo && f.chao > 0 && f.stun <= 0 && f.investida <= 0 && f.giro <= 0 && !mundo.arena.gelo && (Math.abs(f.in.x) <= .12 || f.gelado > 0);
  if (!parado) { f.ancora = null; return; }
  const x = f.pts[2].x;
  if (f.ancora === null || f.ancora === undefined || Math.abs(x - f.ancora) > 30) { f.ancora = x; return; }
  f.ancora += f.chaoVx;
  const c = (f.ancora - x) * .6;
  for (const p of f.pts) { p.x += c; p.px += c; }
}

// detecta apoio: procura chão logo abaixo do quadril
function apoio(f, solidos) {
  const h = f.pts[2];
  let melhor = null, vx = 0;
  if (h.y - h.py > -3) for (const s of solidos) {
    if (h.x < s.x - 8 || h.x > s.x + s.w + 8) continue;
    const d = s.y - h.y;
    if (d > 8 && d < 58 && (melhor === null || s.y < melhor)) { melhor = s.y; vx = s.vx; }
  }
  f.chaoRef = melhor; f.chaoVx = vx;
  if (melhor !== null) { f.chao = .1; f.pulos = 1; } else f.chao -= DT;
}
