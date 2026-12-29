/* rede.js - lobby, controles, conexão P2P (PeerJS/WebRTC) e laço principal */
'use strict';
const PREFIXO = 'duelo-palito-v1-';
const LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
/* Opções do PeerJS. Para redes que bloqueiam P2P, coloque aqui um servidor TURN próprio, ex.:
   config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'turn:SEU_TURN:3478', username: 'u', credential: 's' }] } */
const PEER_OPCOES = window.PEER_OPCOES || {};
const ATRASO = 90; // ms de "colchão" do convidado para suavizar a rede

const $ = (id) => document.getElementById(id);
const App = { modo: null, mundo: null, peer: null, conn: null, fila: [], desvio: null, ultima: 0, ultimoMsg: 0, ping: 0, quadro: 0, pendentes: [] };

/* ---------- controles ---------- */
const Ctl = { x: 0, y: 0, s: 0, teclas: {}, joy: null };
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  const k = e.key.toLowerCase();
  if (!e.repeat && [' ', 'j', 'f', 'enter'].includes(k)) { if (App.modo) especialApertado(); }
  if (k.startsWith('arrow') || k === ' ') e.preventDefault();
  Ctl.teclas[k] = true;
});
addEventListener('keyup', (e) => { Ctl.teclas[e.key.toLowerCase()] = false; });
addEventListener('blur', () => { Ctl.teclas = {}; Ctl.joy = null; });
function especialApertado() { Ctl.s++; enviarEntrada(); }
function lerControles() {
  const t = Ctl.teclas;
  let x = (t.d || t.arrowright ? 1 : 0) - (t.a || t.arrowleft ? 1 : 0);
  let y = (t.s || t.arrowdown ? 1 : 0) - (t.w || t.arrowup ? 1 : 0);
  if (Ctl.joy) { x = Ctl.joy.x; y = Ctl.joy.y; }
  Ctl.x = +x.toFixed(2); Ctl.y = +y.toFixed(2);
}
function iniciarToque() {
  const zona = $('zona'), base = $('joy'), pino = $('pino');
  let id = null, ox = 0, oy = 0;
  zona.addEventListener('pointerdown', (e) => {
    if (id !== null) return;
    id = e.pointerId; ox = e.clientX; oy = e.clientY; zona.setPointerCapture(id);
    base.style.left = ox + 'px'; base.style.top = oy + 'px'; base.classList.add('on');
    Ctl.joy = { x: 0, y: 0 }; Som.ligar();
  });
  zona.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return;
    let dx = (e.clientX - ox) / 55, dy = (e.clientY - oy) / 55; const m = Math.hypot(dx, dy);
    if (m > 1) { dx /= m; dy /= m; }
    Ctl.joy = { x: dx, y: dy };
    pino.style.transform = `translate(${dx * 45}px,${dy * 45}px)`;
  });
  const solta = (e) => { if (e.pointerId !== id) return; id = null; Ctl.joy = null; base.classList.remove('on'); pino.style.transform = ''; };
  zona.addEventListener('pointerup', solta); zona.addEventListener('pointercancel', solta);
  $('btnEsp').addEventListener('pointerdown', (e) => { e.preventDefault(); Som.ligar(); especialApertado(); });
  if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('toque');
}

/* ---------- conexão ---------- */
const status = (s) => { $('status').textContent = s; };
function codigoNovo() { return Array.from({ length: 4 }, () => LETRAS[Math.floor(Math.random() * LETRAS.length)]).join(''); }
function enviar(m) { if (App.conn && App.conn.open) App.conn.send(m); }
function enviarEntrada() { if (App.modo === 'convidado') enviar({ k: 'i', x: Ctl.x, y: Ctl.y, s: Ctl.s }); }

function criarSala(tentativa = 0) {
  if (!window.Peer) return status('Não consegui carregar o PeerJS. Verifique a internet e recarregue.');
  encerrar(); Som.ligar();
  const codigo = codigoNovo();
  status('Criando sala…');
  const peer = App.peer = new Peer(PREFIXO + codigo, PEER_OPCOES);
  peer.on('open', () => { $('codigo').textContent = codigo; $('sala').hidden = false; status('Aguardando seu amigo entrar…'); });
  peer.on('connection', (conn) => {
    if (App.conn) { conn.on('open', () => { conn.send({ k: 'cheia' }); setTimeout(() => conn.close(), 500); }); return; }
    ligarConexao(conn, 'anfitriao');
  });
  peer.on('error', (e) => {
    if (e.type === 'unavailable-id' && tentativa < 5) return criarSala(tentativa + 1);
    if (!App.modo) status('Erro de conexão: ' + e.type);
  });
  peer.on('disconnected', () => { if (!peer.destroyed) peer.reconnect(); });
}

function entrarSala() {
  if (!window.Peer) return status('Não consegui carregar o PeerJS. Verifique a internet e recarregue.');
  const codigo = $('entrada').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (codigo.length !== 4) return status('O código tem 4 caracteres.');
  encerrar(); Som.ligar(); status('Conectando…');
  const peer = App.peer = new Peer(PEER_OPCOES);
  peer.on('open', () => ligarConexao(peer.connect(PREFIXO + codigo, { reliable: true, serialization: 'json' }), 'convidado'));
  peer.on('error', (e) => { if (!App.modo) status(e.type === 'peer-unavailable' ? 'Sala não encontrada. Confira o código.' : 'Erro de conexão: ' + e.type); });
  App.limite = setTimeout(() => { if (!App.modo) status('Não conectou. Tente outra rede (Wi-Fi no lugar de 4G, ou o contrário).'); }, 15000);
}

function ligarConexao(conn, modo) {
  App.conn = conn;
  conn.on('open', () => {
    clearTimeout(App.limite);
    App.ultimoMsg = performance.now();
    if (modo === 'anfitriao') comecar('anfitriao');
    else comecar('convidado');
  });
  conn.on('data', (m) => receber(m));
  conn.on('close', () => { if (App.conn === conn) caiu('O outro jogador saiu.'); });
  conn.on('error', () => { if (App.conn === conn) caiu('A conexão falhou.'); });
}

function receber(m) {
  const agora = performance.now(); App.ultimoMsg = agora;
  if (m.k === 'i' && App.modo === 'anfitriao') {
    const c = App.mundo.in[1];
    c.x = clamp(+m.x || 0, -1, 1); c.y = clamp(+m.y || 0, -1, 1); c.s = m.s | 0;
  }
  if (m.k === 's' && App.modo === 'convidado') {
    const d = agora - m.w;
    // menor atraso visto = referência do relógio (deixa subir devagar se a rede piorar)
    App.desvio = App.desvio === null ? d : Math.min(d, App.desvio + .5);
    App.fila.push(m);
    if (App.fila.length > 90) { const velho = App.fila.shift(); App.pendentes.push(...velho.ev); velho.ev = []; }
  }
  if (m.k === 'ping') enviar({ k: 'pong', w: m.w });
  if (m.k === 'pong') App.ping = Math.round(agora - m.w);
  if (m.k === 'cheia') caiu('Essa sala já está cheia.');
  if (m.k === 'denovo' && App.modo === 'anfitriao' && App.mundo.fim) App.mundo.novaRodada();
}

function encerrar() {
  clearTimeout(App.limite);
  const p = App.peer; App.conn = null; App.peer = null; App.modo = null; App.mundo = null;
  App.fila = []; App.desvio = null; App.pendentes = [];
  if (p) p.destroy();
}
function caiu(msg) { encerrar(); menu(); status(msg); }
function menu() {
  document.body.classList.remove('jogando'); $('menu').hidden = false; $('sala').hidden = true; $('fim').hidden = true;
}
function comecar(modo) {
  App.modo = modo;
  if (modo !== 'convidado') App.mundo = new Mundo();
  Tela.limpar(); Ctl.s = 0;
  $('menu').hidden = true; document.body.classList.add('jogando'); status('');
}

/* ---------- laço principal ---------- */
function tique() {
  const agora = performance.now();
  if (!App.modo) { App.ultima = agora; return; }
  lerControles();
  if (App.modo !== 'treino' && agora - App.ultimoMsg > 9000) return caiu('Conexão perdida.');
  if (++App.quadro % 60 === 0 && App.modo !== 'treino') enviar({ k: 'ping', w: agora });

  if (App.modo === 'convidado') { if (App.quadro % 2 === 0) enviarEntrada(); App.ultima = agora; return; }

  const m = App.mundo;
  Object.assign(m.in[0], { x: Ctl.x, y: Ctl.y, s: Ctl.s });
  // passo fixo de 60 Hz; câmera lenta só muda o ritmo, não a física
  let acum = App.acum || 0;
  acum += Math.min(.1, (agora - App.ultima) / 1000) * (m.lento > 0 ? .35 : 1);
  App.ultima = agora;
  while (acum >= DT) { if (App.modo === 'treino') bot(m, 1); m.passo(); acum -= DT; }
  App.acum = acum;

  if (App.modo === 'anfitriao') {
    if (agora - (App.enviado || 0) >= 31) {
      App.enviado = agora;
      // se a rede engasgar, pula fotos em vez de acumular atraso
      const canal = App.conn && App.conn.dataChannel;
      if (!canal || canal.bufferedAmount < 60000 || App.pendentes.length) {
        enviar(Object.assign(m.foto(), { k: 's', w: Math.round(agora), ev: App.pendentes }));
        App.pendentes = [];
      }
    }
    for (const e of m.eventos) App.pendentes.push(e);
  }
  for (const e of m.eventos) Tela.evento(e, m.arena);
  m.eventos = [];
}

// convidado: mostra o passado recente, interpolando entre duas fotos
function fotoConvidado() {
  const f = App.fila;
  if (!f.length) return null;
  const alvo = performance.now() - App.desvio - ATRASO;
  while (f.length > 1 && f[1].w <= alvo) { const velho = f.shift(); App.pendentes.push(...velho.ev); }
  const a = f[0];
  if (a.w <= alvo && !a.tocado) { a.tocado = true; App.pendentes.push(...a.ev); a.ev = []; }
  for (const e of App.pendentes) Tela.evento(e, ARENAS[a.a]);
  App.pendentes = [];
  const b = f[1];
  if (!b || a.rd !== b.rd || alvo <= a.w) return a;
  const k = clamp((alvo - a.w) / (b.w - a.w), 0, 1), mix = (u, v) => u + (v - u) * k;
  return Object.assign({}, a, {
    t: mix(a.t, b.t),
    f: a.f.map((l, i) => Object.assign({}, l, { p: l.p.map((v, n) => mix(v, b.f[i].p[n])), g: l.g + difAng(b.f[i].g, l.g) * k })),
    pr: a.pr.map((p, i) => { const q = b.pr[i]; return q && q[0] === p[0] && q[4] === p[4] && Math.hypot(q[1] - p[1], q[2] - p[2]) < 120 ? [p[0], mix(p[1], q[1]), mix(p[2], q[2]), p[3], p[4]] : p; }),
  });
}

let antes = performance.now(), demo = null;
function desenhar(agora) {
  requestAnimationFrame(desenhar);
  const dt = Math.min(.05, (agora - antes) / 1000); antes = agora;
  const eu = App.modo === 'convidado' ? 1 : 0;
  let s = null;
  if (App.modo === 'convidado') s = fotoConvidado();
  else if (App.modo) s = App.mundo.foto();
  if (!s) { // fundo animado do menu: dois bots lutando
    if (!demo) demo = new Mundo();
    bot(demo, 0); bot(demo, 1); demo.passo(); if (demo.fim) demo.novaRodada(); demo.eventos = [];
    Tela.desenhar(demo.foto(), dt, -1);
    return;
  }
  Tela.desenhar(s, dt, eu);
  $('fim').hidden = !s.fim;
  $('ping').textContent = App.modo === 'treino' ? 'Treino' : `${eu ? 'Você é o VERMELHO' : 'Você é o AZUL'} · ping ${App.ping} ms`;
  $('btnEsp').classList.toggle('carregando', s.f[eu].cd > 0);
  $('btnEsp').textContent = ARMAS[s.f[eu].w].ico;
}

// um Worker dá o ritmo: não é tão freado quanto a aba quando ela perde o foco
function relogio() {
  try {
    const url = URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),16)'], { type: 'text/javascript' }));
    new Worker(url).onmessage = tique;
  } catch (e) { setInterval(tique, 16); }
}

addEventListener('DOMContentLoaded', () => {
  Tela.iniciar($('tela')); iniciarToque(); relogio(); requestAnimationFrame(desenhar);
  $('btnCriar').onclick = () => criarSala();
  $('btnEntrar').onclick = entrarSala;
  $('entrada').addEventListener('keydown', (e) => { if (e.key === 'Enter') entrarSala(); });
  $('btnTreino').onclick = () => { encerrar(); Som.ligar(); comecar('treino'); };
  $('btnLink').onclick = async () => {
    const link = `${location.origin}${location.pathname}?sala=${$('codigo').textContent}`;
    try { if (navigator.share) await navigator.share({ title: 'Duelo Palito', url: link }); else { await navigator.clipboard.writeText(link); status('Link copiado!'); } } catch (e) { status(link); }
  };
  $('btnDeNovo').onclick = () => { if (App.modo === 'convidado') enviar({ k: 'denovo' }); else if (App.mundo) App.mundo.novaRodada(); };
  $('btnSair').onclick = $('btnSair2').onclick = () => { encerrar(); menu(); status(''); };
  $('btnSom').onclick = () => { Som.mudo = !Som.mudo; $('btnSom').textContent = Som.mudo ? '🔇' : '🔊'; };
  const sala = new URLSearchParams(location.search).get('sala');
  if (sala) { $('entrada').value = sala.slice(0, 4).toUpperCase(); status('Toque em "Entrar" para jogar.'); }
});
