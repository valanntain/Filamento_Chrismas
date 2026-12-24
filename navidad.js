// Filamento · Navidad
// Un arbolito hecho de dados que giran. Cada cara tiene un adorno navideño.
// Arriba, la estrella es el logo de Filamento en 3D: se prende y se apaga al tocarla.
// El mouse abre un hueco entre los dados, los da vuelta y los entibia (naranja, como en la referencia).

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import * as sonar from './sonido.js?v=3';

const movil = matchMedia('(hover: none)').matches || innerWidth < 700;

// ---------- controles (el panel de la izquierda los cambia en vivo) ----------
const DEFECTO = { tamano: 1.6, separacion: 0.54, giroDados: 3.76, radio: 1.65, fuerza: 1.9, calor: 0.55, colorCalor: '#00ff7b', rebote: 1,
  giroArbol: 2.07, estrella: 0.59, lucecitas: 0, brillitos: 0.64, zoom: 1.11, altura: -0.23, transparencia: 0.18, dibujos: 0.53, estetica: 'filamento', iridiscencia: 1, destellos: 0, colorBorde: 1, anchoBorde: 0.2, tornasol: 0.51, resplandor: 0.25, alcance: 0, reflejos: 1.02 };
const CALOR_DE = { clasica: '#ff7a1f', filamento: '#00ff7b' };   // color del hover por defecto en cada estética
const P = { ...DEFECTO, ...JSON.parse(localStorage.getItem('filamento-navidad') || '{}') };
if (P.colorCalor === CALOR_DE[P.estetica === 'filamento' ? 'clasica' : 'filamento']) P.colorCalor = CALOR_DE[P.estetica];

// ---------- medidas del árbol ----------
const LADO = 0.34;           // lado de un dado
const BASE = 0.72;           // donde empieza la copa (abajo va el tronco)
const ALTO = 5.8;            // alto de la copa
const RADIO = 2.45;          // radio de la copa abajo
const PISOS = 3;             // escalones del arbolito
const Y_ESTRELLA = BASE + ALTO + 0.42;
const TAM_ESTRELLA = 0.46;   // escala del logo de la punta

// ---------- colores ----------
const C = (h) => new THREE.Color(h);
const VERDES = ['#0d4a2a', '#145c34', '#1f7440', '#0a5a46', '#2c8a4e', '#6fa883', '#083a24'].map(C);
// la estética de filamentolabs.com: verdes y mentas sobre casi negro, como el chip de vidrio con circuitos
const CHIP = { menta: C('#4dd9c0'), verde: C('#2fe08a'), lima: C('#9cff6a'), agua: C('#7dffe0'), teal: C('#1aa88a'), petroleo: C('#0c5a4a'), hielo: C('#c8fff0') };
const ROJO = C('#c41f2a'), BORDO = C('#7c0f1d'), ORO = C('#d6a23c'), AMARILLO = C('#f2c94c'), CREMA = C('#f2ead8'), MADERA = C('#4a2a14');

// ---------- escena ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, movil ? 1.5 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.domElement.classList.add('lienzo');
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = C('#030504');
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.1, 100);
const MIRA = new THREE.Vector3(0, 3.5, 0);   // centro del árbol, de los regalos a la estrella
let DIST = 15;
function encuadre() {
  const a = innerWidth / innerHeight, tg = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  DIST = Math.max(4.95 / tg, 3.8 / (tg * a)) / P.zoom;
  camera.aspect = a;
  // con el panel a la vista, el árbol se centra en el espacio libre de la derecha
  const panel = document.querySelector('.controles');
  const corrido = panel && innerWidth > 700 && !document.body.classList.contains('sin-panel') ? panel.getBoundingClientRect().right / 2 : 0;
  if (corrido) camera.setViewOffset(innerWidth, innerHeight, -corrido, 0, innerWidth, innerHeight); else camera.clearViewOffset();
  camera.updateProjectionMatrix();
}
encuadre();

const hemi = new THREE.HemisphereLight('#a9bde6', '#1a1206', 0.45); scene.add(hemi);
const clave = new THREE.DirectionalLight('#ffe4bd', 1.5); clave.position.set(3, 6, 6); scene.add(clave);
const contra = new THREE.DirectionalLight('#7fa8ff', 0.5); contra.position.set(-5, 4, -5); scene.add(contra);
const luzEstrella = new THREE.PointLight('#ffc970', 0, 0, 1.4); luzEstrella.position.set(0, Y_ESTRELLA, 0.4); scene.add(luzEstrella);
const luzCalida = new THREE.PointLight('#ff9a4a', 0, 0, 1.6); luzCalida.position.set(0, 2.5, 3.2); scene.add(luzCalida);

// ---------- los adornos de las caras (un atlas de 4 × 4) ----------
const contorno = await (await fetch('img/logo-contorno.json')).json();
await document.fonts.load('600 100px "Chakra Petch"');

function atlas() {
  const T = 256, c = document.createElement('canvas'); c.width = c.height = T * 4;
  const g = c.getContext('2d');
  g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = g.lineJoin = 'round';
  const dib = [
    // 0 estrella
    () => { g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 40 : 96, a = -Math.PI / 2 + i * Math.PI / 5; g.lineTo(Math.cos(a) * r, Math.sin(a) * r + 6); } g.fill(); },
    // 1 bola con franja
    () => { g.beginPath(); g.arc(0, 18, 72, 0, 7); g.fill(); g.fillRect(-18, -72, 36, 22); g.lineWidth = 9; g.beginPath(); g.arc(0, -80, 11, 0, 7); g.stroke();
      g.globalCompositeOperation = 'destination-out'; g.lineWidth = 12; g.beginPath();
      for (let x = -80; x <= 80; x += 20) g.lineTo(x, 18 + (x / 20 % 2 ? -11 : 11)); g.stroke(); g.globalCompositeOperation = 'source-over'; },
    // 2 campana
    () => { g.beginPath(); g.moveTo(-78, 48); g.bezierCurveTo(-52, 34, -56, -8, -48, -36); g.bezierCurveTo(-38, -78, 38, -78, 48, -36);
      g.bezierCurveTo(56, -8, 52, 34, 78, 48); g.closePath(); g.fill(); g.beginPath(); g.arc(0, 66, 18, 0, 7); g.fill(); g.beginPath(); g.arc(0, -78, 12, 0, 7); g.fill(); },
    // 3 bastón a rayas
    () => { g.lineWidth = 36; g.beginPath(); g.moveTo(22, 96); g.lineTo(22, -38); g.arc(-12, -38, 34, 0, Math.PI, true); g.lineTo(-46, -14); g.stroke();
      g.globalCompositeOperation = 'destination-out'; g.lineWidth = 11;
      for (let k = -200; k < 200; k += 32) { g.beginPath(); g.moveTo(k - 100, 100); g.lineTo(k + 100, -100); g.stroke(); } g.globalCompositeOperation = 'source-over'; },
    // 4 copo
    () => { g.lineWidth = 14; for (let i = 0; i < 6; i++) { g.save(); g.rotate(i * Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -90);
      g.moveTo(0, -52); g.lineTo(-24, -74); g.moveTo(0, -52); g.lineTo(24, -74); g.stroke(); g.restore(); } },
    // 5 regalo
    () => { g.fillRect(-70, -18, 140, 100); g.fillRect(-82, -48, 164, 34); g.lineWidth = 14;
      g.beginPath(); g.ellipse(-26, -70, 26, 16, -0.4, 0, 7); g.stroke(); g.beginPath(); g.ellipse(26, -70, 26, 16, 0.4, 0, 7); g.stroke();
      g.globalCompositeOperation = 'destination-out'; g.fillRect(-11, -48, 22, 130); g.fillRect(-82, -20, 164, 7); g.globalCompositeOperation = 'source-over'; },
    // 6 acebo
    () => { const hoja = (rot) => { g.save(); g.rotate(rot); g.beginPath(); g.moveTo(0, 0);
        for (let i = 0; i <= 4; i++) { const x = 18 + i * 18; g.quadraticCurveTo(x - 9, -10, x, -30 + (i === 4 ? 26 : 0)); }
        for (let i = 4; i >= 0; i--) { const x = i * 18; g.quadraticCurveTo(x + 9, 18, x, 32 - (i === 0 ? 32 : 0)); } g.fill(); g.restore(); };
      g.save(); g.translate(0, 14); hoja(Math.PI * 0.8); hoja(Math.PI * 0.2); g.restore();
      for (const [x, y] of [[-20, -28], [20, -28], [0, -60]]) { g.beginPath(); g.arc(x, y, 22, 0, 7); g.fill(); } },
    // 7 pino
    () => { for (const [y, w] of [[-90, 50], [-50, 72], [-8, 94]]) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + 70); g.lineTo(-w, y + 70); g.fill(); } g.fillRect(-14, 62, 28, 30); },
    // 8 media
    () => { g.lineWidth = 62; g.beginPath(); g.moveTo(8, -52); g.lineTo(8, 34); g.lineTo(-38, 58); g.stroke(); g.fillRect(-36, -100, 90, 40);
      g.globalCompositeOperation = 'destination-out'; g.fillRect(-60, -62, 140, 9); g.globalCompositeOperation = 'source-over'; },
    // 9 galletita de jengibre
    () => { g.beginPath(); g.arc(0, -58, 32, 0, 7); g.fill(); g.lineWidth = 36; g.beginPath(); g.moveTo(-62, -12); g.lineTo(62, -12); g.stroke();
      g.lineWidth = 40; g.beginPath(); g.moveTo(-38, 84); g.lineTo(0, 8); g.lineTo(38, 84); g.stroke(); g.beginPath(); g.ellipse(0, 4, 40, 46, 0, 0, 7); g.fill();
      g.globalCompositeOperation = 'destination-out'; for (const [x, y, r] of [[-11, -64, 6], [11, -64, 6], [0, -8, 7], [0, 16, 7]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
      g.lineWidth = 5; g.beginPath(); g.arc(0, -56, 13, 0.3, Math.PI - 0.3); g.stroke(); g.globalCompositeOperation = 'source-over'; },
    // 10 dado de tres
    () => { for (const [x, y] of [[-56, -56], [0, 0], [56, 56]]) { g.beginPath(); g.arc(x, y, 23, 0, 7); g.fill(); } },
    // 11 dado de cinco
    () => { for (const [x, y] of [[-58, -58], [58, -58], [0, 0], [-58, 58], [58, 58]]) { g.beginPath(); g.arc(x, y, 21, 0, 7); g.fill(); } },
    // 12 vela
    () => { g.fillRect(-28, -18, 56, 112); g.beginPath(); g.moveTo(0, -96); g.bezierCurveTo(30, -60, 26, -32, 0, -30); g.bezierCurveTo(-26, -32, -30, -60, 0, -96); g.fill(); },
    // 13 el logo de Filamento
    () => { g.beginPath(); contorno[0].forEach(([x, y]) => g.lineTo(x * 92, -y * 92)); g.fill(); },
    // 14 y 15: el 25 y DIC
    () => { g.font = '600 150px "Chakra Petch"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('25', 0, 8); },
    () => { g.font = '600 112px "Chakra Petch"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('DIC', 0, 8); },
  ];
  dib.forEach((f, i) => { g.save(); g.translate((i % 4 + 0.5) * T, (Math.floor(i / 4) + 0.5) * T); g.scale(0.78, 0.78); f(); g.restore(); });
  const tx = new THREE.CanvasTexture(c);
  tx.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return tx;
}
const uAtlas = { value: atlas() };

// ---------- el material de los dados (el adorno de cada cara sale del atlas) ----------
const uT = { value: 0 }, uLuces = { value: 0 };
const uColorCalor = { value: new THREE.Color(P.colorCalor) }, uCalorF = { value: P.calor }, uLucecitas = { value: P.lucecitas }, uBrillitos = { value: P.brillitos };
const uDibujo = { value: P.dibujos }, uIris = { value: P.iridiscencia }, uBorde = { value: new THREE.Vector3(P.colorBorde, P.anchoBorde, P.tornasol) },
  uTrans = { value: P.transparencia }, uEstilo = { value: P.estetica === 'filamento' ? 1 : 0 };
// plástico de dado: resina transparente y brillosa. Se ve lo que hay detrás (otros dados, sus adornos);
// los adornos y los reflejos quedan opacos. Los dados se dibujan de atrás hacia adelante (ver "ordenar").
const mat = new THREE.MeshPhysicalMaterial({ roughness: 0.14, metalness: 0, transparent: true,
  clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 0.6,
  // iridiscencia real (película fina, como una pompa de jabón): solo en la estética Filamento
  iridescence: 0, iridescenceIOR: 1.7, iridescenceThicknessRange: [180, 650] });
mat.onBeforeCompile = (sh) => {
  sh.uniforms.uAtlas = uAtlas; sh.uniforms.uT = uT; sh.uniforms.uLuces = uLuces;
  sh.uniforms.uColorCalor = uColorCalor; sh.uniforms.uCalorF = uCalorF; sh.uniforms.uLucecitas = uLucecitas; sh.uniforms.uTrans = uTrans; sh.uniforms.uEstilo = uEstilo; sh.uniforms.uIris = uIris; sh.uniforms.uDibujo = uDibujo; sh.uniforms.uBorde = uBorde;
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', `#include <common>
      attribute float cara; attribute vec3 aCuerpo; attribute vec3 aGlifo; attribute vec2 aMetal; attribute vec4 aDatos; attribute float aCalor; attribute float aTrans; varying float vTrans;
      uniform float uT; uniform float uLuces; varying vec3 vPosObj;
      varying vec3 vCuerpo; varying vec3 vGlifo; varying vec2 vMetal; varying vec2 vCaraUv; varying float vIcono; varying float vCalor; varying float vLuz;`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      vCuerpo = aCuerpo; vGlifo = aGlifo; vMetal = aMetal; vCaraUv = uv; vCalor = aCalor; vTrans = aTrans; vPosObj = position;
      vIcono = aDatos.w >= 0. ? aDatos.w : mod(floor(aDatos.x * 16.) + cara * 5., 16.);
      // las lucecitas se prenden de arriba hacia abajo, y titilan
      float tit = 0.55 + 0.45 * sin(uT * (1.6 + aDatos.x * 2.) + aDatos.x * 60.);
      vLuz = aDatos.z * tit * clamp(uLuces * 2.4 - (1. - aDatos.y) * 1.4, 0., 1.);`);
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', `#include <common>
      uniform sampler2D uAtlas; uniform float uDibujo; uniform vec3 uColorCalor; uniform float uCalorF; uniform float uLucecitas; uniform float uTrans; uniform float uEstilo; uniform float uIris; uniform vec3 uBorde; varying float vTrans; varying vec3 vPosObj;
      varying vec3 vCuerpo; varying vec3 vGlifo; varying vec2 vMetal; varying vec2 vCaraUv; varying float vIcono; varying float vCalor; varying float vLuz;
      float mGlifo;`)
    .replace('#include <map_fragment>', `#include <map_fragment>
      vec2 celda = vec2(mod(vIcono, 4.), floor(vIcono / 4. + 0.01));
      // uDibujo: tamaño del dibujo en la cara (1 = como viene; se agranda o achica desde el centro)
      vec2 uvD = (vCaraUv - 0.5) / uDibujo + 0.5;
      vec2 uvA = vec2((celda.x + uvD.x) / 4., 1. - (celda.y + 1. - uvD.y) / 4.);
      float dentro = step(0., uvD.x) * step(uvD.x, 1.) * step(0., uvD.y) * step(uvD.y, 1.);
      mGlifo = texture2D(uAtlas, uvA).a * dentro;
      // qué tan cerca está este punto de un borde del dado (dos coordenadas cerca de la cara = arista)
      vec3 ap = abs(vPosObj);
      float pMax = max(ap.x, max(ap.y, ap.z)), pMin = min(ap.x, min(ap.y, ap.z)), pMed = ap.x + ap.y + ap.z - pMax - pMin;
      float arista = smoothstep(0.47 - uBorde.y, 0.47, pMed);   // uBorde.y: ancho del borde con color
      // Filamento: vidrio casi sin color; el adorno, grabado (blanquecino con un toque de su color)
      vec3 glifoF = mix(vec3(0.9), vGlifo, 0.4);
      vec3 cuerpoF = vec3(0.035) + vCuerpo * 0.04;
      diffuseColor.rgb = mix(mix(vCuerpo, vGlifo, mGlifo), mix(cuerpoF, glifoF, mGlifo), uEstilo);
      diffuseColor.rgb = mix(diffuseColor.rgb, uColorCalor, vCalor * .55 * min(uCalorF, 1.));
      // transparencia: el centro de cada cara deja ver, los bordes (de canto) se ven más llenos, como un cubo de resina
      float canto = 1. - abs(dot(normalize(vNormal), vec3(0., 0., 1.)));
      float alfaC = mix(1. - vTrans * uTrans * 0.86, 1., canto * canto * 0.7);
      // Filamento: el centro de cada cara se ve a través; los bordes y cantos se llenan con el reflejo
      float alfaF = mix(1. - uTrans * 0.9, 1., max(arista * 0.85, pow(canto, 2.) * 0.55));
      float alfa = mix(alfaC, alfaF, uEstilo);
      diffuseColor.a = max(mix(alfa, mix(1., 0.85, uEstilo), mGlifo), vCalor * 0.8);`)
    .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      metalnessFactor = mix(vMetal.x, vMetal.y, mGlifo);`)
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += mix(vCuerpo * .06, vGlifo * 1.1, mGlifo) * vLuz * uLucecitas;
      totalEmissiveRadiance += uColorCalor * vCalor * vCalor * 1.1 * uCalorF;
      // la luz que se queda adentro de la resina: un brillo suave del color del dado
      totalEmissiveRadiance += vCuerpo * 0.14 * (1. - uEstilo) * vTrans * uTrans * (1. - mGlifo);
      // estética Filamento: adornos de neón y bordes tornasolados, como un dado de cristal con la luz partida
      // Filamento: el color del dado aparece como reflejo tornasolado en bordes y cantos, corriéndose con el ángulo
      // tornasol acotado a la gama del chip: menta → verde lima, con un toque violeta que aparece en algunos ángulos
      float ph = 0.5 + 0.5 * cos(6.2831 * (canto * 1.1 + pMed * 1.6)), ph2 = 0.5 + 0.5 * cos(6.2831 * (canto * 0.7 - pMed * 1.3 + 0.4));
      vec3 iris = mix(mix(vec3(0.05, 0.85, 0.62), vec3(0.42, 1.0, 0.22), ph), vec3(0.55, 0.45, 1.0), pow(ph2, 3.) * 0.4);
      vec3 tono = mix(vCuerpo, iris, uBorde.z);   // uBorde.z: cuánto tornasol se mezcla con el color de la paleta
      float reflejo = arista * (0.35 + 0.65 * canto) + pow(canto, 2.5) * 0.35;
      totalEmissiveRadiance += uEstilo * ((1. - mGlifo) * tono * reflejo * 0.95 * uBorde.x + glifoF * mGlifo * 0.05);   // uBorde.x: cantidad de color`)
    .replace('#include <opaque_fragment>', `#include <opaque_fragment>
      // los reflejos no se vuelven transparentes: el plástico sigue brillando aunque deje ver a través
      gl_FragColor.a = clamp(gl_FragColor.a + dot(totalSpecular + (clearcoatSpecularDirect + clearcoatSpecularIndirect) * material.clearcoat, vec3(0.45)), 0., 1.);`);
};

const geoBase = new RoundedBoxGeometry(1, 1, 1, 6, 0.21);
{ // qué cara es cada vértice (para elegir el adorno)
  const cara = new Float32Array(geoBase.attributes.position.count);
  const idx = geoBase.index ? geoBase.index.array : null;
  for (const gr of geoBase.groups) for (let i = gr.start; i < gr.start + gr.count; i++) cara[idx ? idx[i] : i] = gr.materialIndex;
  geoBase.setAttribute('cara', new THREE.BufferAttribute(cara, 1));
  geoBase.clearGroups();
}

// ---------- armar el árbol: una grilla de dados dentro de un pino de tres escalones ----------
// Los dados están alineados en una grilla: así en reposo nunca se tocan ni se atraviesan.
const azar = (a, b) => a + Math.random() * (b - a);
const elegir = (arr) => arr[Math.floor(Math.random() * arr.length)];
const radioEn = (y) => { const h = (y - BASE) / ALTO; return RADIO * (1 - h) * (1 - 0.3 * ((h * PISOS) % 1)) + 0.12; };
const CUARTO = Math.PI / 2;
const alineado = () => new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.floor(Math.random() * 4) * CUARTO, Math.floor(Math.random() * 4) * CUARTO, Math.floor(Math.random() * 4) * CUARTO));

function coloresClasica(h, a, afuera) {
  const guirnalda = afuera && Math.cos(a - h * Math.PI * 2 * 2.6) > 0.9;   // una espiral dorada que da vueltas al árbol
  let cuerpo, glifo, metal = [0, 0], luz = 0;
  const p = Math.random();
  if (guirnalda) { cuerpo = p < 0.6 ? ORO : ROJO; glifo = cuerpo === ORO ? BORDO : ORO; metal = cuerpo === ORO ? [0.85, 0] : [0, 0.9]; luz = 1; }
  else if (p < 0.66) { cuerpo = elegir(VERDES); const q = Math.random(); glifo = q < 0.45 ? ORO : q < 0.75 ? ROJO : CREMA; metal = [0, glifo === ORO ? 0.9 : 0]; luz = glifo === ORO && Math.random() < 0.4 ? 1 : 0; }
  else if (p < 0.8) { cuerpo = Math.random() < 0.7 ? ROJO : BORDO; glifo = Math.random() < 0.6 ? ORO : CREMA; metal = [0, glifo === ORO ? 0.9 : 0]; luz = glifo === ORO ? 0.5 : 0; }
  else if (p < 0.94) { cuerpo = Math.random() < 0.6 ? ORO : AMARILLO; glifo = Math.random() < 0.6 ? ROJO : VERDES[0]; metal = [cuerpo === ORO ? 0.8 : 0, 0]; luz = 0.35; }
  else { cuerpo = CREMA; glifo = Math.random() < 0.5 ? ROJO : VERDES[1]; luz = 0; }
  // los dorados son metal (opacos); el resto, resina con más o menos transparencia
  const trans = metal[0] > 0 ? 0 : cuerpo === CREMA ? 0.45 : cuerpo === AMARILLO ? 0.6 : Math.random() < 0.7 ? 0.9 : 0.4;
  return { cuerpo, glifo, metal, luz, trans };
}
// Filamento: cristal casi invisible apenas teñido, con adornos de neón
function coloresFilamento(h, a, afuera) {
  const guirnalda = afuera && Math.cos(a - h * Math.PI * 2 * 2.6) > 0.9;   // la espiral, en rosa y magenta
  const p = Math.random();
  let cuerpo, glifo;
  // todo en la gama del chip: la espiral, en el verde más vivo, como los filamentos de luz
  if (guirnalda) { cuerpo = p < 0.55 ? CHIP.lima : CHIP.agua; glifo = CHIP.hielo; }
  else if (p < 0.7) { cuerpo = elegir([CHIP.menta, CHIP.verde, CHIP.teal, CHIP.petroleo, CHIP.menta, CHIP.teal]); glifo = elegir([CHIP.hielo, CHIP.agua, CHIP.menta, CHIP.lima]); }
  else { cuerpo = elegir([CHIP.agua, CHIP.lima, CHIP.verde]); glifo = elegir([CHIP.hielo, CHIP.menta]); }
  // los de adentro, más tenues: así se lee la profundidad a través del cristal
  if (!afuera) { cuerpo = cuerpo.clone().multiplyScalar(0.5); glifo = glifo.clone().multiplyScalar(0.3); }
  return { cuerpo, glifo, metal: [0, 0], luz: afuera ? (Math.random() < 0.5 ? 1 : 0.4) : 0, trans: Math.random() < 0.8 ? 0.95 : 0.7 };
}
// pinta un dado según la estética elegida (también se usa para cambiarla en vivo)
function colorear(d) {
  const fil = P.estetica === 'filamento';
  if (d.tipo === 'tronco') Object.assign(d, fil ? { cuerpo: CHIP.petroleo, glifo: CHIP.menta, metal: [0, 0], luz: 0, trans: 0.8 } : { cuerpo: MADERA, glifo: ORO, metal: [0, 0.8], luz: 0, trans: 0 });
  else if (d.tipo === 'regalo') {
    const [cu, gl] = fil ? [[CHIP.lima, CHIP.hielo], [CHIP.menta, CHIP.lima], [CHIP.agua, CHIP.teal], [CHIP.verde, CHIP.hielo], [CHIP.teal, CHIP.agua]][d.gi] : [[ROJO, ORO], [ORO, ROJO], [CREMA, ROJO], [VERDES[2], ORO], [BORDO, CREMA]][d.gi];
    Object.assign(d, { cuerpo: cu, glifo: gl, metal: fil ? [0, 0] : [cu === ORO ? 0.8 : 0, gl === ORO ? 0.9 : 0], luz: 0.5, trans: fil ? 0.9 : cu === ORO ? 0 : 0.5 });
  } else Object.assign(d, (fil ? coloresFilamento : coloresClasica)(d.alto, d.ang, d.afuera));
}

let dados = [], N = 0, lado = LADO, arbol = null, aCalor;
let ultimoSon = new Float32Array(0);   // cuándo sonó cada dado por última vez
let src = null;
function volcarColores() {
  dados.forEach((d, i) => {
    d.cuerpo.toArray(src.aCuerpo, i * 3); d.glifo.toArray(src.aGlifo, i * 3);
    src.aMetal[i * 2] = d.metal[0]; src.aMetal[i * 2 + 1] = d.metal[1];
    src.aDatos[i * 4 + 2] = d.luz; src.aTrans[i] = d.trans;
  });
}
let fuentes = [], mats = new Float32Array(0), prof = new Float32Array(0), orden = [];   // para dibujar de atrás hacia adelante
let off, vel, llegada, rot, base, vang, giroIni, giroDe, giroEje, giroSigno, proximo, revuelto;

function construir() {
  lado = LADO * P.tamano;
  const paso = lado * 1.06, n = Math.ceil((RADIO + 0.3) / paso);
  const capas = Math.floor(ALTO / paso);
  const dentro = (i, j, k) => k < capas && Math.hypot(i * paso, j * paso) <= radioEn(BASE + (k + 0.5) * paso);
  dados = [];
  for (let k = 0; k < capas; k++) for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
    if (!dentro(i, j, k)) continue;
    const afuera = !dentro(i + 1, j, k) || !dentro(i - 1, j, k) || !dentro(i, j + 1, k) || !dentro(i, j - 1, k) || !dentro(i, j, k + 1);
    // el árbol es hueco: solo las dos capas de afuera (a través del vidrio no se ve más hondo, y así se dibuja mucho más rápido)
    const cerca = afuera || !dentro(i + 2, j, k) || !dentro(i - 2, j, k) || !dentro(i, j + 2, k) || !dentro(i, j - 2, k) || !dentro(i, j, k + 2)
      || !dentro(i + 1, j + 1, k) || !dentro(i - 1, j - 1, k) || !dentro(i + 1, j - 1, k) || !dentro(i - 1, j + 1, k);
    if (!cerca) continue;
    const y = BASE + (k + 0.5) * paso, h = (y - BASE) / ALTO;
    dados.push({ rest: new THREE.Vector3(i * paso, y, j * paso), escala: lado, afuera, alto: h, fijo: -1, tipo: 'arbol', ang: Math.atan2(j, i) });
  }
  // tronco
  for (let m = 0; (m + 1) * paso <= BASE + 0.02; m++) for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]])
    dados.push({ rest: new THREE.Vector3(x * paso / 2, (m + 0.5) * paso, z * paso / 2), escala: lado, afuera: true, alto: 0, fijo: -1, tipo: 'tronco' });
  // regalos al pie, alrededor del árbol
  [0.62, 0.54, 0.42, 0.46, 0.4].forEach((s, i) => {
    const a = Math.PI / 2 + (i - 2) * 0.62, r = RADIO + 0.25 + s / 2;
    dados.push({ rest: new THREE.Vector3(Math.cos(a) * r, s / 2, Math.sin(a) * r), escala: s, afuera: true, alto: 0, fijo: 5, regalo: azar(-0.5, 0.5), tipo: 'regalo', gi: i });
  });
  N = dados.length;
  dados.forEach(colorear);

  const geo = geoBase.clone();
  const aCuerpo = new Float32Array(N * 3), aGlifo = new Float32Array(N * 3), aMetal = new Float32Array(N * 2), aDatos = new Float32Array(N * 4);
  aCalor = new Float32Array(N);
  dados.forEach((d, i) => { d.voz = sonar.voz(i + 1, d.tipo === 'regalo'); });
  ultimoSon = new Float32Array(N).fill(-1);
  const aTrans = new Float32Array(N);
  src = { aCuerpo, aGlifo, aMetal, aDatos, aTrans };
  dados.forEach((d, i) => aDatos.set([Math.random(), d.alto, d.luz, d.fijo], i * 4));
  volcarColores();
  // cada atributo tiene su copia "en orden de dibujo", que se rearma en cada cuadro
  fuentes = [];
  const enOrden = (src, n) => { const at = new THREE.InstancedBufferAttribute(new Float32Array(src.length), n).setUsage(THREE.DynamicDrawUsage); fuentes.push([src, at, n]); return at; };
  geo.setAttribute('aCuerpo', enOrden(aCuerpo, 3));
  geo.setAttribute('aGlifo', enOrden(aGlifo, 3));
  geo.setAttribute('aMetal', enOrden(aMetal, 2));
  geo.setAttribute('aDatos', enOrden(aDatos, 4));
  geo.setAttribute('aTrans', enOrden(aTrans, 1));
  geo.setAttribute('aCalor', enOrden(aCalor, 1));
  mats = new Float32Array(N * 16); prof = new Float32Array(N); orden = Array.from({ length: N }, (_, i) => i);
  if (arbol) { scene.remove(arbol); arbol.geometry.dispose(); arbol.dispose(); }
  arbol = new THREE.InstancedMesh(geo, mat, N);
  arbol.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  arbol.frustumCulled = false;
  scene.add(arbol);

  // física y giros
  off = new Float32Array(N * 3); vel = new Float32Array(N * 3); llegada = new Float32Array(N);
  base = dados.map((d) => d.fijo >= 0 ? new THREE.Quaternion().setFromEuler(new THREE.Euler(0, d.regalo, 0)) : alineado());
  rot = base.map((q) => q.clone());
  vang = dados.map(() => new THREE.Vector3());
  giroIni = new Float32Array(N).fill(-1); giroDe = dados.map(() => new THREE.Quaternion());
  giroEje = new Uint8Array(N); giroSigno = new Float32Array(N); revuelto = new Uint8Array(N);
  proximo = new Float32Array(N);
  dados.forEach((d, i) => { proximo[i] = (typeof reloj === 'number' ? reloj : 0) + azar(3.5, 10); });
}

// ---------- la estrella: el logo de Filamento en 3D ----------
const forma = new THREE.Shape(contorno[0].map(([x, y]) => new THREE.Vector2(x, y)));
const geoE = new THREE.ExtrudeGeometry(forma, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.045, bevelSegments: 4, curveSegments: 2 });
geoE.center();
const emisionE = new THREE.Color('#ffcf7a');
const matE = new THREE.MeshPhysicalMaterial({ color: '#e8b955', metalness: 0.75, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.1, emissive: '#ffcf7a', emissiveIntensity: 0, envMapIntensity: 0.9 });
const estrella = new THREE.Mesh(geoE, matE);
estrella.scale.setScalar(TAM_ESTRELLA);
estrella.position.set(0, Y_ESTRELLA, 0);
scene.add(estrella);

// halo de la estrella (un sprite que solo se ve prendida)
const halo = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.18, 'rgba(255,255,255,0.35)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.08)'); gr.addColorStop(1, 'rgba(255,255,255,0)');   // blanco: el color lo pone la estética
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
  s.scale.setScalar(2.4); s.position.copy(estrella.position); scene.add(s); return s;
})();

// ---------- piso: un resplandor suave bajo el árbol ----------
const piso = new THREE.Mesh(new THREE.CircleGeometry(7, 64), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { uLuces, uPisoA: { value: C('#0d1710') }, uPisoB: { value: C('#804c1f') } },
  vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: `uniform float uLuces; uniform vec3 uPisoA; uniform vec3 uPisoB; varying vec2 vP;
    void main(){ float r = length(vP) / 7.; float a = pow(1. - r, 2.2);
      vec3 c = mix(uPisoA, uPisoB, uLuces);
      gl_FragColor = vec4(c * a * (0.35 + uLuces * 0.5), a); }`,
}));
piso.rotation.x = -Math.PI / 2;
scene.add(piso);

// ---------- brillitos que caen ----------
const NB = movil ? 260 : 520;
const brillos = new Float32Array(NB * 3), fasesB = new Float32Array(NB);
for (let i = 0; i < NB; i++) { brillos.set([azar(-9, 9), azar(-1, 11), azar(-6, 4)], i * 3); fasesB[i] = Math.random(); }
const geoB = new THREE.BufferGeometry();
geoB.setAttribute('position', new THREE.BufferAttribute(brillos, 3).setUsage(THREE.DynamicDrawUsage));
geoB.setAttribute('aFase', new THREE.BufferAttribute(fasesB, 1));
const nieve = new THREE.Points(geoB, new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { uT, uLuces, uBrillitos, uEstilo, uPx: { value: renderer.getPixelRatio() } },
  vertexShader: `attribute float aFase; uniform float uT; uniform float uPx; varying float vA; varying float vF;
    void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv;
      vA = 0.35 + 0.65 * (0.5 + 0.5 * sin(uT * 2. + aFase * 40.)); vF = aFase;
      gl_PointSize = (2. + aFase * 3.) * uPx * (14. / -mv.z); }`,
  fragmentShader: `uniform float uLuces; uniform float uBrillitos; uniform float uEstilo; varying float vA; varying float vF;
    void main(){ float d = length(gl_PointCoord - .5); float a = smoothstep(.5, 0., d);
      vec3 col = mix(vec3(1., .86, .6), vec3(.85, 1., .95), uEstilo);
      gl_FragColor = vec4(col * a * vA * (0.25 + uLuces * 0.5) * uBrillitos, 1.); }`,
}));
scene.add(nieve);


// ---------- estética Filamento: destellos en cruz sobre los dados ----------
const texDestello = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 22); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  for (const [w, h] of [[128, 3], [3, 128]]) { const l = g.createLinearGradient(64 - w / 2, 64 - h / 2, 64 + w / 2, 64 + h / 2);
    l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(0.5, 'rgba(255,255,255,1)'); l.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = l; g.fillRect(64 - w / 2, 64 - h / 2, w, h); }
  return new THREE.CanvasTexture(c);
})();
const destellos = Array.from({ length: movil ? 6 : 11 }, () => {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: texDestello, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true, opacity: 0 }));
  sp.userData = { dado: -1, ini: -10, dura: 1 }; scene.add(sp); return sp;
});
const COLORES_DESTELLO = [C('#ffffff'), C('#ffe3a6'), C('#bff6ff'), C('#ffc4f2')], DESTELLO_CHIP = [C('#ffffff'), C('#c8fff0'), C('#9cffd0')];

// aplica las luces y colores de la escena según la estética
function aplicarEstetica() {
  const fil = P.estetica === 'filamento';
  uEstilo.value = fil ? 1 : 0;
  scene.background.set(fil ? '#050e0b' : '#030504');
  hemi.color.set(fil ? '#a8ffe6' : '#a9bde6'); hemi.groundColor.set(fil ? '#03120d' : '#1a1206');
  clave.color.set(fil ? '#f2fffa' : '#ffe4bd'); contra.color.set(fil ? '#4dd9c0' : '#7fa8ff'); contra.intensity = fil ? 1.1 : 0.5;
  luzEstrella.color.set(fil ? '#c8fff0' : '#ffc970'); luzCalida.color.set(fil ? '#5cffb0' : '#ff9a4a');
  matE.color.set(fil ? '#e9fff8' : '#e8b955'); matE.metalness = fil ? 0.25 : 0.75; matE.roughness = fil ? 0.08 : 0.22;
  emisionE.set(fil ? '#bdfff0' : '#ffcf7a');
  halo.material.color.set(fil ? '#a8ffe8' : '#ffd08a');
  piso.material.uniforms.uPisoA.value.set(fil ? '#06141a' : '#0d1710'); piso.material.uniforms.uPisoB.value.set(fil ? '#1a8f6c' : '#804c1f');
  destellos.forEach((d) => { d.visible = fil; });
  mat.iridescence = fil ? P.iridiscencia : 0;
  mat.envMapIntensity = (fil ? 1.7 : 0.6) * P.reflejos; mat.roughness = fil ? 0.08 : 0.14; mat.clearcoat = fil ? 0.35 : 1;
}

// ---------- entrada: cada dado cae desde arriba; el árbol se arma de abajo hacia arriba ----------
function armar(desde) {
  dados.forEach((d, i) => {
    off[i * 3] = azar(-7, 7) - d.rest.x; off[i * 3 + 1] = azar(9, 15) - d.rest.y; off[i * 3 + 2] = azar(-4, 3) - d.rest.z;
    vel[i * 3] = vel[i * 3 + 1] = vel[i * 3 + 2] = 0;
    llegada[i] = desde + 0.25 + d.rest.y / (BASE + ALTO) * 1.9 + Math.random() * 0.45;
  });
}
let reloj = 0;
construir();
armar(0);

// la orientación alineada más cercana (para que un dado revuelto vuelva a quedar derecho)
const mS = new THREE.Matrix4(), ejesS = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
function alinear(q, dest) {
  mS.makeRotationFromQuaternion(q);
  mS.extractBasis(ejesS[0], ejesS[1], ejesS[2]);
  const redondo = (v, evitar) => {
    const c = [Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)];
    if (evitar >= 0) c[evitar] = -1;
    const k = c.indexOf(Math.max(...c)), s = Math.sign(v.getComponent(k)) || 1;
    v.set(0, 0, 0).setComponent(k, s); return k;
  };
  const k0 = redondo(ejesS[0], -1); redondo(ejesS[1], k0);
  ejesS[2].crossVectors(ejesS[0], ejesS[1]);
  mS.makeBasis(ejesS[0], ejesS[1], ejesS[2]);
  return dest.setFromRotationMatrix(mS);
}

// ---------- mouse ----------
const cursorEl = document.getElementById('cursor');
const mouse = { x: -9, y: -9, px: -9999, py: -9999, hay: false, vx: 0, vy: 0, enPanel: false };
addEventListener('pointermove', (e) => {
  mouse.vx += e.clientX - mouse.px; mouse.vy += e.clientY - mouse.py;
  mouse.px = e.clientX; mouse.py = e.clientY; mouse.hay = true;
  cursorEl.classList.add('visible');
  cursorEl.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
});
// distancia en píxeles del mouse a la estrella (a su lugar, no a donde la empujó el mouse) y su radio en pantalla
const pE = new THREE.Vector3(), pE2 = new THREE.Vector3();
function aEstrella() {
  const S = 1 + P.separacion * 0.7;
  pE.set(0, Y_ESTRELLA * S, 0).project(camera); pE2.set(0, Y_ESTRELLA * S + TAM_ESTRELLA, 0).project(camera);
  const sx = (pE.x * 0.5 + 0.5) * innerWidth, sy = (-pE.y * 0.5 + 0.5) * innerHeight;
  return { dist: Math.hypot(sx - mouse.px, sy - mouse.py), radio: Math.max(28, Math.abs(pE2.y - pE.y) * 0.5 * innerHeight) };
}
const sobreEstrella = () => { const a = aEstrella(); return a.dist < a.radio; };
let dentroEstrella = false;
let sacudon = 0;
// tocar: sacude el árbol (o prende la estrella). Arrastrar: arriba/abajo mueve la cámara, de costado gira el árbol.
let arrastre = null, giroManual = 0;
renderer.domElement.addEventListener('pointerdown', (e) => {
  mouse.px = e.clientX; mouse.py = e.clientY; mouse.hay = true;
  cursorEl.classList.add('apretado');
  arrastre = { x: e.clientX, y: e.clientY, movido: false, sobreE: sobreEstrella() };
  renderer.domElement.setPointerCapture(e.pointerId);
});
renderer.domElement.addEventListener('pointermove', (e) => {
  if (!arrastre) return;
  const dx = e.clientX - arrastre.x, dy = e.clientY - arrastre.y;
  if (!arrastre.movido && Math.hypot(dx, dy) < 7) return;
  arrastre.movido = true; arrastre.x = e.clientX; arrastre.y = e.clientY;
  P.altura = THREE.MathUtils.clamp(P.altura + dy * 0.02 / P.zoom, -4, 6);
  giroManual += dx * 0.006;
  if (window.__alMoverCamara) window.__alMoverCamara();
});
addEventListener('pointerup', () => {
  cursorEl.classList.remove('apretado');
  if (arrastre && !arrastre.movido ) { if (arrastre.sobreE) { if (matchMedia('(hover: none)').matches) alternar(); } else { sacudon = 1; sonar.sacudida(); } }
  arrastre = null;
  if (matchMedia('(hover: none)').matches) mouse.hay = false;
});
// la rueda del mouse hace zoom
renderer.domElement.addEventListener('wheel', (e) => {
  e.preventDefault();
  P.zoom = THREE.MathUtils.clamp(P.zoom * Math.exp(-e.deltaY * 0.0012), 0.7, 2.2);
  encuadre(); if (window.__alMoverCamara) window.__alMoverCamara();
}, { passive: false });
addEventListener('keydown', (e) => { if ([' ', 'Enter'].includes(e.key)) { e.preventDefault(); alternar(); } });

// ---------- prender y apagar la estrella ----------
let prendida = false, tCambio = -10, luces = 0;
function alternar() {
  prendida = !prendida; tCambio = reloj; sonar.estrella(prendida);
}

// ---------- posprocesado ----------
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.45, 0.45, 0.9);
composer.addPass(bloom);
composer.addPass(new OutputPass());
addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
  encuadre();
});

// ---------- cuadro a cuadro ----------
const m4 = new THREE.Matrix4(), vp = new THREE.Vector3(), vs = new THREE.Vector3(), dq = new THREE.Quaternion(), qr = new THREE.Quaternion(), qa = new THREE.Quaternion();
const derecha = new THREE.Vector3(), arriba = new THREE.Vector3(), alFrente = new THREE.Vector3(), w = new THREE.Vector3();
const Y = new THREE.Vector3(0, 1, 0), EJES = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];
const DURA = 0.42;   // lo que tarda un giro de 90°
const vuelta = (u) => { const c = 1.9; return 1 + (c + 1) * (u - 1) ** 3 + c * (u - 1) ** 2; };   // arranca rápido, se pasa un poquito y vuelve
let antes = performance.now(), giroArbol = 0, prendioSola = false, tArmado = 0;
const golpe = { lista: [] };
const panDe = (x, y, z) => THREE.MathUtils.clamp((x * derecha.x + y * derecha.y + z * derecha.z) / 3.2, -1, 1);   // a qué lado de la pantalla está
function sonarDado(i, f, t) { if (t - ultimoSon[i] < 0.07) return; ultimoSon[i] = t; sonar.choque(f, dados[i].voz, panDe(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2])); }
let pos = new Float32Array(0), restW = new Float32Array(0), radio = new Float32Array(0), quieto = new Uint8Array(0);
const celdas = new Map();
const eOff = new THREE.Vector3(), eVel = new THREE.Vector3(), eAng = new THREE.Vector3(), eRot = new THREE.Quaternion(), qId = new THREE.Quaternion(), eBal = new THREE.Euler();

let eCalor = 0;
const llaveCelda = (x, y, z) => (x + 500) * 1e6 + (y + 500) * 1e3 + (z + 500);   // celdas de la grilla de choques

function cuadro(now) {
  requestAnimationFrame(cuadro);
  const dt = Math.min(0.033, (now - antes) / 1000); antes = now;
  reloj += dt; uT.value = reloj;
  const t = reloj;
  if (pos.length !== N * 3) { pos = new Float32Array(N * 3); restW = new Float32Array(N * 3); radio = new Float32Array(N); quieto = new Uint8Array(N); }

  // la estrella se prende sola cuando termina de armarse el árbol
  // pasar el mouse por la estrella la prende (o la apaga). Hay que salir y volver a entrar para cambiarla de nuevo.
  if (mouse.hay && !mouse.enPanel && !(arrastre && arrastre.movido) && t - tArmado > 3.2) {
    const a = aEstrella();
    if (!dentroEstrella && a.dist < a.radio) { dentroEstrella = true; if (t - tCambio > 0.5) alternar(); }
    else if (dentroEstrella && a.dist > a.radio * 2.2) dentroEstrella = false;
  }

  // cámara: un poco de paralaje con el mouse
  const mx = mouse.hay ? mouse.px / innerWidth * 2 - 1 : 0, my = mouse.hay ? mouse.py / innerHeight * 2 - 1 : 0;
  // con más separación el árbol crece desde el piso y la cámara se aleja para que entre entero
  const S = 1 + P.separacion * 0.7, CY0 = BASE + ALTO / 2;
  const alto = P.altura;   // se ajusta arrastrando o con el control "Altura de cámara"
  camera.position.lerp(vp.set(mx * 0.9 * S, 3.8 * S - my * 0.5 + alto, DIST * S), 1 - Math.exp(-dt * (arrastre ? 8 : 2)));
  camera.lookAt(vs.set(0, MIRA.y * S + alto, 0));
  camera.updateMatrixWorld();
  derecha.setFromMatrixColumn(camera.matrixWorld, 0); arriba.setFromMatrixColumn(camera.matrixWorld, 1); alFrente.setFromMatrixColumn(camera.matrixWorld, 2);

  giroArbol += dt * 0.12 * P.giroArbol + (giroManual - (giroManual *= 0.75));   // el arrastre de costado se suma de a poco
  const cg = Math.cos(giroArbol), sg = Math.sin(giroArbol);
  qr.setFromAxisAngle(Y, giroArbol);

  // radio de empuje en píxeles, proporcional a la pantalla
  const R = Math.min(innerWidth, innerHeight) * (movil ? 0.16 : 0.12) * P.radio * (1 + sacudon * 0.8);
  const rapidez = Math.min(1, Math.hypot(mouse.vx, mouse.vy) / 40); mouse.vx *= 0.7; mouse.vy *= 0.7;
  const fuerzaMouse = mouse.hay && !mouse.enPanel && !(arrastre && arrastre.movido) ? P.fuerza : 0;
  const amortig = 9 - 7 * P.rebote;   // más rebote = menos freno

  // 1) cada dado: resorte a su lugar + empujón del mouse
  for (let i = 0; i < N; i++) {
    const d = dados[i], i3 = i * 3, regalo = d.fijo >= 0;
    // separación: la grilla se abre desde el centro del árbol (los regalos solo se corren para afuera)
    const bx = d.rest.x * S, bz = d.rest.z * S;
    const rx = bx * cg + bz * sg, rz = -bx * sg + bz * cg, ry = regalo ? d.rest.y : d.rest.y * S;
    restW[i3] = rx; restW[i3 + 1] = ry; restW[i3 + 2] = rz;
    let ox = off[i3], oy = off[i3 + 1], oz = off[i3 + 2], vx = vel[i3], vy = vel[i3 + 1], vz = vel[i3 + 2];

    if (t > llegada[i]) {
      const k = 26, amort = Math.exp(-dt * amortig);
      vx = (vx - ox * k * dt) * amort; vy = (vy - oy * k * dt) * amort; vz = (vz - oz * k * dt) * amort;
      if (fuerzaMouse) {
        vs.set(rx + ox, ry + oy, rz + oz).project(camera);
        const sx = (vs.x * 0.5 + 0.5) * innerWidth, sy = (-vs.y * 0.5 + 0.5) * innerHeight;
        const dx = sx - mouse.px, dy = sy - mouse.py, dist = Math.hypot(dx, dy);
        if (dist < R) {
          const f = (1 - dist / R) ** 2 * (34 + rapidez * 40 + sacudon * 90) * dt * fuerzaMouse;
          const nx = dist > 0.01 ? dx / dist : Math.random() - 0.5, ny = dist > 0.01 ? -dy / dist : Math.random() - 0.5;
          const hl = Math.hypot(rx, rz) || 1;
          vx += (derecha.x * nx + arriba.x * ny) * f + (rx / hl) * f * 0.45 + alFrente.x * f * 0.15;
          vy += (derecha.y * nx + arriba.y * ny) * f;
          vz += (derecha.z * nx + arriba.z * ny) * f + (rz / hl) * f * 0.45 + alFrente.z * f * 0.15;
          vang[i].x += -ny * f * 9 + (Math.random() - 0.5) * f * 4; vang[i].y += nx * f * 9; vang[i].z += (Math.random() - 0.5) * f * 6;
          // el mouse le pega: suena ese dado, en el momento en que lo toca (no mientras sigue encima)
          const cerca = 1 - dist / R;
          if (aCalor[i] < 0.12 && cerca > 0.3 && rapidez > 0.08) { pos[i3] = rx + ox; pos[i3 + 1] = ry + oy; pos[i3 + 2] = rz + oz; sonarDado(i, cerca * (0.3 + rapidez), t); }
          aCalor[i] = Math.max(aCalor[i], cerca);
        }
      }
    }
    ox += vx * dt; oy += vy * dt; oz += vz * dt;
    off[i3] = ox; off[i3 + 1] = oy; off[i3 + 2] = oz; vel[i3] = vx; vel[i3 + 1] = vy; vel[i3 + 2] = vz;
    pos[i3] = rx + ox; pos[i3 + 1] = ry + oy; pos[i3 + 2] = rz + oz;
    aCalor[i] = Math.max(0, aCalor[i] - dt * 0.75);
    // un dado revuelto ocupa más lugar (las puntas salen para afuera)
    const revuelo = Math.min(1, vang[i].length() / 6);
    radio[i] = d.escala * (0.5 + 0.1 * revuelo);
    quieto[i] = t > llegada[i] && Math.abs(ox) + Math.abs(oy) + Math.abs(oz) < 0.004 && Math.abs(vx) + Math.abs(vy) + Math.abs(vz) < 0.02 && revuelo < 0.05 ? 1 : 0;
  }

  // 2) choques: los dados se empujan entre sí en vez de atravesarse
  const celda = lado * 1.3;
  celdas.clear();
  for (let i = 0; i < N; i++) {
    if (dados[i].fijo >= 0 || t < llegada[i] + 0.7) continue;
    const key = llaveCelda(Math.floor(pos[i * 3] / celda), Math.floor(pos[i * 3 + 1] / celda), Math.floor(pos[i * 3 + 2] / celda));
    let l = celdas.get(key); if (!l) { l = []; celdas.set(key, l); } l.push(i);
  }
  golpe.lista.length = 0;
  const chocar = (i, j) => {
    const i3 = i * 3, j3 = j * 3;
    const dx = pos[j3] - pos[i3], dy = pos[j3 + 1] - pos[i3 + 1], dz = pos[j3 + 2] - pos[i3 + 2];
    const dd = dx * dx + dy * dy + dz * dz, rr = radio[i] + radio[j];
    if (dd >= rr * rr || dd < 1e-10) return;
    const dist = Math.sqrt(dd), nx = dx / dist, ny = dy / dist, nz = dz / dist, solap = rr - dist;
    const mi = radio[i] ** 3, mj = radio[j] ** 3, wi = mj / (mi + mj), wj = mi / (mi + mj);   // el más grande se mueve menos
    pos[i3] -= nx * solap * wi; pos[i3 + 1] -= ny * solap * wi; pos[i3 + 2] -= nz * solap * wi;
    pos[j3] += nx * solap * wj; pos[j3 + 1] += ny * solap * wj; pos[j3 + 2] += nz * solap * wj;
    const vn = (vel[j3] - vel[i3]) * nx + (vel[j3 + 1] - vel[i3 + 1]) * ny + (vel[j3 + 2] - vel[i3 + 2]) * nz;
    if (vn < 0) {
      // solo suenan los choques de verdad que provocó el mouse (dados recién empujados), no los acomodos solos
      if (-vn > 0.4 && Math.max(aCalor[i], aCalor[j]) > 0.08) golpe.lista.push([-vn, aCalor[i] > aCalor[j] ? j : i]);   // suena el que recibe el golpe
      const imp = -vn * 1.3;   // rebote chico
      vel[i3] -= nx * imp * wi; vel[i3 + 1] -= ny * imp * wi; vel[i3 + 2] -= nz * imp * wi;
      vel[j3] += nx * imp * wj; vel[j3 + 1] += ny * imp * wj; vel[j3 + 2] += nz * imp * wj;
      // el golpe también los hace girar
      const g = vn < -0.6 ? Math.min(5, (-vn - 0.6) * 3) : 0;   // solo un golpe fuerte los da vuelta
      vang[i].x += (Math.random() - 0.5) * g; vang[i].y += (Math.random() - 0.5) * g; vang[i].z += (Math.random() - 0.5) * g;
      vang[j].x += (Math.random() - 0.5) * g; vang[j].y += (Math.random() - 0.5) * g; vang[j].z += (Math.random() - 0.5) * g;
    }
  };
  for (let pasada = 0; pasada < 2; pasada++) {
    for (const [key, lista] of celdas) {
      const cx = Math.floor(key / 1e6) - 500, cy = Math.floor((key % 1e6) / 1e3) - 500, cz = key % 1e3 - 500;
      for (let ax = -1; ax <= 1; ax++) for (let ay = -1; ay <= 1; ay++) for (let az = -1; az <= 1; az++) {
        const otra = celdas.get(llaveCelda(cx + ax, cy + ay, cz + az));
        if (!otra) continue;
        for (const i of lista) {
          for (const j of otra) { if (j <= i && otra === lista) continue; if (otra !== lista && j < i) continue; if (quieto[i] && quieto[j]) continue; chocar(i, j); } }
      }
    }
    // los regalos (son grandes) contra todos
    for (let g = 0; g < N; g++) { if (dados[g].fijo < 0) continue; for (let i = 0; i < N; i++) if (i !== g && t > llegada[i] + 0.7 && !(quieto[i] && quieto[g])) chocar(g, i); }
  }
  // la estrella también se mueve: el mouse la empuja y la hace girar, y choca con los dados
  {
    const k = 22, amort = Math.exp(-dt * (amortig + 1));
    eVel.addScaledVector(eOff, -k * dt).multiplyScalar(amort);
    if (fuerzaMouse && t - tArmado > 3.2) {
      vs.copy(estrella.position).project(camera);
      const sx = (vs.x * 0.5 + 0.5) * innerWidth, sy = (-vs.y * 0.5 + 0.5) * innerHeight;
      const dx = sx - mouse.px, dy = sy - mouse.py, dist = Math.hypot(dx, dy), RE = R * 1.25;
      if (dist < RE) {
        const f = (1 - dist / RE) ** 2 * (26 + rapidez * 30 + sacudon * 60) * dt * fuerzaMouse;
        const nx = dist > 0.01 ? dx / dist : 0.5, ny = dist > 0.01 ? -dy / dist : 0.5;
        eVel.x += (derecha.x * nx + arriba.x * ny) * f; eVel.y += (derecha.y * nx + arriba.y * ny) * f; eVel.z += (derecha.z * nx + arriba.z * ny) * f;
        eAng.x += -ny * f * 7; eAng.y += nx * f * 9; eAng.z += -nx * f * 6;
        eCalor = Math.max(eCalor, 1 - dist / RE);
      }
    }
    eOff.addScaledVector(eVel, dt);
    const ex = eOff.x, ey = Y_ESTRELLA * S + eOff.y, ez = eOff.z, RS = TAM_ESTRELLA * 0.72;
    for (let i = 0; i < N; i++) {
      if (t < llegada[i] + 0.7) continue;
      const i3 = i * 3, dx = pos[i3] - ex, dy = pos[i3 + 1] - ey, dz = pos[i3 + 2] - ez;
      const rr = RS + radio[i], dd = dx * dx + dy * dy + dz * dz;
      if (dd >= rr * rr || dd < 1e-10) continue;
      const dist = Math.sqrt(dd), nx = dx / dist, ny = dy / dist, nz = dz / dist, solap = rr - dist;
      // la estrella pesa más: el dado se corre casi todo, la estrella un poco
      pos[i3] += nx * solap * 0.8; pos[i3 + 1] += ny * solap * 0.8; pos[i3 + 2] += nz * solap * 0.8;
      eOff.x -= nx * solap * 0.2; eOff.y -= ny * solap * 0.2; eOff.z -= nz * solap * 0.2;
      const vn = (vel[i3] - eVel.x) * nx + (vel[i3 + 1] - eVel.y) * ny + (vel[i3 + 2] - eVel.z) * nz;
      if (vn < 0) {
        vel[i3] -= nx * vn * 1.1; vel[i3 + 1] -= ny * vn * 1.1; vel[i3 + 2] -= nz * vn * 1.1;
        eVel.x += nx * vn * 0.25; eVel.y += ny * vn * 0.25; eVel.z += nz * vn * 0.25;
        const g = Math.min(4, -vn * 2); eAng.x += (Math.random() - 0.5) * g; eAng.z += (Math.random() - 0.5) * g;
        vang[i].x += (Math.random() - 0.5) * g * 2; vang[i].y += (Math.random() - 0.5) * g * 2;
      }
    }
    // giro: se va frenando y la estrella vuelve a quedar derecha
    eAng.multiplyScalar(Math.exp(-dt * 2.2));
    const l = eAng.length();
    if (l > 1e-4) { dq.setFromAxisAngle(w.copy(eAng).divideScalar(l), l * dt); eRot.premultiply(dq).normalize(); }
    eRot.slerp(qId, 1 - Math.exp(-dt * 2.6));
    eCalor = Math.max(0, eCalor - dt * 0.75);
  }
  for (let i = 0; i < N * 3; i++) off[i] = pos[i] - restW[i];

  // 3) giros y matrices
  for (let i = 0; i < N; i++) {
    const d = dados[i], i3 = i * 3, regalo = d.fijo >= 0, q = rot[i], va = vang[i];
    va.multiplyScalar(Math.exp(-dt * 3.2));
    const l = va.length();
    let salto = 0;
    if (l > 0.8) {
      // revuelto por el mouse o por un choque: gira libre
      dq.setFromAxisAngle(w.copy(va).divideScalar(l), l * dt); q.premultiply(dq).normalize();
      revuelto[i] = 1; giroIni[i] = -1;
    } else if (revuelto[i]) {
      // se calma y cae en la cara más cercana
      if (!regalo) alinear(q, base[i]);
      q.slerp(base[i], 1 - Math.exp(-dt * 7));
      if (q.angleTo(base[i]) < 0.01) { q.copy(base[i]); revuelto[i] = 0; proximo[i] = t + azar(1, 4); }
    } else if (giroIni[i] >= 0) {
      // un giro de 90°: rápido, frena, se pasa un poquito y se acomoda
      const u = Math.min(1, (t - giroIni[i]) / DURA);
      dq.setFromAxisAngle(EJES[giroEje[i]], giroSigno[i] * CUARTO * vuelta(u));
      q.copy(dq).multiply(giroDe[i]);
      salto = Math.sin(Math.PI * Math.min(1, u * 1.15));
      if (u >= 1) {
        dq.setFromAxisAngle(EJES[giroEje[i]], giroSigno[i] * CUARTO);
        base[i].copy(dq).multiply(giroDe[i]); alinear(base[i], base[i]); q.copy(base[i]); giroIni[i] = -1;
        // a veces encadena otro giro enseguida: gira, gira, gira
        proximo[i] = t + (Math.random() < 0.45 ? 0.04 : azar(3, 12) / Math.max(0.05, P.giroDados));
      }
    } else if (!regalo && d.afuera && P.giroDados > 0 && t > proximo[i] && t > llegada[i] + 0.8 && quieto[i]) {
      giroIni[i] = t; giroDe[i].copy(base[i]); giroEje[i] = Math.floor(Math.random() * 3); giroSigno[i] = Math.random() < 0.5 ? -1 : 1;
    } else if (!regalo && P.giroDados === 0) {
      proximo[i] = Math.max(proximo[i], t + 1);
    }

    // mientras gira se asoma un poco hacia afuera, para no rozar a los vecinos
    let px = pos[i3], py = pos[i3 + 1], pz = pos[i3 + 2];
    if (salto > 0) {
      const hl = Math.hypot(restW[i3], restW[i3 + 2]) || 1, sh = salto * lado * 0.5;
      px += restW[i3] / hl * sh; pz += restW[i3 + 2] / hl * sh; py += salto * lado * 0.15;
    }
    qa.copy(qr).multiply(q);
    vp.set(px, py, pz);
    m4.compose(vp, qa, vs.setScalar(d.escala));
    m4.toArray(mats, i * 16);
    prof[i] = (px - camera.position.x) ** 2 + (py - camera.position.y) ** 2 + (pz - camera.position.z) ** 2;
  }
  sacudon = Math.max(0, sacudon - dt * 6);
  // sonido de los choques: como copas de cristal (el más fuerte, y si hubo varios, otro más)
  golpe.lista.sort((a, b) => b[0] - a[0]);
  for (let k = 0; k < Math.min(4, golpe.lista.length); k++) { const [f, i] = golpe.lista[k]; sonarDado(i, (f - 0.35) / 1.8, t); }
  // ordenar: con transparencia, los dados de atrás se dibujan primero
  orden.sort((a, b) => prof[b] - prof[a]);
  const im = arbol.instanceMatrix.array;
  for (let k = 0; k < N; k++) { const i = orden[k]; for (let c = 0; c < 16; c++) im[k * 16 + c] = mats[i * 16 + c]; }
  for (const [src, at, n] of fuentes) { const dst = at.array; for (let k = 0; k < N; k++) { const i = orden[k] * n; for (let c = 0; c < n; c++) dst[k * n + c] = src[i + c]; } at.needsUpdate = true; }
  arbol.instanceMatrix.needsUpdate = true;

  // estrella: entra al final, se balancea y titila al prenderse
  const entrada = THREE.MathUtils.smoothstep(t - tArmado, 2.4, 3.2);
  estrella.position.set(eOff.x, Y_ESTRELLA * S + eOff.y + (1 - entrada) * 8, eOff.z);
  // se balancea (el logo siempre se lee) y encima suma lo que la hizo girar el mouse
  estrella.quaternion.setFromEuler(eBal.set(0, Math.sin(t * 0.6) * 0.55, Math.sin(t * 1.3) * 0.06)).premultiply(eRot);
  const dc = t - tCambio;
  const titileo = prendida ? (dc < 0.45 ? (Math.sin(dc * 70) > 0 ? 1 : 0.15) : 1) : 0;
  luces += ((prendida ? 1 : 0) - luces) * (1 - Math.exp(-dt * (prendida ? 1.6 : 5)));
  const e = prendida ? titileo * Math.min(1, dc * 3 + 0.4) : Math.max(0, 1 - dc * 5);
  matE.emissive.copy(emisionE).lerp(uColorCalor.value, eCalor * 0.6);
  matE.emissiveIntensity = e * 0.75 * P.estrella + eCalor * 0.5 * P.calor + (sobreEstrella() && mouse.hay ? 0.25 : 0);
  luzEstrella.intensity = e * 9 * P.estrella; luzEstrella.position.set(estrella.position.x, estrella.position.y, estrella.position.z + 0.4);
  luzCalida.intensity = luces * 3;
  halo.material.opacity = Math.min(1, e * (0.5 + Math.sin(t * 3) * 0.05) * P.estrella);
  halo.position.copy(estrella.position);
  uLuces.value = luces;
  bloom.strength = (0.42 + e * 0.12 * P.estrella) * P.resplandor;
  bloom.threshold = Math.max(0.3, (uEstilo.value > 0.5 ? 0.88 : 0.9) - P.alcance);

  // destellos en cruz que aparecen y se apagan sobre los dados (solo en la estética Filamento)
  if (uEstilo.value > 0.5 && P.destellos > 0) for (const sp of destellos) {
    const u = sp.userData, k = (t - u.ini) / u.dura;
    if (k >= 1 || u.dado < 0) {
      if (Math.random() < dt * 0.6) { u.dado = Math.floor(Math.random() * N); u.ini = t; u.dura = azar(0.6, 1.4); sp.material.color.copy(elegir(P.estetica === 'filamento' ? DESTELLO_CHIP : COLORES_DESTELLO)); }
      else { sp.material.opacity = 0; continue; }
    }
    const i3 = u.dado * 3, kk = Math.max(0, (t - u.ini) / u.dura), b = Math.sin(Math.PI * Math.min(1, kk));
    sp.position.set(pos[i3], pos[i3 + 1], pos[i3 + 2]).addScaledVector(alFrente, lado * 0.6);
    sp.scale.setScalar(lado * (1.5 + b * 2.5));
    sp.material.opacity = Math.min(1, b * 0.6 * P.destellos);
    sp.material.rotation = kk * 0.4;
  }
  cursorEl.classList.toggle('sobre', mouse.hay && !mouse.enPanel && sobreEstrella());

  // brillitos: caen despacio y vuelven arriba
  for (let i = 0; i < NB; i++) {
    let y = brillos[i * 3 + 1] - dt * (0.25 + fasesB[i] * 0.3);
    if (y < -1) y += 12;
    brillos[i * 3 + 1] = y; brillos[i * 3] += Math.sin(t * 0.7 + fasesB[i] * 30) * dt * 0.1;
  }
  geoB.attributes.position.needsUpdate = true;

  if (mouse.hay) cursorEl.style.transform = `translate(${mouse.px}px, ${mouse.py}px) rotate(${t * 40}deg)`;
  composer.render();
}

// ---------- el panel de controles ----------
const GRUPOS = [
  ['Dados', [
    ['tamano', 'Tamaño', 0.6, 1.6, 0.01],
    ['separacion', 'Separación', 0, 1, 0.01],
    ['giroDados', 'Giros de los dados', 0, 4, 0.01],
    ['transparencia', 'Transparencia', 0, 1, 0.01],
    ['dibujos', 'Tamaño de los dibujos', 0.4, 1.6, 0.01],
    ['iridiscencia', 'Iridiscencia (Filamento)', 0, 1, 0.01],
  ]],
  ['Bordes (Filamento)', [
    ['colorBorde', 'Cantidad de color', 0, 3, 0.01],
    ['anchoBorde', 'Ancho del borde', 0.03, 0.45, 0.01],
    ['tornasol', 'Tornasol', 0, 1, 0.01],
  ]],
  ['Luz', [
    ['resplandor', 'Resplandor (bloom)', 0, 2.5, 0.01],
    ['alcance', 'Alcance del resplandor', -0.5, 0.5, 0.01],
    ['reflejos', 'Reflejos del vidrio', 0, 2, 0.01],
  ]],
  ['Hover', [
    ['radio', 'Radio', 0.3, 2.5, 0.01],
    ['fuerza', 'Fuerza', 0, 3, 0.01],
    ['calor', 'Brillo', 0, 3, 0.01],
    ['colorCalor', 'Color', 'color'],
    ['rebote', 'Rebote', 0, 1, 0.01],
  ]],
  ['Escena', [
    ['giroArbol', 'Giro del árbol', 0, 4, 0.01],
    ['estrella', 'Brillo de la estrella', 0, 2.5, 0.01],
    ['lucecitas', 'Lucecitas', 0, 3, 0.01],
    ['brillitos', 'Brillitos', 0, 3, 0.01],
    ['destellos', 'Destellos (Filamento)', 0, 2, 0.01],
    ['zoom', 'Zoom', 0.7, 2.2, 0.01],
    ['altura', 'Altura de cámara', -4, 6, 0.01],
  ]],
];
function aplicar() {
  uColorCalor.value.set(P.colorCalor); uCalorF.value = P.calor; uLucecitas.value = P.lucecitas; uTrans.value = P.transparencia; uDibujo.value = P.dibujos;
  const transp = P.transparencia > 0.01; if (mat.transparent !== transp) { mat.transparent = transp; mat.needsUpdate = true; } uBrillitos.value = P.brillitos;
  mat.iridescence = P.estetica === 'filamento' ? P.iridiscencia : 0; uIris.value = P.iridiscencia; uBorde.value.set(P.colorBorde, P.anchoBorde, P.tornasol);
  { const fil = P.estetica === 'filamento'; mat.envMapIntensity = (fil ? 1.7 : 0.6) * P.reflejos; mat.clearcoat = (fil ? 0.35 : 1) * Math.min(1, P.reflejos); mat.specularIntensity = Math.min(1, P.reflejos); }
  if (!P.destellos) destellos.forEach((d) => { d.material.opacity = 0; });
  encuadre();
  localStorage.setItem('filamento-navidad', JSON.stringify(P));
}
const panel = document.createElement('aside');
panel.className = 'controles';
const entradas = {};
{ // estética: Clásica (la versión anterior, intacta) o Filamento (paleta de marca, dados de cristal)
  const h = document.createElement('h3'); h.textContent = 'Estética'; panel.append(h);
  const caja = document.createElement('div'); caja.className = 'botones estetica';
  for (const [clave, nombre] of [['clasica', 'Clásica'], ['filamento', 'Filamento']]) {
    const b = document.createElement('button'); b.textContent = nombre; b.dataset.estetica = clave;
    b.addEventListener('click', () => {
      if (P.estetica === clave) return;
      // el color del hover acompaña la estética, salvo que ya lo hayas cambiado a mano
      if (P.colorCalor === CALOR_DE[P.estetica]) { P.colorCalor = CALOR_DE[clave]; if (entradas.colorCalor) entradas.colorCalor.inp.value = P.colorCalor; }
      P.estetica = clave; dados.forEach(colorear); volcarColores(); aplicarEstetica(); aplicar(); marcar();
    });
    caja.append(b);
  }
  const marcar = () => caja.querySelectorAll('button').forEach((b) => b.classList.toggle('activa', b.dataset.estetica === P.estetica));
  marcar(); panel.append(caja);
}
for (const [titulo, filas] of GRUPOS) {
  const h = document.createElement('h3'); h.textContent = titulo; panel.append(h);
  for (const [clave, nombre, min, max, paso] of filas) {
    const fila = document.createElement('label'); fila.className = 'fila';
    const n = document.createElement('span'); n.textContent = nombre;
    const v = document.createElement('output');
    const inp = document.createElement('input');
    if (min === 'color') { inp.type = 'color'; v.hidden = true; }
    else { Object.assign(inp, { type: 'range', min, max, step: paso }); }
    const mostrar = () => { if (inp.type === 'range') v.textContent = (+P[clave]).toFixed(2); };
    inp.value = P[clave]; mostrar();
    inp.addEventListener('input', () => { P[clave] = inp.type === 'range' ? +inp.value : inp.value; mostrar(); aplicar(); });
    // cambiar el tamaño rearma el árbol con más o menos dados (al soltar el control)
    if (clave === 'tamano') inp.addEventListener('change', () => { construir(); armar(reloj); tArmado = reloj; });
    entradas[clave] = { inp, mostrar };
    fila.append(n, v, inp); panel.append(fila);
  }
}
const botones = document.createElement('div'); botones.className = 'botones';
const bArmar = document.createElement('button'); bArmar.textContent = 'Rearmar';
bArmar.addEventListener('click', () => { tArmado = reloj; armar(reloj); });
const bReset = document.createElement('button'); bReset.textContent = 'Restablecer';
bReset.addEventListener('click', () => { const otroTam = P.tamano !== DEFECTO.tamano; const est = P.estetica; Object.assign(P, DEFECTO, { estetica: est, colorCalor: CALOR_DE[est] }); if (otroTam) { construir(); armar(reloj); tArmado = reloj; } for (const k in entradas) { entradas[k].inp.value = P[k]; entradas[k].mostrar(); } aplicar(); });
const bCopiar = document.createElement('button'); bCopiar.textContent = 'Copiar ajustes';
bCopiar.addEventListener('click', async () => {
  const txt = JSON.stringify(P);
  try { await navigator.clipboard.writeText(txt); } catch { prompt('Copiá esto:', txt); }
  bCopiar.textContent = '¡Copiado!'; setTimeout(() => { bCopiar.textContent = 'Copiar ajustes'; }, 1600);
});
botones.append(bArmar, bReset, bCopiar); panel.append(botones);
const nota = document.createElement('p'); nota.className = 'nota'; nota.textContent = 'Arrastrá para mover la cámara · rueda: zoom · H oculta el panel (para grabar)'; panel.append(nota);
panel.addEventListener('pointerenter', () => { mouse.enPanel = true; });
panel.addEventListener('pointerleave', () => { mouse.enPanel = false; });
panel.addEventListener('keydown', (e) => e.stopPropagation());   // la barra espaciadora no prende la estrella mientras movés un control
document.body.append(panel);
addEventListener('keydown', (e) => { if ((e.key === 'h' || e.key === 'H')) { document.body.classList.toggle('sin-panel'); encuadre(); } });
aplicarEstetica();
window.__alMoverCamara = () => { for (const k of ['zoom', 'altura']) { entradas[k].inp.value = P[k]; entradas[k].mostrar(); } localStorage.setItem('filamento-navidad', JSON.stringify(P)); };
aplicar();

document.getElementById('carga').style.opacity = 0;
requestAnimationFrame(cuadro);
