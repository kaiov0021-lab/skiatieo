/* dados.js - armas e arenas. Edite aqui para balancear ou criar conteúdo. */
'use strict';
const W = 1280, H = 720;
const CORES = ['#22d3ee', '#ff5d73'];

// len: comprimento | k: força do giro (maior = mais ágil) | dano | kb: empurrão | cd: recarga do especial (s)
const ARMAS = {
  espada:     { nome: 'Espada',            esp: 'Investida',      len: 62, k: 150, dano: 13, kb: 420, cd: 3.5, cor: '#e2e8f0', ico: '⚔️' },
  martelo:    { nome: 'Marreta',           esp: 'Terremoto',      len: 66, k: 70,  dano: 21, kb: 780, cd: 5,   cor: '#94a3b8', ico: '🔨' },
  machado:    { nome: 'Machado',           esp: 'Redemoinho',     len: 58, k: 100, dano: 17, kb: 520, cd: 5,   cor: '#f87171', ico: '🪓' },
  lanca:      { nome: 'Lança',             esp: 'Arremesso',      len: 94, k: 95,  dano: 13, kb: 430, cd: 3,   cor: '#fbbf24', ico: '🔱' },
  arco:       { nome: 'Arco',              esp: 'Chuva tripla',   len: 34, k: 180, dano: 6,  kb: 200, cd: 4,   cor: '#a3e635', ico: '🏹' },
  escudo:     { nome: 'Escudo',            esp: 'Aríete',         len: 34, k: 170, dano: 10, kb: 650, cd: 3,   cor: '#60a5fa', ico: '🛡️' },
  gelo:       { nome: 'Cajado de Gelo',    esp: 'Congelar',       len: 60, k: 130, dano: 9,  kb: 300, cd: 4.5, cor: '#7dd3fc', ico: '❄️' },
  raio:       { nome: 'Cajado do Trovão',  esp: 'Relâmpago',      len: 60, k: 130, dano: 9,  kb: 300, cd: 5,   cor: '#fde047', ico: '⚡' },
  gancho:     { nome: 'Gancho',            esp: 'Puxão',          len: 50, k: 140, dano: 11, kb: 280, cd: 3.5, cor: '#c084fc', ico: '🪝' },
  bazuca:     { nome: 'Bazuca',            esp: 'Foguete',        len: 52, k: 90,  dano: 9,  kb: 350, cd: 3.5, cor: '#4ade80', ico: '🚀' },
  frigideira: { nome: 'Frigideira',        esp: 'Rebatida',       len: 50, k: 140, dano: 13, kb: 600, cd: 3,   cor: '#cbd5e1', ico: '🍳' },
  frango:     { nome: 'Frango de Borracha',esp: 'Ovo explosivo',  len: 52, k: 150, dano: 7,  kb: 900, cd: 3.5, cor: '#fde68a', ico: '🐔' },
};
const IDS = Object.keys(ARMAS);

// p: [x, y, largura, altura, extras]  mx/my: amplitude do movimento, T: período, f: fase
const ARENAS = [
  { nome: 'Navio Pirata', ceu: ['#38bdf8', '#e0f2fe'], chao: '#92552f', topo: '#c4824f', perigo: 'agua', nivel: 665, g: 1800,
    spawn: [[380, 360], [900, 360]], p: [[250, 500, 780, 46], [130, 380, 150, 18, { my: 22, T: 5 }], [1000, 380, 150, 18, { my: 22, T: 5, f: .5 }], [560, 330, 160, 16]],
    caixas: [[520, 470, 'caixa'], [760, 470, 'barril'], [640, 300, 'caixa']] },
  { nome: 'Vulcão', ceu: ['#2b0a18', '#c2410c'], chao: '#3f2a2a', topo: '#7c4a3a', perigo: 'lava', nivel: 672, g: 1800, chuva: 'meteoro',
    spawn: [[240, 370], [1040, 370]], p: [[110, 500, 310, 40], [860, 500, 310, 40], [540, 470, 200, 24, { mx: 120, T: 7 }], [360, 320, 160, 18], [760, 320, 160, 18]],
    caixas: [[300, 470, 'barril'], [980, 470, 'barril']] },
  { nome: 'Geleira', ceu: ['#0f2a52', '#bae6fd'], chao: '#7dd3fc', topo: '#f0f9ff', perigo: 'agua', nivel: 668, g: 1800, gelo: true, chuva: 'estalactite',
    spawn: [[330, 380], [950, 380]], p: [[210, 510, 370, 40], [700, 510, 370, 40], [545, 380, 190, 18, { my: 35, T: 6 }], [120, 330, 140, 18], [1020, 330, 140, 18]],
    caixas: [[420, 480, 'caixa'], [860, 480, 'caixa']] },
  { nome: 'Serraria', ceu: ['#1f2937', '#78716c'], chao: '#44403c', topo: '#f59e0b', perigo: 'acido', nivel: 675, g: 1800,
    spawn: [[260, 440], [1020, 440]], p: [[120, 570, 1040, 34], [80, 380, 200, 18], [1000, 380, 200, 18], [520, 420, 240, 18], [540, 220, 200, 16, { mx: 260, T: 8 }]],
    serras: [[640, 560, 34, { mx: 300, T: 6 }], [640, 250, 26, { my: 90, T: 4 }]], caixas: [[180, 340, 'barril'], [1100, 340, 'caixa'], [640, 390, 'caixa']] },
  { nome: 'Base Lunar', ceu: ['#020617', '#312e81'], chao: '#475569', topo: '#cbd5e1', perigo: 'vazio', nivel: 800, g: 850,
    spawn: [[300, 390], [980, 390]], p: [[180, 520, 280, 34], [820, 520, 280, 34], [560, 590, 160, 20, { pula: true }], [520, 340, 240, 18, { my: 60, T: 7 }], [120, 270, 130, 16], [1030, 270, 130, 16]],
    caixas: [[260, 480, 'caixa'], [1020, 480, 'barril']] },
];

// posição de um objeto móvel no tempo t (igual nos dois computadores)
function movido(x, y, o, t) {
  if (!o || !o.T) return [x, y];
  const s = Math.sin((t / o.T + (o.f || 0)) * Math.PI * 2);
  return [x + (o.mx || 0) * s, y + (o.my || 0) * s];
}
