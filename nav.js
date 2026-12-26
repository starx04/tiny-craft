// Lista de detalles: la usan el menú y la portada.
// Para agregar uno nuevo: crea su archivo .html, incluye
// <script src="nav.js" defer></script> y añádelo aquí.
//
// "flor" es opcional y define la miniatura de la portada:
//   capas:  [cantidad de pétalos, largo, ancho, color base, color punta, forma]
//           de atrás hacia adelante; forma: 'punta' o 'redonda'
//   centro: [radio, color]
//   halo:   color del resplandor en formato "r,g,b"
// "titulo" es opcional: cambia el nombre solo en la portada
// "candado: true" muestra la ventana cerrada y pide la clave (ver candado.js)
const DETALLES = [
  {
    archivo: 'rosa.html', nombre: 'Rosa', icono: '🌹',
    descripcion: 'Elige su color y mírala abrirse',
    flor: {
      capas: [
        [6, 1, 0.52, '#5c0f19', '#e11d48', 'redonda'],
        [6, 0.78, 0.44, '#7f1230', '#f43f5e', 'redonda'],
        [5, 0.56, 0.34, '#9f1239', '#fb7185', 'redonda'],
        [4, 0.34, 0.24, '#be123c', '#fda4af', 'redonda']
      ],
      centro: [0.07, '#9f1239'], halo: '244,63,94'
    }
  },
  {
    archivo: 'pasiflora.html', nombre: 'Pasiflora', icono: '🪻',
    descripcion: 'Una flor de luz bajo la aurora',
    flor: {
      capas: [
        [5, 1, 0.21, '#3b0a75', '#c4a1ff', 'punta'],
        [5, 1, 0.21, '#4c1295', '#e4d0ff', 'punta'],
        [44, 0.66, 0.012, '#d946ef', '#f5e1ff', 'punta']
      ],
      centro: [0.24, '#2e0657'], halo: '168,85,247'
    }
  },
  {
    archivo: 'girasol.html', nombre: 'Girasoles', icono: '🌻',
    descripcion: 'Un amanecer que te sigue con la mirada',
    flor: {
      capas: [
        [16, 1, 0.14, '#b45309', '#f59e0b', 'punta'],
        [16, 0.92, 0.13, '#ea8a0a', '#fde047', 'punta']
      ],
      centro: [0.4, '#4a230b'], halo: '251,191,36'
    }
  },
  {
    archivo: 'invernadero.html', nombre: 'Invernadero', icono: '💐',
    descripcion: 'Escoge tus flores y arma tu ramo',
    flor: {
      capas: [
        [12, 1, 0.13, '#a7d8c3', '#ffffff', 'redonda'],
        [12, 0.86, 0.12, '#cdeadd', '#ffffff', 'redonda']
      ],
      centro: [0.28, '#f5b81f'], halo: '110,231,183'
    }
  },
  {
    archivo: 'hielo.html', nombre: 'Flor de hielo', icono: '❄️',
    descripcion: 'Despierta un lago congelado, con música',
    flor: {
      capas: [
        [8, 1, 0.2, '#1e3a6e', '#bae6fd', 'punta'],
        [8, 0.76, 0.17, '#3b6ea8', '#e0f2fe', 'punta'],
        [6, 0.48, 0.13, '#7c6bb0', '#f0f9ff', 'punta']
      ],
      centro: [0.1, '#ffc9a3'], halo: '125,211,252'
    }
  },
  {
    archivo: 'sorpresa.html', nombre: 'Sorpresa', icono: '❤️', titulo: 'Sorpresa ❤️',
    descripcion: 'Toca el candado, si crees que es para ti', candado: true,
    flor: {
      capas: [
        [11, 1, 0.24, '#7a1f6b', '#ff7ab8', 'redonda'],
        [10, 0.78, 0.21, '#b8327f', '#ffa3c4', 'redonda'],
        [8, 0.54, 0.17, '#e0567a', '#ffc9a8', 'redonda'],
        [6, 0.32, 0.12, '#ff8f6b', '#fff0dc', 'redonda']
      ],
      centro: [0.08, '#ffb13d'], halo: '255,122,184'
    }
  }
];

(() => {
  // Algunos hostings sirven /rosa sin la extensión .html
  const limpiar = (ruta) => ruta.replace(/\.html$/, '');
  const actual = limpiar(location.pathname.split('/').pop() || 'index.html');
  if (actual === 'index') return; // la portada ya muestra todos los detalles

  const estilos = document.createElement('style');
  estilos.textContent = `
    .nav-detalles {
      position: fixed;
      top: 18px;
      left: 22px;
      z-index: 4;
      display: flex;
      gap: 6px;
      max-width: calc(100vw - 170px);
      padding: 5px;
      overflow-x: auto;
      scrollbar-width: none;
      background: rgba(20, 15, 28, 0.62);
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 999px;
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
    }
    .nav-detalles::-webkit-scrollbar { display: none; }
    .nav-detalles a {
      flex: none;
      padding: 7px 14px;
      border-radius: 999px;
      color: #cfc7da;
      font: 500 0.85rem system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
      text-decoration: none;
      transition: background 0.2s ease, color 0.2s ease;
    }
    .nav-detalles .inicio { position: sticky; left: 0; background: #1d1628; box-shadow: -6px 0 0 #1d1628; }
    .nav-detalles a:hover { background: rgba(255, 255, 255, 0.1); color: #fff; }
    .nav-detalles a:focus-visible { outline: 2px solid #2dd4bf; outline-offset: -2px; }
    .nav-detalles a[aria-current] { background: rgba(255, 255, 255, 0.18); color: #fff; }
    @media (max-width: 480px) {
      .nav-detalles { left: 12px; max-width: calc(100vw - 150px); }
      .nav-detalles a { padding: 7px 10px; font-size: 0.8rem; }
    }
  `;
  document.head.append(estilos);

  const nav = document.createElement('nav');
  nav.className = 'nav-detalles';
  nav.setAttribute('aria-label', 'Detalles');

  const inicio = document.createElement('a');
  inicio.className = 'inicio';
  inicio.href = 'index.html';
  inicio.textContent = '🏠';
  inicio.setAttribute('aria-label', 'Inicio');
  nav.append(inicio);

  for (const { archivo, nombre, icono } of DETALLES) {
    const enlace = document.createElement('a');
    enlace.href = archivo;
    enlace.textContent = `${icono} ${nombre}`;
    if (limpiar(archivo) === actual) enlace.setAttribute('aria-current', 'page');
    nav.append(enlace);
  }
  document.body.prepend(nav);
  nav.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
})();
