// Convierte la foto en los pétalos de sorpresa.html.
// Uso:  node herramientas/sorpresa-puntos.mjs [vista-previa.png]
// Necesita ImageMagick (magick). Los pétalos se guardan cifrados (AES-256-GCM).
// La clave se escribe en sorpresa-clave.txt, que Git ignora. Para cambiarla, edita ese
// archivo y vuelve a ejecutar el script.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createCipheriv, pbkdf2Sync, randomBytes } from 'node:crypto';

const FOTO = 'foto-sorpresa.png', SALIDA = 'sorpresa-cifrada.js', CLAVE = 'sorpresa-clave.txt';
const VUELTAS = 1000000; // igual que en candado.js: hace lento probar claves
const GIRO = 22 * Math.PI / 180; // endereza un poco el rostro

// Zonas en píxeles de la foto original
const DENTRO = [ // rostro y cuello: entra todo
  [[70, 5], [215, 5], [292, 62], [330, 105], [372, 165], [392, 215], [412, 280], [408, 325], [440, 365], [490, 392],
   [462, 430], [455, 452], [330, 462], [250, 400], [180, 365], [130, 280], [95, 190]],
  [[330, 462], [455, 452], [462, 430], [490, 392], [560, 405], [642, 395], [642, 640], [330, 640]] // ropa
];
const PELO = [ // mechones que el umbral de luz no detecta: [polígono, luz máxima]
  [[[205, 4], [262, 0], [300, 30], [338, 82], [378, 140], [440, 205], [475, 255], [440, 310], [412, 280], [392, 215], [372, 165], [330, 105], [292, 62]], 0.6],
  [[[4, 4], [95, 4], [80, 90], [95, 190], [130, 280], [180, 365], [250, 400], [330, 462], [330, 640], [205, 640], [170, 520], [90, 400], [4, 310]], 0.42]
];
const FUERA = [[[318, 0], [646, 0], [646, 312], [560, 285], [470, 178], [420, 165], [372, 120], [335, 75]]];
const DETALLE = [ // [x, y, radio x, radio y, ángulo, separación, tipo]
  [170, 180, 44, 27, -0.55, 2.1, 'ojo'], [281, 97, 38, 25, -0.6, 2.1, 'ojo'],
  [150, 128, 58, 20, -0.5, 2.6, 'ceja'], [252, 58, 44, 18, -0.62, 2.6, 'ceja'],
  [346, 256, 52, 32, -0.62, 2.3, 'boca'], [305, 200, 44, 34, -0.5, 2.9, 'nariz']
];
// Una paleta por zona, de sombra a luz
const PALETAS = Object.fromEntries(Object.entries({
  piel: [[0, '#4b1c4a'], [0.18, '#86335a'], [0.36, '#bf5a67'], [0.54, '#e08a78'], [0.7, '#f3b092'], [0.85, '#fdd0b0'], [1, '#fff0de']],
  pelo: [[0, '#160a34'], [0.13, '#2b1559'], [0.3, '#52308c'], [0.52, '#8c5fc4'], [0.8, '#c9a3ec'], [1, '#eadcff']],
  ropa: [[0, '#4d3a80'], [0.35, '#8f70b4'], [0.6, '#c79cc9'], [0.8, '#ecc5da'], [1, '#fff0f2']],
  boca: [[0, '#5a123f'], [0.2, '#9c2150'], [0.4, '#d23f68'], [0.62, '#ee6f86'], [0.82, '#ffa6ac'], [1, '#ffd9d6']]
}).map(([zona, rampa]) => [zona, rampa.map(([t, c]) => [t, [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))])]));
const teñir = (zona, l) => {
  const rampa = PALETAS[zona], k = Math.max(1, rampa.findIndex(r => r[0] >= l)), [ta, a] = rampa[k - 1], [tb, b] = rampa[k];
  return a.map((v, c) => v + (b[c] - v) * (l - ta) / (tb - ta));
};

let semilla = 7;
const azar = () => { // mulberry32
  semilla = (semilla + 0x6D2B79F5) | 0;
  let r = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
  r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
  return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
};
const fijar = v => Math.min(1, Math.max(0, v));
const suave = (a, b, v) => { const x = fijar((v - a) / (b - a)); return x * x * (3 - 2 * x); };

const [W, H] = execFileSync('magick', ['identify', '-format', '%w %h', FOTO]).toString().split(' ').map(Number);
const leer = (...filtros) => execFileSync('magick', [FOTO, ...filtros, '-colorspace', 'sRGB', '-depth', '8', 'rgb:-'], { maxBuffer: 1 << 28 });
const luz = datos => Float32Array.from({ length: W * H }, (_, i) => (datos[i * 3] * 0.3 + datos[i * 3 + 1] * 0.59 + datos[i * 3 + 2] * 0.11) / 255);
const base = luz(leer('-blur', '0x0.8')), borrosa = luz(leer('-blur', '0x14')), local = luz(leer('-clahe', '12x12%+128+2.5', '-blur', '0x0.8'));

const enPoligono = (p, x, y) => {
  let si = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [a, b] = p[i], [c, d] = p[j];
    if ((b > y) !== (d > y) && x < ((c - a) * (y - b)) / (d - b) + a) si = !si;
  }
  return si;
};
const zona = (x, y) => {
  if (enPoligono(DENTRO[0], x, y)) return base[(y | 0) * W + (x | 0)] < 0.24 ? 'pelo' : 'piel';
  const oscuro = borrosa[(y | 0) * W + (x | 0)] < 0.3 && base[(y | 0) * W + (x | 0)] < 0.34;
  if (enPoligono(DENTRO[1], x, y)) return oscuro ? 'pelo' : 'ropa';
  if (PELO.some(([p, max]) => enPoligono(p, x, y) && base[(y | 0) * W + (x | 0)] < max)) return 'pelo';
  if (FUERA.some(p => enPoligono(p, x, y))) return null;
  return oscuro ? 'pelo' : null;
};
const detalle = (x, y) => {
  for (const [cx, cy, rx, ry, a, sep, tipo] of DETALLE) {
    const dx = x - cx, dy = y - cy;
    const u = (dx * Math.cos(a) + dy * Math.sin(a)) / rx, v = (-dx * Math.sin(a) + dy * Math.cos(a)) / ry;
    if (u * u + v * v < 1) return { sep, tipo };
  }
};

// Reparto tipo "ruido azul": ningún pétalo cae demasiado cerca de otro
const SEP = { piel: 3.2, pelo: 4.7, ropa: 5.6 };
const celda = 6, cols = Math.ceil(W / celda), rejilla = new Map(), puntos = [];
for (let intento = 0; intento < 900000; intento++) {
  const x = 5 + azar() * (W - 10), y = 5 + azar() * (H - 10), z = zona(x, y);
  if (!z) continue;
  // Los bordes de la foto se deshacen en pétalos sueltos
  const orilla = Math.min(suave(0, 60, x), suave(0, 120, H - y), suave(0, 110, W - x), suave(-8, 30, y));
  if (azar() > 0.0008 + orilla ** 1.5 && puntos.length > 0) continue;
  const d = z === 'ropa' ? null : detalle(x, y);
  const sep = (d ? d.sep : SEP[z]) * (1 + (1 - orilla) * 1.6);
  const cx = (x / celda) | 0, cy = (y / celda) | 0, alcance = Math.ceil(sep / celda);
  let libre = true;
  for (let j = -alcance; j <= alcance && libre; j++) for (let i = -alcance; i <= alcance && libre; i++) {
    for (const q of rejilla.get((cy + j) * cols + cx + i) ?? []) if (Math.hypot(q.x - x, q.y - y) < sep) { libre = false; break; }
  }
  if (!libre) continue;

  const i = (y | 0) * W + (x | 0);
  const ruido = azar() - 0.5;
  let l = base[i] * 0.6 + local[i] * 0.4 + (base[i] - borrosa[i]) * 0.5, color;
  if (d?.tipo === 'ojo') {
    // Párpado como piel; pestañas e iris oscuros; el blanco del ojo es lo claro y poco rojizo
    color = teñir('piel', fijar(suave(0.1, 1.02, l) + ruido * 0.02));
    const oscuro = suave(0.42, 0.14, base[i]), blanco = suave(0, -0.05, tono(i)) * suave(0.3, 0.48, base[i]);
    color = color.map((v, c) => v + ([38, 16, 44][c] - v) * oscuro * 0.92);
    color = color.map((v, c) => v + ([250, 232, 226][c] - v) * blanco * 0.8);
  } else if (z === 'piel') {
    l = fijar(suave(0.1, 1.02, l) + ruido * 0.045);
    color = teñir('piel', l);
    if (d?.tipo === 'boca') { // solo donde la foto es roja
      const labio = teñir('boca', fijar(l * 0.95 + 0.06)), k = suave(0.07, 0.18, tono(i));
      color = color.map((v, c) => v + (labio[c] - v) * k);
    }
  } else if (z === 'pelo') {
    color = teñir('pelo', fijar((d ? l * 0.5 : 0.04 + local[i] * 0.95) + ruido * 0.14));
  } else {
    color = teñir('ropa', fijar(0.12 + local[i] * 0.72 + ruido * 0.08));
  }
  const p = { x, y, sep, color: color.map(v => Math.round(Math.min(255, Math.max(0, v)))), tipo: d?.tipo === 'ojo' ? 1 : sep > SEP.ropa * 1.35 ? 2 : 0 };
  puntos.push(p);
  const clave = cy * cols + cx;
  rejilla.has(clave) ? rejilla.get(clave).push(p) : rejilla.set(clave, [p]);
}
// Qué tan rojo es un píxel frente al resto de la piel (labios)
function tono(i) {
  tono.d ??= leer('-blur', '0x1.2');
  const r = tono.d[i * 3], g = tono.d[i * 3 + 1];
  return (r - g) / 255 - 0.12;
}

// Corona de flores: remata la cabeza, que en la foto sale cortada
const CORONA = [[255, 120, 160], [255, 196, 214], [186, 120, 255], [255, 176, 110], [120, 150, 255], [255, 240, 225]];
for (let fila = 0; fila < 3; fila++) for (let i = 0, n = 25 - fila * 3; i <= n; i++) {
  const u = i / n, sep = 11 + azar() * 8 - fila * 1.5;
  puntos.push({
    x: -4 + u * 312 + (azar() - 0.5) * 8,
    y: 14 + u ** 3 * 34 - Math.sin(Math.PI * u) * (20 + fila * 18) - fila * 3 + (azar() - 0.5) * 9,
    sep, color: CORONA[(azar() * CORONA.length) | 0], tipo: 2
  });
}

// Gira, centra en el rostro y normaliza a una altura de 1
const cx = 245, cy = 205, c = Math.cos(GIRO), s = Math.sin(GIRO);
for (const p of puntos) { const dx = p.x - cx, dy = p.y - cy; p.X = dx * c - dy * s; p.Y = dx * s + dy * c; }
const xs = puntos.map(p => p.X), ys = puntos.map(p => p.Y);
const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)], escala = y1 - y0;
const bytes = Buffer.alloc(puntos.length * 9);
puntos.forEach((p, i) => {
  bytes.writeUInt16LE(Math.round(((p.X - x0) / escala) * 40000), i * 9);
  bytes.writeUInt16LE(Math.round(((y1 - p.Y) / escala) * 40000), i * 9 + 2);
  p.color.forEach((v, k) => bytes.writeUInt8(v, i * 9 + 4 + k));
  bytes.writeUInt8(Math.min(255, Math.round((p.sep / escala) * 10000)), i * 9 + 7);
  bytes.writeUInt8(p.tipo, i * 9 + 8);
});
// Por pétalo: x, y (uint16 / 40000), r, g, b, separación (/ 10000), tipo (1 = ojos, 2 = flor grande)
const cabecera = Buffer.alloc(8);
cabecera.writeUInt32LE(puntos.length, 0);
cabecera.writeFloatLE((x1 - x0) / escala, 4);

const texto = existsSync(CLAVE) ? readFileSync(CLAVE, 'utf8').trim() : '';
if (!texto) throw new Error(`Escribe la clave en ${CLAVE}`);
const sal = randomBytes(16), iv = randomBytes(12), clave = pbkdf2Sync(texto, sal, VUELTAS, 32, 'sha256');
const cifrador = createCipheriv('aes-256-gcm', clave, iv);
const cifrado = Buffer.concat([sal, iv, cifrador.update(Buffer.concat([cabecera, bytes])), cifrador.final(), cifrador.getAuthTag()]);
writeFileSync(SALIDA, `// Generado por herramientas/sorpresa-puntos.mjs. Cifrado con AES-256-GCM.
window.SORPRESA_CIFRADA = '${cifrado.toString('base64')}';
`);
console.log(puntos.length, 'pétalos,', Math.round(bytes.length * 4 / 3 / 1024), 'KB');

if (process.argv[2]) {
  const E = 1.6, ancho = Math.ceil((x1 - x0) * E), alto = Math.ceil(escala * E), img = Buffer.alloc(ancho * alto * 3);
  for (let i = 0; i < ancho * alto; i++) img.set([4, 4, 24], i * 3);
  for (const p of puntos) {
    const X = (p.X - x0) * E, Y = (p.Y - y0) * E, r = p.sep * E * 0.56;
    for (let y = Math.max(0, Math.ceil(Y - r)); y <= Math.min(alto - 1, Y + r); y++)
      for (let x = Math.max(0, Math.ceil(X - r)); x <= Math.min(ancho - 1, X + r); x++)
        if (Math.hypot(x - X, y - Y) <= r) img.set(p.color, (y * ancho + x) * 3);
  }
  execFileSync('magick', ['-size', `${ancho}x${alto}`, '-depth', '8', 'rgb:-', process.argv[2]], { input: img });
}
