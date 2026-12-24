/* Efectos de sonido del árbol de dados, hechos en el momento con Web Audio (sin archivos).
   Los dados suenan a copas de cristal que se tocan; todo con un poco de eco para que suene mágico.
   El navegador solo deja sonar después de un toque o clic: se desbloquea solo con el primero. */
let ac = null, salida = null, eco = null;

function crear() {
  if (ac) return;
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
  ac = new C();
  salida = ac.createGain(); salida.gain.value = 0.85;
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.attack.value = 0.002; comp.release.value = 0.2;
  salida.connect(comp); comp.connect(ac.destination);
  // reverberación larga y brillante: la sala donde suenan los cristales
  const largo = Math.floor(ac.sampleRate * 3.2), ir = ac.createBuffer(2, largo, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < largo; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / largo, 3.6); }
  eco = ac.createConvolver(); eco.buffer = ir;
  const ecoVol = ac.createGain(); ecoVol.gain.value = 0.5; eco.connect(ecoVol); ecoVol.connect(salida);
}
// iPhone: "playback" suena aunque la palanquita de silencio esté puesta (Safari 17 o más nuevo)
function sesion() { try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {} }
export function desbloquear() {
  sesion(); crear(); if (!ac) return;
  if (ac.state !== 'running') ac.resume().catch(() => {});
  try { const b = ac.createBuffer(1, 1, ac.sampleRate), s = ac.createBufferSource(); s.buffer = b; s.connect(ac.destination); s.start(0); } catch (e) {}
}
['pointerdown', 'touchstart', 'touchend', 'click', 'keydown'].forEach(ev => addEventListener(ev, desbloquear, { capture: true, passive: true }));
document.addEventListener('visibilitychange', () => { if (!document.hidden && ac && ac.state !== 'running') ac.resume().catch(() => {}); });
const listo = () => ac && ac.state === 'running';

let ruidoBuf = null;
function ruido() {
  if (!ruidoBuf) { const n = ac.sampleRate * 2; ruidoBuf = ac.createBuffer(1, n, ac.sampleRate); const d = ruidoBuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; }
  const s = ac.createBufferSource(); s.buffer = ruidoBuf; s.loop = true; return s;
}

/* una copa de cristal: modos de vibración de una copa (no armónicos), ataque muy cortito y cola larga */
const MODOS = [[1, 1, 1], [2.32, 0.38, 0.7], [4.25, 0.16, 0.45], [6.63, 0.07, 0.3]];
function cristal(frec, t, vol, largo = 1.6, pan = 0, conEco = 0.7) {
  const p = ac.createStereoPanner ? ac.createStereoPanner() : null;
  const bus = ac.createGain(); bus.gain.value = 1;
  if (p) { p.pan.value = Math.max(-1, Math.min(1, pan)); bus.connect(p); p.connect(salida); } else bus.connect(salida);
  if (conEco) { const e = ac.createGain(); e.gain.value = conEco; bus.connect(e); e.connect(eco); }
  for (const [m, v, dur] of MODOS) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.value = frec * m * (1 + (Math.random() - 0.5) * 0.004);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * v, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + largo * dur);
    o.connect(g); g.connect(bus); o.start(t); o.stop(t + largo * dur + 0.05);
  }
  // el "tic" del golpe: un instante de ruido agudo
  const s = ruido(), f = ac.createBiquadFilter(), g = ac.createGain();
  f.type = 'highpass'; f.frequency.value = 5000;
  g.gain.setValueAtTime(vol * 0.5, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.02);
  s.connect(f); f.connect(g); g.connect(bus); s.start(t); s.stop(t + 0.03);
}

// notas de una escala pentatónica aguda: cualquier combinación suena linda (como campanitas de viento)
const ESCALA = [1046.5, 1174.66, 1318.51, 1567.98, 1760, 2093, 2349.32, 2637.02, 3135.96];
const nota = (grave = 0) => ESCALA[Math.max(0, Math.min(ESCALA.length - 1, Math.floor(Math.random() * 6) + 3 - Math.round(grave * 3)))];

/* cada dado tiene su propia "voz" de cristal (como objetos de verdad: el mismo dado siempre suena igual,
   y cada uno distinto): su nota, el segundo modo de vibración y cuánto dura */
const NOTAS = [880, 987.77, 1108.73, 1318.51, 1479.98, 1760, 1975.53, 2217.46, 2637.02, 2959.96, 3520];
export function voz(semilla, grande = false) {
  const h = k => { const x = Math.sin(semilla * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
  const fr = NOTAS[Math.floor(h(1) * NOTAS.length)] * (1 + (h(2) - 0.5) * 0.03) * (grande ? 0.5 : 1);
  return { fr, m2: 2.25 + h(3) * 0.6, m3: 4.1 + h(4) * 1.2, largo: (grande ? 0.35 : 0.13) + h(5) * 0.14, brillo: 0.6 + h(6) * 0.4 };
}

/* un golpe: suena en el instante exacto, con el volumen de la fuerza del golpe. v = voz del dado, x = -1..1 */
let enVuelo = [];
export function choque(fuerza, v, x = 0) {
  if (!listo() || !v) return; const t = ac.currentTime;
  enVuelo = enVuelo.filter(u => t - u < 0.08);
  const f = Math.min(1, Math.max(0, fuerza));
  const atenua = 1 / (1 + enVuelo.length * 0.5);   // si suenan muchos juntos, cada uno más bajito (no se corta ninguno)
  if (enVuelo.length >= 7) return;
  enVuelo.push(t);
  const bus = ac.createGain(), p = ac.createStereoPanner ? ac.createStereoPanner() : null, e = ac.createGain();
  if (p) { p.pan.value = Math.max(-1, Math.min(1, x)); bus.connect(p); p.connect(salida); } else bus.connect(salida);
  e.gain.value = 0.14; bus.connect(e); e.connect(eco);
  const vol = (0.015 + 0.1 * f * f) * atenua, largo = v.largo * (0.7 + 0.6 * f);
  [[1, 1, 1], [v.m2, 0.35 * v.brillo, 0.6], [v.m3, 0.14 * v.brillo, 0.35]].forEach(([m, k, d]) => {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.value = v.fr * m;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * k, t + 0.0015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + largo * d);
    o.connect(g); g.connect(bus); o.start(t); o.stop(t + largo * d + 0.02);
  });
  // el contacto: un "tic" que es más brillante cuanto más fuerte el golpe
  const s = ruido(), fl = ac.createBiquadFilter(), g = ac.createGain();
  fl.type = 'bandpass'; fl.frequency.value = 4500 + 4000 * f; fl.Q.value = 1.2;
  g.gain.setValueAtTime((0.01 + 0.05 * f) * atenua, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.008 + 0.006 * f);
  s.connect(fl); fl.connect(g); g.connect(bus); s.start(t); s.stop(t + 0.02);
}

/* un dado que llega a su lugar mientras se arma el árbol: campanita suave, que sube con la altura */
let ultimaLlegada = 0;
export function llegada(altura = 0.5, x = 0) {
  if (!listo()) return; const t = ac.currentTime;
  if (t - ultimaLlegada < 0.045) return; ultimaLlegada = t;
  const i = Math.max(0, Math.min(ESCALA.length - 1, Math.round(altura * (ESCALA.length - 1) + (Math.random() - 0.5) * 2)));
  cristal(ESCALA[i], t, 0.03, 1.4, x * 0.6, 0.9);
}

/* la estrella: al prenderse, un arpegio de cristales que sube con un brillo de aire; al apagarse, dos notas que bajan */
export function estrella(prendida) {
  if (!listo()) return; const t = ac.currentTime + 0.02;
  if (prendida) {
    [1318.51, 1567.98, 2093, 2637.02, 3135.96].forEach((n, i) => cristal(n, t + i * 0.07, 0.07 * (1 - i * 0.1), 2.2, (i - 2) * 0.25, 1));
    const s = ruido(), f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = 'highpass'; f.frequency.setValueAtTime(3500, t); f.frequency.exponentialRampToValueAtTime(10000, t + 1.1);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.04, t + 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.3);
    s.connect(f); f.connect(g); g.connect(eco); g.connect(salida); s.start(t); s.stop(t + 1.4);
  } else {
    [2093, 1567.98].forEach((n, i) => cristal(n, t + i * 0.09, 0.05, 1.3, 0, 0.8));
  }
}

/* tocar para sacudir el árbol: un aire mágico que pasa (sin golpe) */
export function sacudida() {
  if (!listo()) return; const t = ac.currentTime;
  const s = ruido(), f = ac.createBiquadFilter(), g = ac.createGain();
  f.type = 'bandpass'; f.Q.value = 0.7; f.frequency.setValueAtTime(700, t); f.frequency.exponentialRampToValueAtTime(2600, t + 0.45);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + 0.12); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
  s.connect(f); f.connect(g); g.connect(salida); g.connect(eco); s.start(t); s.stop(t + 0.85);
}
