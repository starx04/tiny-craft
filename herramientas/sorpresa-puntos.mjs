// Convierte la foto en los pétalos de sorpresa.html.
// Uso:  node herramientas/sorpresa-puntos.mjs [vista-previa.png]
// Necesita ImageMagick (magick). Los pétalos se guardan cifrados (AES-256-GCM).
// La clave se escribe en sorpresa-clave.txt, que Git ignora. Para cambiarla, edita ese
// archivo y vuelve a ejecutar el script.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createCipheriv, pbkdf2Sync, randomBytes } from 'node:crypto';

const FOTO = 'foto-sorpresa.jpeg', SALIDA = 'sorpresa-cifrada.js', CLAVE = 'sorpresa-clave.txt';
const VUELTAS = 1000000; // igual que en candado.js: hace lento probar claves
const GIRO = 9 * Math.PI / 180; // endereza un poco el rostro

// Zonas en píxeles de la foto original
const MARCO = { x0: 200, x1: 850, y1: 650 }; // lo de afuera (cabecera de la cama, brazos) no entra
const PIEL = [[298, 0], [540, 0], [572, 80], [596, 160], [612, 248], [624, 310], [616, 345], [628, 420], [645, 470], [690, 560],
  [742, 730], [690, 801], [635, 801], [560, 650], [490, 570], [432, 455], [450, 400], [436, 384], [380, 348], [340, 304], [316, 248], [296, 168], [288, 80]];
const PELO = [ // [polígono, luz máxima]
  [[[240, 0], [298, 0], [288, 80], [296, 168], [316, 248], [340, 304], [380, 348], [436, 384], [450, 400], [440, 445], [395, 462],
    [402, 540], [428, 801], [266, 801], [275, 600], [283, 475], [258, 470], [250, 380], [238, 250], [228, 130]], 0.45],
  [[[540, 0], [635, 0], [680, 90], [706, 200], [732, 330], [764, 430], [800, 490], [830, 560], [855, 650], [888, 801], [850, 801],
    [800, 650], [750, 560], [690, 490], [650, 462], [628, 420], [616, 345], [624, 310], [612, 248], [596, 160], [572, 80]], 0.45]
];
const ROPA = [[60, 801], [100, 610], [180, 508], [250, 474], [395, 455], [432, 455], [645, 465], [700, 470], [762, 425], [830, 432], [900, 470], [1000, 640], [1079, 720], [1079, 801]];
const DETALLE = [ // [x, y, radio x, radio y, ángulo, separación, tipo]
  [368, 180, 50, 20, -0.4, 2.1, 'ojo'], [532, 123, 48, 20, -0.32, 2.1, 'ojo'],
  [346, 120, 54, 19, -0.25, 2.6, 'ceja'], [512, 66, 58, 21, -0.35, 2.6, 'ceja'],
  [506, 312, 78, 36, -0.35, 2.3, 'boca'], [484, 254, 54, 28, -0.3, 2.9, 'nariz'],
  [342, 311, 15, 19, 0, 2.3, 'arete']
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
  const luzAqui = base[(y | 0) * W + (x | 0)];
  if (enPoligono(PIEL, x, y)) return luzAqui < 0.24 && detalle(x, y)?.tipo !== 'boca' ? 'pelo' : 'piel';
  if (PELO.some(([p, max]) => enPoligono(p, x, y) && luzAqui < max)) return 'pelo';
  if (enPoligono(ROPA, x, y)) return luzAqui < 0.3 ? 'pelo' : 'ropa';
  return detalle(x, y)?.tipo === 'arete' ? 'pelo' : null;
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
  const x = MARCO.x0 + azar() * (MARCO.x1 - MARCO.x0), y = 5 + azar() * (MARCO.y1 - 5), z = zona(x, y);
  if (!z) continue;
  // Los bordes de la foto se deshacen en pétalos sueltos
  const orilla = Math.min(suave(0, 80, x - MARCO.x0), suave(0, 120, MARCO.y1 - y), suave(0, 110, MARCO.x1 - x), suave(-8, 30, y));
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
    // Ojos cerrados: párpado como piel y pestañas oscuras
    color = teñir('piel', fijar(suave(0.1, 1.02, l) + ruido * 0.02));
    const oscuro = suave(0.42, 0.14, base[i]);
    color = color.map((v, c) => v + ([38, 16, 44][c] - v) * oscuro * 0.92);
  } else if (d?.tipo === 'arete' && base[i] > 0.3) {
    color = [255, 214, 130].map(v => v * (0.6 + 0.6 * base[i]));
  } else if (z === 'piel') {
    l = fijar(suave(0.1, 1.02, l) + ruido * 0.045);
    color = teñir('piel', l);
    if (d?.tipo === 'boca') { // solo donde la foto es roja
      const labio = teñir('boca', fijar(l * 0.95 + 0.06)), k = suave(0.1, 0.22, tono(i));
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
for (let fila = 0; fila < 3; fila++) for (let i = 0, n = 31 - fila * 3; i <= n; i++) {
  const u = i / n, sep = 11 + azar() * 8 - fila * 1.5;
  puntos.push({
    x: 232 + u * 410 + (azar() - 0.5) * 8,
    y: 16 - Math.sin(Math.PI * u) * (26 + fila * 19) - fila * 3 + (azar() - 0.5) * 9,
    sep, color: CORONA[(azar() * CORONA.length) | 0], tipo: 2
  });
}

// Gira, centra en el rostro y normaliza a una altura de 1
const cx = 455, cy = 205, c = Math.cos(GIRO), s = Math.sin(GIRO);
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
