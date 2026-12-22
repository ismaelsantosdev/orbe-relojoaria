/* ==========================================================================
   ORBE — relógio 3D (Three.js)
   Modelo procedural com materiais PBR e reflexo de ambiente. Um único
   relógio, num canvas fixo, acompanha o "slot" marcado no HTML
   ([data-watch-slot]), no tamanho e ângulo pedidos. O ângulo de giro
   (yawTarget) é a única fonte de verdade de frente/costas: botão, arrasto e
   gravação mexem nele, e a página só escuta onFace.
   Fonte: src/scene.js  →  empacotado em js/scene.js (npm run build).
   ========================================================================== */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const DEG = Math.PI / 180;
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Materiais ---------- */
const METALS = {
  aco:      { color: '#dfe2e6', roughness: 0.14, metalness: 1, brushed: 0.26 },
  titanio:  { color: '#aaa69f', roughness: 0.34, metalness: 1, brushed: 0.46 },
  rose:     { color: '#f0bfa2', roughness: 0.17, metalness: 1, brushed: 0.3 },
  ceramica: { color: '#0d0d10', roughness: 0.12, metalness: 0, brushed: 0.2, clearcoat: 1 }
};
/* `tone` compensa a luz da cena: sem ele a cor do mostrador estoura e vira pastel */
const DIALS = {
  azul:   { center: '#1f3b7a', edge: '#081230', ink: '#dfe5f2', sun: true, tone: 0.8 },
  marfim: { center: '#f6f0e3', edge: '#d9ceb6', ink: '#2a2d36', sun: true, tone: 0.8 },
  verde:  { center: '#24573f', edge: '#0a2218', ink: '#d6e3da', sun: true, tone: 0.8 },
  preto:  { center: '#1c1c1f', edge: '#0c0c0d', ink: '#cfc9bf', sun: false, tone: 0.7 }
};
/* Fundo da caixa: metal escovado mais escuro que a caixa, para a gravação ter contraste */
const BACKS = {
  aco:      { ring: '#646a72', ink: '#0d1016' },
  titanio:  { ring: '#5a5650', ink: '#0d0c0a' },
  rose:     { ring: '#8c6554', ink: '#2a1008' },
  ceramica: { ring: '#17171a', ink: '#efe7d8' }
};
const CALIBER = { classico: 'ORB-01', mergulhador: 'ORB-01M', cronografo: 'ORB-03C' };
/* Largura entre as alças (mm) por tamanho de caixa: a pulseira acompanha a caixa */
const LUG = { 36: 18, 39: 20, 42: 21 };
const grey = (v) => new THREE.Color(v, v, v);

function metalMat(kind, brushed) {
  const m = METALS[kind];
  return new THREE.MeshPhysicalMaterial({
    color: m.color,
    metalness: m.metalness,
    roughness: brushed ? m.brushed : m.roughness,
    clearcoat: m.clearcoat || 0,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1
  });
}

/* ---------- Texturas desenhadas em canvas ---------- */
function canvasTex(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d');
  draw(x, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function dialTexture(cfg) {
  const d = DIALS[cfg.dial];
  return canvasTex(1024, (x, S) => {
    const c = S / 2;
    const g = x.createRadialGradient(c * 0.82, c * 0.78, 0, c, c, c);
    g.addColorStop(0, d.center); g.addColorStop(1, d.edge);
    x.fillStyle = g; x.fillRect(0, 0, S, S);
    if (d.sun) {
      // acabamento raiado: linhas finas alternadas a partir do centro
      for (let i = 0; i < 720; i++) {
        const a = (i / 720) * Math.PI * 2;
        x.strokeStyle = i % 2 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.05)';
        x.lineWidth = 1.2;
        x.beginPath(); x.moveTo(c, c); x.lineTo(c + Math.cos(a) * c, c + Math.sin(a) * c); x.stroke();
      }
    }
    // trilho de minutos
    x.strokeStyle = d.ink; x.globalAlpha = 0.75;
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
      const r0 = c * (i % 5 ? 0.935 : 0.91), r1 = c * 0.975;
      x.lineWidth = i % 5 ? 2 : 4;
      x.beginPath(); x.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0); x.lineTo(c + Math.cos(a) * r1, c + Math.sin(a) * r1); x.stroke();
    }
    x.globalAlpha = 1;
    // assinatura
    x.fillStyle = d.ink; x.textAlign = 'center';
    const top = cfg.model === 'cronografo' ? 0.66 : 0.6;
    x.font = '500 58px "Plus Jakarta Sans", sans-serif';
    x.letterSpacing = '18px';
    x.fillText('ORBE', c + 9, c * top);
    x.font = '400 22px "Plus Jakarta Sans", sans-serif';
    x.letterSpacing = '8px';
    x.globalAlpha = 0.82;
    x.fillText(cfg.model === 'mergulhador' ? 'AUTOMÁTICO · 300 M' : 'AUTOMÁTICO', c + 4, c * (cfg.model === 'cronografo' ? 1.5 : 1.42));
    x.fillText('JOÃO PESSOA', c + 4, c * (cfg.model === 'cronografo' ? 1.56 : 1.48));
    x.globalAlpha = 1;
    // contadores do cronógrafo
    if (cfg.model === 'cronografo') {
      [-1, 1].forEach((s) => {
        const cx = c + s * c * 0.44, r = c * 0.24;
        x.fillStyle = 'rgba(0,0,0,.28)'; x.beginPath(); x.arc(cx, c, r, 0, Math.PI * 2); x.fill();
        for (let k = 0; k < 4; k++) {
          x.strokeStyle = 'rgba(255,255,255,.05)'; x.lineWidth = 2;
          x.beginPath(); x.arc(cx, c, r * (0.45 + k * 0.15), 0, Math.PI * 2); x.stroke();
        }
        x.strokeStyle = d.ink;
        for (let i = 0; i < 30; i++) {
          const a = (i / 30) * Math.PI * 2;
          const r0 = r * (i % 5 ? 0.84 : 0.74);
          x.lineWidth = i % 5 ? 1.6 : 3;
          x.beginPath(); x.moveTo(cx + Math.cos(a) * r0, c + Math.sin(a) * r0); x.lineTo(cx + Math.cos(a) * r * 0.96, c + Math.sin(a) * r * 0.96); x.stroke();
        }
      });
    }
  });
}

function insertTexture(kind, dial) {
  // luneta giratória do mergulhador (cerâmica com números gravados)
  const ink = kind === 'rose' ? '#f2cdb5' : '#e9ecef';
  return canvasTex(1024, (x, S) => {
    const c = S / 2;
    x.fillStyle = { azul: '#0d1d4d', verde: '#0c2e20', marfim: '#07080b', preto: '#07080b' }[dial] || '#07080b'; x.fillRect(0, 0, S, S);
    x.fillStyle = ink; x.strokeStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
      if (i % 10 === 0 && i) {
        x.save(); x.translate(c + Math.cos(a) * c * 0.89, c + Math.sin(a) * c * 0.89); x.rotate(a + Math.PI / 2);
        x.font = '500 64px "Plus Jakarta Sans", sans-serif'; x.fillText(String(i), 0, 4); x.restore();
      } else if (i === 0) {
        x.save(); x.translate(c, c - c * 0.89); x.beginPath(); x.moveTo(-26, -24); x.lineTo(26, -24); x.lineTo(0, 22); x.closePath();
        x.fillStyle = '#efe6d2'; x.fill(); x.restore();
      } else if (i < 15 || i % 5 === 0) {
        x.lineWidth = i % 5 ? 4 : 9;
        const r0 = c * (i % 5 ? 0.86 : 0.83);
        x.beginPath(); x.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0); x.lineTo(c + Math.cos(a) * c * 0.95, c + Math.sin(a) * c * 0.95); x.stroke();
      }
    }
  });
}

/* Texto em arco, letra por letra, com a largura real de cada uma.
   `top` lê por cima do anel; sem ele, lê por baixo (letras em pé). */
function arcText(x, str, c, r, top, spacing) {
  const w = [...str].map((ch) => x.measureText(ch).width + spacing);
  const total = w.reduce((a, b) => a + b, 0) - spacing;
  let p = -total / 2;
  [...str].forEach((ch, i) => {
    const a = (p + (w[i] - spacing) / 2) / r * (top ? 1 : -1) + (top ? -Math.PI / 2 : Math.PI / 2);
    x.save(); x.translate(c + Math.cos(a) * r, c + Math.sin(a) * r); x.rotate(a + (top ? Math.PI / 2 : -Math.PI / 2));
    x.fillText(ch, 0, 0); x.restore();
    p += w[i];
  });
}

const BACK_R = 17.6; // raio impresso do fundo
function backTexture(cfg, text) {
  const ink = BACKS[cfg.case].ink;
  const t = (text || '').trim();
  return canvasTex(2048, (x, S) => {
    const c = S / 2, u = c / BACK_R; // 1 unidade do modelo em pixels
    x.fillStyle = ink; x.strokeStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle';
    const font = (w, v) => { x.font = `${w} ${v * u}px "Plus Jakarta Sans", sans-serif`; };
    if (cfg.model === 'mergulhador') {
      // fundo fechado e rosqueado: gravação no centro
      x.lineWidth = 0.14 * u; x.beginPath(); x.arc(c, c, 11.9 * u, 0, Math.PI * 2); x.stroke();
      font(600, 1.25);
      arcText(x, `ORBE · ${CALIBER.mergulhador} · ${cfg.size} MM`, c, 13.4 * u, true, 0.42 * u);
      arcText(x, 'FUNDO ROSQUEADO · 300 M', c, 13.4 * u, false, 0.42 * u);
      let lines = [t || 'SUA GRAVAÇÃO AQUI'];
      if (lines[0].length > 12) { const k = lines[0].lastIndexOf(' ', 13); const i = k > 3 ? k : 12; lines = [lines[0].slice(0, i).trim(), lines[0].slice(i).trim()]; }
      x.globalAlpha = t ? 1 : 0.6;
      let size = t ? 3 : 1.7;
      font(600, size);
      const widest = Math.max(...lines.map((l) => x.measureText(l).width));
      if (widest > 20.5 * u) { size *= (20.5 * u) / widest; font(600, size); }
      lines.forEach((l, i) => x.fillText(l, c, c + (lines.length === 2 ? (i ? 0.62 : -0.62) * size * u : 0)));
      return;
    }
    // fundo de safira: a gravação corre no anel metálico, em volta do vidro
    const r = 15.55 * u;
    x.globalAlpha = t ? 1 : 0.62;
    font(700, t ? 2.35 : 1.45);
    arcText(x, t || 'SUA GRAVAÇÃO AQUI', c, r, true, (t ? 0.2 : 0.4) * u);
    x.globalAlpha = 0.9;
    font(600, 1.15);
    arcText(x, `ORBE · ${CALIBER[cfg.model]} · ${cfg.size} MM · JOÃO PESSOA`, c, r, false, 0.32 * u);
  });
}

function strapTexture(kind) {
  if (kind === 'couro') return canvasTex(512, (x, S) => {
    const g = x.createLinearGradient(0, 0, S, 0);
    g.addColorStop(0, '#2a180e'); g.addColorStop(0.5, '#5a3824'); g.addColorStop(1, '#2a180e');
    x.fillStyle = g; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 4000; i++) { x.fillStyle = `rgba(0,0,0,${Math.random() * 0.12})`; x.fillRect(Math.random() * S, Math.random() * S, 2, 2); }
    x.fillStyle = '#e3cfaa';
    for (let y = 0; y < S; y += 32) { x.fillRect(S * 0.075, y + 6, 7, 20); x.fillRect(S * 0.925 - 7, y + 6, 7, 20); }
  });
  if (kind === 'nato') return canvasTex(512, (x, S) => {
    const bands = [['#1b2540', 0.3], ['#6f6a63', 0.14], ['#a66f4d', 0.12], ['#6f6a63', 0.14], ['#1b2540', 0.3]];
    let p = 0; bands.forEach(([col, w]) => { x.fillStyle = col; x.fillRect(p * S, 0, w * S + 1, S); p += w; });
    for (let y = 0; y < S; y += 3) { x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(0, y, S, 1); }
  });
  return canvasTex(256, (x, S) => { // borracha com sulcos
    x.fillStyle = '#121316'; x.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += 32) { x.fillStyle = '#050506'; x.fillRect(S * 0.18, y, S * 0.64, 10); x.fillStyle = 'rgba(255,255,255,.05)'; x.fillRect(S * 0.18, y + 10, S * 0.64, 2); }
  });
}

/* ---------- Geometrias ---------- */
function lathe(points, segs = 128) {
  const g = new THREE.LatheGeometry(points.map(([r, h]) => new THREE.Vector2(r, h)), segs);
  g.rotateX(Math.PI / 2); // eixo do torno vira o eixo Z (mostrador olha para +Z)
  return g;
}

function handShape(type, L, w) {
  const s = new THREE.Shape();
  if (type === 'dauphine') {
    s.moveTo(0, -2.2); s.lineTo(w, 0.6); s.lineTo(0, L); s.lineTo(-w, 0.6); s.closePath();
  } else if (type === 'sword') {
    s.moveTo(-w, -2.4); s.lineTo(w, -2.4); s.lineTo(w, L - 2.2); s.lineTo(0, L); s.lineTo(-w, L - 2.2); s.closePath();
  } else { // segundos
    s.moveTo(-0.16, -4.2); s.lineTo(0.16, -4.2); s.lineTo(0.08, L); s.lineTo(-0.08, L); s.closePath();
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2, curveSegments: 8 });
  return g;
}

/* Curva a pulseira em volta de um pulso imaginário. `lift` afasta da linha central. */
function bendPoint(v, R, y0, lift = 0) {
  const a = v / R;
  return { y: y0 + Math.sin(a) * (R + lift), z: -R + Math.cos(a) * (R + lift), a };
}
function bendMesh(mesh, v, R, y0, lift) {
  const p = bendPoint(v, R, y0, lift);
  mesh.position.set(0, p.y, p.z); mesh.rotation.x = -p.a;
  return mesh;
}

/* Tira contínua curvada, com ponta arredondada opcional e topo levemente abaulado */
function strapGeo(W, len, thick, Rw, y0, { taper = 0.14, tip = 0, bulge = 0 } = {}) {
  const geo = new THREE.BoxGeometry(1, 1, thick, 10, 160, 1);
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) * 2, k = pos.getY(i) + 0.5;
    let z = pos.getZ(i);
    // mais segmentos na ponta, para a curva sair lisa
    const yl = tip ? len * (1 - Math.pow(1 - k, 1.7)) : len * k;
    let w = W * (1 - (yl / len) * taper);
    if (tip && yl > len - tip) { const q = (yl - (len - tip)) / tip; w *= Math.max(0.02, Math.pow(1 - Math.pow(q, 2.2), 0.5)); }
    if (z > 0) z -= bulge * Math.pow(Math.abs(u), 5);
    const p = bendPoint(yl, Rw, y0, z);
    pos.setXYZ(i, (u / 2) * w, p.y, p.z);
    if (Math.abs(geo.attributes.normal.getZ(i)) > 0.5) uv.setY(i, yl / len);
  }
  geo.computeVertexNormals();
  return geo;
}

function roundRect(w, h, r, Path = THREE.Shape) {
  const p = new Path(), x = -w / 2, y = -h / 2;
  p.moveTo(x + r, y); p.lineTo(x + w - r, y); p.quadraticCurveTo(x + w, y, x + w, y + r);
  p.lineTo(x + w, y + h - r); p.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  p.lineTo(x + r, y + h); p.quadraticCurveTo(x, y + h, x, y + h - r); p.lineTo(x, y + r); p.quadraticCurveTo(x, y, x + r, y);
  return p;
}

/* Setor de anel (para o rotor) */
function sector(r0, r1, a0, a1, Path = THREE.Shape) {
  const p = new Path();
  p.absarc(0, 0, r1, a0, a1, false); p.absarc(0, 0, r0, a1, a0, true); p.closePath();
  return p;
}

let calibreTex = null;
function calibreTexture() {
  if (!calibreTex) { calibreTex = new THREE.TextureLoader().load('assets/media/calibre.webp'); calibreTex.colorSpace = THREE.SRGBColorSpace; calibreTex.anisotropy = 8; }
  return calibreTex;
}

/* ---------- Montagem do relógio ---------- */
function buildWatch(cfg, opts) {
  const group = new THREE.Group();
  const s = (cfg.size || 40) / 40;
  const R = 20;
  const diver = cfg.model === 'mergulhador';
  const chrono = cfg.model === 'cronografo';
  const polished = metalMat(cfg.case, false);
  const brushed = metalMat(cfg.case, true);
  const disposables = [polished, brushed];
  const add = (geo, mat, fn) => { const m = new THREE.Mesh(geo, mat); if (fn) fn(m); group.add(m); return m; };

  // caixa central (aberta atrás: o miolo é o fundo, montado logo abaixo)
  add(lathe([[BACK_R, -5.6], [18.7, -5.25], [19.7, -4.1], [20.1, -2.4], [20.1, 2.4], [19.7, 3.3], [18.9, 3.8]]), brushed);

  // fundo da caixa
  const bk = BACKS[cfg.case];
  const ringMat = new THREE.MeshPhysicalMaterial({ color: bk.ring, metalness: cfg.case === 'ceramica' ? 0.2 : 0.85, roughness: 0.5, envMapIntensity: 0.3 });
  disposables.push(ringMat);
  let rotor = null;
  const toBack = (m, z) => { m.position.z = z; m.rotation.y = Math.PI; };
  if (diver) {
    // fechado e rosqueado, para segurar os 300 m
    add(new THREE.CircleGeometry(BACK_R, 128), ringMat, (m) => toBack(m, -5.6));
    const slotMat = new THREE.MeshStandardMaterial({ color: '#07090d', roughness: 0.7 });
    disposables.push(slotMat);
    for (let i = 0; i < 6; i++) { // encaixes da chave
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      add(new RoundedBoxGeometry(1.5, 2.6, 0.3, 2, 0.12), slotMat, (m) => { m.position.set(Math.cos(a) * 16.4, Math.sin(a) * 16.4, -5.52); m.rotation.z = a; });
    }
  } else {
    // safira: movimento de verdade lá dentro, com rotor em ouro rosé
    const Rg = 13.5;
    add(new THREE.RingGeometry(Rg, BACK_R, 128, 1), ringMat, (m) => toBack(m, -5.6));
    const wall = new THREE.MeshStandardMaterial({ color: '#2b2f37', metalness: 0.9, roughness: 0.45, side: THREE.DoubleSide, envMapIntensity: 0.6 });
    const calMat = new THREE.MeshStandardMaterial({ map: calibreTexture(), metalness: 0, roughness: 0.6, envMapIntensity: 0.25 });
    calMat.color = grey(0.4);
    calMat.userData.keepMap = true; // textura compartilhada entre montagens
    const rotMat = new THREE.MeshPhysicalMaterial({ color: '#96604a', metalness: 1, roughness: 0.38, envMapIntensity: 0.42 });
    const rimMat = new THREE.MeshPhysicalMaterial({ color: '#a87560', metalness: 1, roughness: 0.3, envMapIntensity: 0.42 });
    const steel = new THREE.MeshPhysicalMaterial({ color: '#b9bec5', metalness: 1, roughness: 0.3, envMapIntensity: 0.4 });
    const backGlass = new THREE.MeshPhysicalMaterial({ color: '#000', roughness: 0.03, transparent: true, opacity: 0.1, envMapIntensity: 0.8, depthWrite: false });
    disposables.push(wall, calMat, rotMat, rimMat, steel, backGlass);
    add(new THREE.CylinderGeometry(Rg, Rg, 3.4, 128, 1, true), wall, (m) => { m.rotation.x = Math.PI / 2; m.position.z = -4.0; });
    add(new THREE.CircleGeometry(Rg, 128), calMat, (m) => toBack(m, -3.0));

    rotor = new THREE.Group();
    const A0 = Math.PI * 1.0, A1 = Math.PI * 2.0;
    const body = new THREE.Shape();
    body.absarc(0, 0, 10.4, A0, A1, false); body.lineTo(2.9, 0); body.absarc(0, 0, 2.9, 0, Math.PI, false); body.closePath();
    for (let i = 0; i < 4; i++) { // vazados entre os braços
      const w = Math.PI / 4;
      body.holes.push(sector(4.3, 9.1, A0 + i * w + 0.11, A0 + (i + 1) * w - 0.11, THREE.Path));
    }
    const ext = (sh, depth, bevel) => new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 64 });
    rotor.add(new THREE.Mesh(ext(body, 0.35, 0.06), rotMat));
    rotor.add(new THREE.Mesh(ext(sector(9.7, 12.7, A0, A1), 0.95, 0.12), rimMat)); // massa pesada na borda
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.7, 48), steel); hub.rotation.x = Math.PI / 2; hub.position.z = 0.5; rotor.add(hub);
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.3, 32), rotMat); pin.rotation.x = Math.PI / 2; pin.position.z = 0.95; rotor.add(pin);
    const holder = new THREE.Group(); holder.add(rotor); toBack(holder, -3.5); group.add(holder);
    add(new THREE.CircleGeometry(Rg, 96), backGlass, (m) => { toBack(m, -5.55); m.renderOrder = 4; });
  }
  // gravação: sem luz da cena, para o contraste não variar com o ângulo
  const backMat = new THREE.MeshBasicMaterial({ map: backTexture(cfg, opts.engrave), transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 });
  disposables.push(backMat);
  add(new THREE.CircleGeometry(BACK_R, 128), backMat, (m) => { toBack(m, -5.64); m.name = 'backPrint'; m.renderOrder = 5; });

  // luneta
  if (diver) {
    add(lathe([[18.7, 3.7], [20.7, 3.8], [21, 4.6], [20.8, 5.6], [19.9, 6.0], [16.6, 6.0], [16.4, 5.4]]), polished);
    // serrilhado da luneta: 120 dentes finos
    const tooth = new THREE.BoxGeometry(0.5, 0.5, 1.6);
    const teeth = new THREE.InstancedMesh(tooth, brushed, 120);
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (let i = 0; i < 120; i++) {
      const a = (i / 120) * Math.PI * 2;
      q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), a);
      mtx.compose(new THREE.Vector3(Math.cos(a) * 20.95, Math.sin(a) * 20.95, 4.9), q, new THREE.Vector3(1, 1, 1));
      teeth.setMatrixAt(i, mtx);
    }
    group.add(teeth);
    const insMat = new THREE.MeshPhysicalMaterial({ map: insertTexture(cfg.case, cfg.dial), color: grey(0.8), roughness: 0.5, metalness: 0, envMapIntensity: 0.3, specularIntensity: 0.5 });
    disposables.push(insMat);
    add(new THREE.RingGeometry(16.7, 19.9, 128), insMat, (m) => { m.position.z = 6.08; });
  } else {
    add(lathe([[18.7, 3.7], [20.2, 3.8], [20.4, 4.5], [19.9, 5.3], [18.4, 5.75], [16.7, 5.8], [16.5, 5.3]]), polished);
    if (chrono) { // escala taquimétrica gravada
      const tMat = new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.35 });
      disposables.push(tMat);
      const tick = new THREE.BoxGeometry(0.12, 0.9, 0.05);
      const ticks = new THREE.InstancedMesh(tick, tMat, 120);
      const mtx = new THREE.Matrix4(), q = new THREE.Quaternion();
      for (let i = 0; i < 120; i++) {
        const a = (i / 120) * Math.PI * 2;
        q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), a - Math.PI / 2);
        mtx.compose(new THREE.Vector3(Math.cos(a) * 18.6, Math.sin(a) * 18.6, 5.78), q, new THREE.Vector3(1, i % 10 ? 1 : 1.7, 1));
        ticks.setMatrixAt(i, mtx);
      }
      group.add(ticks);
    }
  }

  // mostrador
  const Dr = diver ? 16.1 : 16.4;
  // fosco acetinado: o reflexo do ambiente não lava a cor quando o relógio gira
  const dialMat = new THREE.MeshPhysicalMaterial({ map: dialTexture(cfg), color: grey(DIALS[cfg.dial].tone), roughness: 0.62, metalness: 0, envMapIntensity: 0.3, specularIntensity: 0.35 });
  disposables.push(dialMat);
  add(new THREE.CircleGeometry(Dr, 128), dialMat, (m) => { m.position.z = 2.6; });
  // anel interno (rehaut)
  const rehaut = new THREE.MeshStandardMaterial({ color: new THREE.Color(DIALS[cfg.dial].edge).multiplyScalar(0.5), roughness: 0.6, metalness: 0, envMapIntensity: 0.3, side: THREE.DoubleSide });
  disposables.push(rehaut);
  add(new THREE.CylinderGeometry(16.6, Dr, 2.8, 128, 1, true), rehaut, (m) => { m.rotation.x = Math.PI / 2; m.position.z = 4.0; });

  // índices aplicados
  const light = DIALS[cfg.dial].ink !== '#2a2d36';
  const idxMat = light ? polished : new THREE.MeshPhysicalMaterial({ color: '#1b2233', metalness: 1, roughness: 0.2 });
  if (!light) disposables.push(idxMat);
  const lume = new THREE.MeshStandardMaterial({ color: '#efe7d3', emissive: '#a8d8b0', emissiveIntensity: 0.06, roughness: 0.5 });
  disposables.push(lume);
  for (let i = 0; i < 12; i++) {
    const a = Math.PI / 2 - (i / 12) * Math.PI * 2;
    const r = Dr * 0.78;
    if (chrono && (i === 3 || i === 9)) continue;
    if (cfg.model === 'classico' && i === 3) continue; // janela de data
    if (diver) {
      if (i === 0) {
        const tri = new THREE.Shape(); tri.moveTo(-1.5, 1.2); tri.lineTo(1.5, 1.2); tri.lineTo(0, -1.6); tri.closePath();
        add(new THREE.ExtrudeGeometry(tri, { depth: 0.4, bevelEnabled: false }), lume, (m) => { m.position.set(0, r + 0.6, 2.62); });
      } else if (i % 3 === 0) {
        add(new RoundedBoxGeometry(1.15, 3.6, 0.5, 2, 0.2), lume, (m) => { m.position.set(Math.cos(a) * r, Math.sin(a) * r, 2.85); m.rotation.z = a - Math.PI / 2; });
      } else {
        add(new THREE.CylinderGeometry(1.15, 1.15, 0.5, 32), lume, (m) => { m.rotation.x = Math.PI / 2; m.position.set(Math.cos(a) * r, Math.sin(a) * r, 2.85); });
        add(new THREE.CylinderGeometry(1.35, 1.35, 0.4, 32), polished, (m) => { m.rotation.x = Math.PI / 2; m.position.set(Math.cos(a) * r, Math.sin(a) * r, 2.75); });
      }
    } else {
      const twin = i === 0;
      const geo = new RoundedBoxGeometry(twin ? 0.8 : 0.9, twin ? 3.6 : 3.0, 0.6, 2, 0.18);
      const place = (dx) => add(geo, idxMat, (m) => { m.position.set(Math.cos(a) * r + dx, Math.sin(a) * r, 2.9); m.rotation.z = a - Math.PI / 2; });
      if (twin) { place(-0.75); place(0.75); } else place(0);
    }
  }
  // janela de data
  if (cfg.model === 'classico') {
    const dTex = canvasTex(128, (x, S) => {
      x.fillStyle = '#f7f2e8'; x.fillRect(0, 0, S, S);
      x.fillStyle = '#16181d'; x.font = '500 76px "Plus Jakarta Sans", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(String(new Date().getDate()), S / 2, S / 2 + 4);
    });
    const dm = new THREE.MeshBasicMaterial({ map: dTex }); disposables.push(dm);
    add(new THREE.PlaneGeometry(3.2, 2.6), dm, (m) => { m.position.set(Dr * 0.66, 0, 2.62); });
    // moldura vazada da data (quatro filetes)
    [[0, 1.5, 3.9, 0.35], [0, -1.5, 3.9, 0.35], [1.8, 0, 0.35, 3.3], [-1.8, 0, 0.35, 3.3]].forEach(([dx, dy, w, hh]) =>
      add(new THREE.BoxGeometry(w, hh, 0.5), polished, (m) => { m.position.set(Dr * 0.66 + dx, dy, 2.8); }));
  }

  // ponteiros
  const handsMat = light ? polished : idxMat;
  const copper = new THREE.MeshPhysicalMaterial({ color: '#d39c78', metalness: 1, roughness: 0.25 });
  disposables.push(copper);
  const hands = {};
  const mkHand = (name, geo, mat, z, lumeGeo) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(geo, mat));
    if (lumeGeo) { const l = new THREE.Mesh(lumeGeo, lume); l.position.z = 0.2; g.add(l); }
    g.position.z = z; group.add(g); hands[name] = g;
  };
  if (diver) {
    mkHand('h', handShape('sword', Dr * 0.56, 1.05), handsMat, 3.1, handShape('sword', Dr * 0.5, 0.55));
    mkHand('m', handShape('sword', Dr * 0.86, 0.8), handsMat, 3.5, handShape('sword', Dr * 0.8, 0.4));
  } else {
    mkHand('h', handShape('dauphine', Dr * 0.55, 1.15), handsMat, 3.1);
    mkHand('m', handShape('dauphine', Dr * 0.86, 0.85), handsMat, 3.5);
  }
  mkHand('s', handShape('sec', Dr * 0.92), copper, 3.9);
  add(new THREE.CylinderGeometry(0.9, 0.9, 1.6, 32), handsMat, (m) => { m.rotation.x = Math.PI / 2; m.position.z = 3.6; });
  add(new THREE.CylinderGeometry(0.45, 0.45, 0.3, 24), copper, (m) => { m.rotation.x = Math.PI / 2; m.position.z = 4.4; });
  hands.subs = [];
  if (chrono) {
    [-1, 1].forEach((sd) => {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(handShape('sec', Dr * 0.2), sd > 0 ? copper : handsMat));
      g.position.set(sd * Dr * 0.44, 0, 2.75); group.add(g); hands.subs.push({ g, sd });
    });
  }

  // vidro de safira (reflexo sutil)
  const glass = new THREE.MeshPhysicalMaterial({ color: '#000000', metalness: 0, roughness: 0.03, transparent: true, opacity: 0.1, envMapIntensity: 0.9, depthWrite: false });
  disposables.push(glass);
  add(new THREE.CircleGeometry(16.7, 96), glass, (m) => { m.position.z = 6.05; m.renderOrder = 5; });

  // coroa serrilhada
  const crown = new THREE.Shape();
  for (let i = 0; i <= 48; i++) { const a = (i / 48) * Math.PI * 2; const r = i % 2 ? 2.7 : 2.95; const px = Math.cos(a) * r, py = Math.sin(a) * r; i ? crown.lineTo(px, py) : crown.moveTo(px, py); }
  const crownGeo = new THREE.ExtrudeGeometry(crown, { depth: 3.2, bevelEnabled: true, bevelThickness: 0.4, bevelSize: 0.3, bevelSegments: 3 });
  add(crownGeo, polished, (m) => { m.rotation.y = Math.PI / 2; m.position.set(20.4, 0, 0); });
  add(new THREE.CylinderGeometry(1.3, 1.3, 1.6, 24), polished, (m) => { m.rotation.z = Math.PI / 2; m.position.set(20.3, 0, 0); });
  if (diver) { // protetores da coroa
    [-1, 1].forEach((sd) => add(new RoundedBoxGeometry(3, 2.2, 6, 3, 0.8), brushed, (m) => { m.position.set(20.6, sd * 4.1, 0); }));
  }
  if (chrono) {
    [-1, 1].forEach((sd) => {
      const a = sd * 40 * DEG;
      add(new THREE.CylinderGeometry(1.4, 1.4, 4.2, 32), polished, (m) => { m.rotation.z = Math.PI / 2 + a; m.position.set(Math.cos(a) * 21.6, Math.sin(a) * 21.6, 0); });
    });
  }

  // alças
  const lugShape = new THREE.Shape();
  // perfil lateral da alça: desce em curva em direção ao pulso
  lugShape.moveTo(14, -3.2); lugShape.lineTo(22.2, -3.9); lugShape.quadraticCurveTo(24.4, -4, 24.3, -2.4);
  lugShape.quadraticCurveTo(24.1, -0.6, 22.4, 0.6); lugShape.quadraticCurveTo(19, 2.9, 15, 3.4); lugShape.lineTo(14, 3.4); lugShape.closePath();
  const lugGeo = new THREE.ExtrudeGeometry(lugShape, { depth: 2.0, bevelEnabled: true, bevelThickness: 0.7, bevelSize: 0.6, bevelSegments: 6, curveSegments: 18 });
  lugGeo.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)));
  const strapW = (LUG[cfg.size] || (cfg.size || 40) / 2) / s; // mm reais → unidades do modelo
  [[1, 0], [-1, 0], [1, Math.PI], [-1, Math.PI]].forEach(([side, rot]) => {
    const m = new THREE.Mesh(lugGeo, polished);
    const holder = new THREE.Group(); holder.rotation.z = rot;
    m.position.x = side > 0 ? strapW / 2 + 0.7 : -(strapW / 2 + 2.7);
    holder.add(m); group.add(holder);
  });

  // pulseira
  if (opts.strap !== false) {
    // o pulso é o mesmo em qualquer caixa: comprimento e espessura em mm reais
    const Rw = 30 / s, y0 = 19.2;
    const metal = cfg.strap === 'metal';
    const strapMats = metal ? null : (() => {
      const tex = strapTexture(cfg.strap);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(1, { couro: 3, borracha: 6, nato: 4 }[cfg.strap]);
      const mat = new THREE.MeshPhysicalMaterial({ map: tex, color: grey(cfg.strap === 'couro' ? 0.8 : 0.9), roughness: { couro: 0.6, borracha: 0.6, nato: 0.9 }[cfg.strap], metalness: 0, envMapIntensity: 0.5, sheen: cfg.strap === 'nato' ? 0.3 : 0 });
      const edge = new THREE.MeshStandardMaterial({ color: { couro: '#24140b', borracha: '#0b0c0e', nato: '#141a2b' }[cfg.strap], roughness: 0.75, envMapIntensity: 0.4 });
      const hole = new THREE.MeshBasicMaterial({ color: '#050302' });
      disposables.push(mat, edge, hole);
      return { mat, edge, hole };
    })();

    if (metal) {
      // peça final maciça: segue a curva da caixa e encosta no primeiro elo
      const endW = strapW - 0.3, rc = 19.3, yEnd = y0 + 3.1;
      const ang = Math.asin(endW / 2 / rc);
      const end = new THREE.Shape();
      end.moveTo(-endW / 2, yEnd); end.lineTo(-endW / 2, Math.cos(ang) * rc);
      end.absarc(0, 0, rc, Math.PI / 2 + ang, Math.PI / 2 - ang, true);
      end.lineTo(endW / 2, yEnd); end.closePath();
      const endGeo = new THREE.ExtrudeGeometry(end, { depth: 3.4, bevelEnabled: true, bevelThickness: 0.35, bevelSize: 0.12, bevelSegments: 3, curveSegments: 40 });
      endGeo.translate(0, 0, -1.9);
      [0, Math.PI].forEach((rot) => add(endGeo, brushed, (m) => { m.rotation.z = rot; }));
    }

    [1, -1].forEach((dir) => {
      const side = new THREE.Group();
      if (dir < 0) side.rotation.z = Math.PI;
      if (metal) {
        const pitch = 4.4 / s, start = 3.1 + pitch / 2, rows = 17;
        const cw = strapW * 0.34, ow = strapW * 0.33;
        const link = (w) => new RoundedBoxGeometry(w, pitch + 0.08, 3.2 / s, 5, 1.05);
        const satin = metalMat(cfg.case, false); satin.roughness = 0.3; satin.envMapIntensity = 0.95; satin.color.multiplyScalar(0.82); // elo central acetinado: espelho puro alternava branco e preto
        const satinOuter = metalMat(cfg.case, true); satinOuter.color.multiplyScalar(0.78);
        disposables.push(satin, satinOuter);
        const cMesh = new THREE.InstancedMesh(link(cw), satin, rows);
        const oMesh = new THREE.InstancedMesh(link(ow), satinOuter, rows * 2);
        const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
        for (let r = 0; r < rows; r++) {
          const p = bendPoint(start + r * pitch, Rw, y0);
          const taper = 1 - r * 0.012;
          e.set(-p.a, 0, 0); q.setFromEuler(e);
          mtx.compose(new THREE.Vector3(0, p.y, p.z), q, new THREE.Vector3(taper, 1, 1));
          cMesh.setMatrixAt(r, mtx);
          [-1, 1].forEach((sx, k) => {
            mtx.compose(new THREE.Vector3(sx * ((cw + ow) / 2 - 0.04) * taper, p.y, p.z), q, new THREE.Vector3(taper, 1, 0.94));
            oMesh.setMatrixAt(r * 2 + k, mtx);
          });
        }
        side.add(cMesh, oMesh);
        // alma contínua por baixo dos elos: nenhum vão deixa ver o fundo
        const L = start + (rows - 0.5) * pitch;
        side.add(new THREE.Mesh(strapGeo(strapW * 0.94, L - 0.4, 1.7 / s, Rw, y0, { taper: rows * 0.012 }), satinOuter));
        // fecho
        if (dir > 0) side.add(bendMesh(new THREE.Mesh(new RoundedBoxGeometry(strapW * 0.86, 11 / s, 3.9 / s, 4, 0.9), satinOuter), L + 3 / s, Rw, y0, 0.2));
      } else {
        const buckleSide = dir > 0; // 12 h leva a fivela; 6 h leva os furos e a ponta arredondada
        const nato = cfg.strap === 'nato';
        const thick = (nato ? 1.3 : 3) / s, len = (buckleSide ? 62 : 80) / s;
        const taper = buckleSide ? 0.1 : 0.14;
        const wAt = (v) => strapW * (1 - (v / len) * taper);
        const geo = strapGeo(strapW - 0.2, len, thick, Rw, y0, { taper, tip: buckleSide ? 0 : 9 / s, bulge: nato ? 0 : 1 / s });
        side.add(new THREE.Mesh(geo, [strapMats.edge, strapMats.edge, strapMats.edge, strapMats.edge, strapMats.mat, strapMats.edge]));
        if (buckleSide) {
          const bw = wAt(len) + 3.4 / s, bh = 9 / s, t = 1.5 / s;
          const frame = roundRect(bw, bh, 2 / s);
          frame.holes.push(roundRect(bw - 2 * t, bh - 2 * t, 1 / s, THREE.Path));
          const fg = new THREE.ExtrudeGeometry(frame, { depth: 1.5 / s, bevelEnabled: true, bevelThickness: 0.3, bevelSize: 0.25, bevelSegments: 4, curveSegments: 12 });
          fg.translate(0, 0, -0.75 / s);
          side.add(bendMesh(new THREE.Mesh(fg, polished), len + bh / 2 - t * 1.4, Rw, y0, 0));
          side.add(bendMesh(new THREE.Mesh(new RoundedBoxGeometry(1.5 / s, bh, 0.9 / s, 3, 0.35), polished), len + bh / 2 - t * 0.8, Rw, y0, 1.1 / s)); // pino
          [9, 15].forEach((d) => { // passadores
            const v = len - d / s;
            side.add(bendMesh(new THREE.Mesh(new RoundedBoxGeometry(wAt(v) + 1.1 / s, 3.6 / s, thick + 1.5 / s, 3, 0.5), nato ? polished : strapMats.edge), v, Rw, y0, 0));
          });
        } else {
          for (let i = 0; i < 7; i++) { // furos
            const v = len - (15 + i * 6) / s;
            const h = new THREE.Mesh(new THREE.CylinderGeometry(0.85 / s, 0.85 / s, thick + 0.12, 24), strapMats.hole);
            const g = new THREE.Group(); h.rotation.x = Math.PI / 2; g.add(h); side.add(bendMesh(g, v, Rw, y0, 0));
          }
        }
      }
      group.add(side);
    });
    // barras de mola
    [1, -1].forEach((d) => add(new THREE.CylinderGeometry(0.6, 0.6, strapW + 1, 16), brushed, (m) => { m.rotation.z = Math.PI / 2; m.position.set(0, d * (y0 + 0.4), 0); }));
  }

  // o Three ignora envMapIntensity quando o ambiente vem só da cena; por isso
  // cada material recebe o mapa explicitamente
  if (opts.env) group.traverse((o) => [].concat(o.material || []).forEach((m) => { if (m.envMapIntensity !== undefined) m.envMap = opts.env; }));

  group.scale.setScalar(s);
  group.userData = { hands, disposables, backMat, rotor };
  return group;
}

function disposeGroup(g) {
  g.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  (g.userData.disposables || []).forEach((m) => { if (m.map && !m.userData.keepMap) m.map.dispose(); m.dispose && m.dispose(); });
}

/* ==========================================================================
   Cena, câmera e voo entre os slots
   ========================================================================== */
const ORBE3D = {
  ready: false,
  async init(canvas) {
    await Promise.all([
      document.fonts.load('500 40px "Plus Jakarta Sans"'),
      document.fonts.load('400 40px "Plus Jakarta Sans"')
    ]).catch(() => {});
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < 800 ? 1.5 : 1.75));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
    const key = new THREE.DirectionalLight('#fff3e6', 2.2); key.position.set(-40, 60, 80); scene.add(key);
    const rim = new THREE.DirectionalLight('#dfe6ff', 0.9); rim.position.set(60, -20, -40); scene.add(rim);
    const warm = new THREE.PointLight('#c98d66', 600, 0, 2); warm.position.set(30, 30, 40); scene.add(warm);

    const camera = new THREE.PerspectiveCamera(22, 1, 1, 2000);
    camera.position.set(0, 0, 400);

    const rig = new THREE.Group(); // posição/escala controladas pelos slots
    const spin = new THREE.Group(); // rotação (slot + arrasto + flutuação)
    rig.add(spin); scene.add(rig);

    Object.assign(this, { renderer, scene, camera, rig, spin, canvas });
    this.cfg = { model: 'classico', case: 'aco', dial: 'azul', strap: 'couro', size: 40 };
    this.engrave = '';
    this.watch = buildWatch(this.cfg, { engrave: '', env: scene.environment });
    spin.add(this.watch);

    this.pose = { x: 0, y: 0, s: 1, rx: 0, ry: 0, rz: 0, o: 0 };
    this.target = { ...this.pose };
    this.drag = { y: 0, vx: 0, vy: 0 };
    this.yaw = 0; this.yawTarget = 0; // único estado de frente/costas (radianos)
    this.back = false; this.onFace = null;
    this.pointer = { x: 0, y: 0 };
    this.clock = new THREE.Timer();

    window.addEventListener('resize', () => this.resize());
    window.addEventListener('pointermove', (e) => { this.pointer.x = e.clientX / window.innerWidth - 0.5; this.pointer.y = e.clientY / window.innerHeight - 0.5; }, { passive: true });
    this.resize();
    this.ready = true;
    this.first = true;
    renderer.setAnimationLoop(() => this.frame());
    return this;
  },

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.canvas.style.height = h + 'px'; // 100vh difere de innerHeight com a barra do navegador no celular
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.wpp = (2 * this.camera.position.z * Math.tan((this.camera.fov / 2) * DEG)) / h; // unidades do mundo por pixel
  },

  setConfig(cfg) {
    this.cfg = { ...this.cfg, ...cfg };
    const old = this.watch;
    this.watch = buildWatch(this.cfg, { engrave: this.engrave, env: this.scene.environment });
    this.spin.add(this.watch);
    this.spin.remove(old); disposeGroup(old);
  },

  setEngraving(text) {
    this.engrave = text;
    const m = this.watch.userData.backMat;
    if (m.map) m.map.dispose();
    m.map = backTexture(this.cfg, text);
    m.needsUpdate = true;
  },

  /* Vai para a frente ou para as costas pelo caminho mais curto, a partir de
     onde a peça estiver (inclusive depois de um arrasto). */
  showBack(on) {
    const turn = Math.PI * 2, goal = on ? Math.PI : 0;
    this.drag.vx = 0;
    this.yawTarget = goal + Math.round((this.yawTarget - goal) / turn) * turn;
    if (reduce) this.yaw = this.yawTarget;
    this.syncFace();
  },

  /* Lê o lado visível no ângulo e avisa a página só quando ele muda */
  syncFace() {
    const c = Math.cos(this.yawTarget + this.target.ry);
    const back = Math.abs(c) < 0.06 ? this.back : c < 0; // folga para não piscar de perfil
    if (back === this.back) return;
    this.back = back;
    if (this.onFace) this.onFace(back);
  },

  /* Arrasto 1:1 (cerca de meia volta por largura do relógio), com uma inércia
     curta só depois de soltar. */
  rotateBy(dx, dy) {
    const kx = 0.0045, ky = 0.003;
    this.yaw += dx * kx; this.yawTarget += dx * kx;
    this.drag.y = Math.max(-0.6, Math.min(0.6, this.drag.y + dy * ky));
    this.drag.vx = dx * kx * 0.35; this.drag.vy = dy * ky * 0.35;
    this.syncFace();
  },

  /* Escolhe o slot mais presente na tela e calcula a pose de destino */
  pickSlot() {
    const slots = document.querySelectorAll('[data-watch-slot]');
    const vh = window.innerHeight, vw = window.innerWidth;
    let best = null, bestScore = 0;
    slots.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width === 0) return;
      const vis = Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0)) / Math.min(r.height, vh);
      const center = 1 - Math.min(1, Math.abs((r.top + r.height / 2) - vh / 2) / vh);
      const score = vis * 0.7 + center * 0.3;
      if (vis > 0.02 && score > bestScore) { bestScore = score; best = { el, r }; }
    });
    if (!best) { this.target.o = 0; return; }
    const { el, r } = best;
    const d = el.dataset;
    const rot = (d.rot || '0,0,0').split(',').map(Number);
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    this.target.x = (cx - vw / 2) * this.wpp;
    this.target.y = -(cy - vh / 2) * this.wpp;
    this.target.s = (r.width * this.wpp) / 42; // a caixa (Ø ~42 un.) ocupa a largura do slot
    this.target.rx = rot[0] * DEG; this.target.ry = rot[1] * DEG; this.target.rz = rot[2] * DEG;
    this.target.o = 1;
    this.activeSlot = el;
    // no celular o palco fica preso no topo e o canvas é recortado nele
    const st = el.parentElement.getBoundingClientRect();
    const clip = window.innerWidth <= 900 ? `inset(${Math.max(0, st.top).toFixed(1)}px 0 ${Math.max(0, vh - st.bottom).toFixed(1)}px 0)` : 'none';
    if (clip !== this.clip) { this.clip = clip; this.canvas.style.clipPath = clip; }
    if (d.config && d.config !== this.slotCfg) { this.slotCfg = d.config; this.setConfig(JSON.parse(d.config)); }
  },

  frame() {
    this.clock.update();
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const t = this.clock.getElapsed();
    this.pickSlot();
    const k = reduce || this.first || this.pose.o < 0.02 ? 1 : 1 - Math.pow(0.0025, dt); // amortecimento independente do FPS
    this.first = false;
    const p = this.pose, g = this.target;
    ['x', 'y', 's', 'rx', 'ry', 'rz'].forEach((key) => { p[key] += (g[key] - p[key]) * k; });
    p.o += (g.o - p.o) * (reduce ? 1 : Math.min(1, (1 - Math.pow(0.0025, dt)) * 1.6)); // fade sempre suave
    this.canvas.style.opacity = p.o.toFixed(3);
    if (p.o < 0.01 || document.hidden) return; // nada para desenhar

    // arrasto com inércia
    if (!this.dragging) {
      this.yaw += this.drag.vx; this.yawTarget += this.drag.vx; this.drag.y += this.drag.vy;
      this.drag.vx = Math.abs(this.drag.vx) < 1e-5 ? 0 : this.drag.vx * 0.86; this.drag.vy *= 0.86;
      this.drag.y *= 0.96;
    }
    this.syncFace();
    this.yaw += (this.yawTarget - this.yaw) * (reduce ? 1 : Math.min(1, dt * 4));
    const backness = (1 - Math.cos(this.yaw)) / 2; // 0 de frente, 1 de costas

    const float = reduce ? 0 : Math.sin(t * 0.7) * 0.04;
    this.rig.position.set(p.x, p.y + (reduce ? 0 : Math.sin(t * 0.9) * 0.6), 0);
    this.rig.scale.setScalar(p.s * (1 + backness * 0.16)); // chega um pouco mais perto para ler a gravação
    this.spin.rotation.set(
      p.rx + this.drag.y + float + (reduce ? 0 : this.pointer.y * 0.12),
      p.ry * (1 - backness * 0.45) + this.yaw + (reduce ? 0 : this.pointer.x * 0.18),
      p.rz
    );

    // hora real, 8 batidas por segundo (28.800 a/h)
    const now = new Date();
    const sec = reduce ? 42 : now.getSeconds() + Math.floor(now.getMilliseconds() / 125) / 8;
    const min = reduce ? 9 : now.getMinutes() + sec / 60;
    const hr = reduce ? 10 : (now.getHours() % 12) + min / 60;
    const h = this.watch.userData.hands;
    h.h.rotation.z = -hr * 30 * DEG; h.m.rotation.z = -min * 6 * DEG; h.s.rotation.z = -sec * 6 * DEG;
    h.subs.forEach(({ g: sg, sd }) => { sg.rotation.z = -(sd > 0 ? min * 12 : sec * 6) * DEG; });

    // o rotor balança com a gravidade, como quando se gira o relógio na mão
    const rot = this.watch.userData.rotor;
    if (rot) rot.rotation.z = (reduce ? 0.35 : 0.2 + Math.sin(t * 0.55) * 0.4) + Math.sin(this.yaw) * 0.9;

    this.renderer.render(this.scene, this.camera);
  },

  /* Foto de produto: renderiza configurações num fundo transparente,
     com um renderizador próprio (mesmo tom de cor do relógio principal) */
  snapshot(cfg, w, h, rot) {
    if (!this.shot) {
      const canvas = document.createElement('canvas');
      const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
      r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.outputColorSpace = THREE.SRGBColorSpace;
      const scene = new THREE.Scene();
      const pm = new THREE.PMREMGenerator(r);
      scene.environment = pm.fromScene(new RoomEnvironment(), 0.03).texture;
      this.scene.children.filter((c) => c.isLight).forEach((l) => scene.add(l.clone()));
      this.shot = { r, scene, canvas };
    }
    const { r, scene, canvas } = this.shot;
    r.setPixelRatio(1); r.setSize(w, h, false);
    const cam = new THREE.PerspectiveCamera(22, w / h, 1, 2000); cam.position.set(0, 0, 400);
    const wpp = (2 * 400 * Math.tan(11 * DEG)) / h;
    const watch = buildWatch({ ...cfg, size: 40 }, { engrave: '', env: scene.environment });
    const holder = new THREE.Group(); holder.add(watch); scene.add(holder);
    holder.scale.setScalar((Math.min(w, h * 0.5) * 0.9 * wpp) / 42);
    const [rx, ry, rz] = rot || [0, 0, 0];
    holder.rotation.set(rx * DEG, ry * DEG, rz * DEG);
    const hh = watch.userData.hands; hh.h.rotation.z = -304.5 * DEG; hh.m.rotation.z = -54 * DEG; hh.s.rotation.z = -210 * DEG;
    r.setClearColor(0x000000, 0); r.render(scene, cam);
    const url = canvas.toDataURL('image/webp', 0.88);
    scene.remove(holder); disposeGroup(watch);
    return url;
  }
};

window.ORBE3D = ORBE3D;
