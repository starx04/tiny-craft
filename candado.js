// Candado del retrato: pide la clave, descifra y celebra con una pasiflora dorada.
// La clave no está aquí: se comprueba intentando descifrar sorpresa-cifrada.js.
const Candado = (() => {
  const VUELTAS = 1000000; // igual que en herramientas/sorpresa-puntos.mjs
  const MEMORIA = 'clave-sorpresa'; // dura hasta cerrar la pestaña
  const TAU = Math.PI * 2;
  const PISTA = 'Es el nombre de una persona espontánea, de esas que no se buscan: el destino me la acercó sin avisar y, desde entonces, hasta las flores preguntan por ella.';

  function cargarDatos() {
    if (window.SORPRESA_CIFRADA) return Promise.resolve();
    return new Promise((listo, fallo) => {
      const s = document.createElement('script');
      s.src = 'sorpresa-cifrada.js';
      s.onload = listo;
      s.onerror = () => { s.remove(); fallo(new Error('red')); };
      document.head.append(s);
    });
  }

  // Devuelve los pétalos descifrados, o null si la clave no es correcta
  async function abrir(clave) {
    if (!clave) return null;
    if (!window.crypto?.subtle) throw new Error('https');
    await cargarDatos();
    const datos = Uint8Array.from(atob(window.SORPRESA_CIFRADA), c => c.charCodeAt(0));
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(clave), 'PBKDF2', false, ['deriveKey']);
    const llave = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', hash: 'SHA-256', salt: datos.subarray(0, 16), iterations: VUELTAS },
      base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    try {
      return await crypto.subtle.decrypt({ name: 'AES-GCM', iv: datos.subarray(16, 28) }, llave, datos.subarray(28));
    } catch {
      return null;
    }
  }

  const recordada = () => { try { return sessionStorage.getItem(MEMORIA) ?? ''; } catch { return ''; } };
  const recordar = clave => { try { sessionStorage.setItem(MEMORIA, clave); } catch { /* sin almacenamiento */ } };

  // ---------- Pasiflora dorada hecha de puntos de luz ----------
  function brillo(rgb) {
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const g = c.getContext('2d'), grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.18, `rgba(${rgb},0.95)`);
    grad.addColorStop(0.45, `rgba(${rgb},0.25)`);
    grad.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, 32, 32);
    return c;
  }

  function florDorada(origen) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return Promise.resolve();
    const lienzo = document.createElement('canvas'), ctx = lienzo.getContext('2d');
    const W = innerWidth, H = innerHeight, dpr = Math.min(1.5, devicePixelRatio || 1);
    lienzo.width = W * dpr;
    lienzo.height = H * dpr;
    lienzo.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:50;pointer-events:none';
    document.body.append(lienzo);
    ctx.scale(dpr, dpr);

    const caja = origen.getBoundingClientRect();
    const ox = caja.left + caja.width / 2, oy = caja.top + caja.height / 2;
    const R = Math.min(W * 0.44, H * 0.4), densidad = Math.min(W, H) < 600 ? 0.6 : 1;
    const ORO = { claro: brillo('255,236,170'), oro: brillo('255,190,60'), ambar: brillo('240,130,20') };
    const puntos = [];
    const azar = Math.random;
    // a: ángulo, r: radio, cuándo aparece, color, tamaño y opacidad
    const poner = (x, y, t0, color, tam, alfa) => puntos.push({
      x, y, t0: t0 + azar() * 0.35, color: ORO[color], tam, alfa,
      vel: 2 + azar() * 5, fase: azar() * TAU, giro: (azar() - 0.5) * 2.4, lejos: 0.7 + azar() * 1.5
    });

    // Diez pétalos: borde, nervaduras y relleno, como en pasiflora.html
    const ancho = u => Math.pow(Math.sin(Math.PI * Math.pow(u, 0.8)), 0.9);
    for (let i = 0; i < 10; i++) {
      const a = ((i % 5) + (i < 5 ? 0 : 0.5)) / 5 * TAU - Math.PI / 2;
      for (let k = 0; k < 300 * densidad; k++) {
        const u = 0.08 + azar() * 0.92, tipo = azar();
        let v = azar() * 2 - 1;
        if (tipo < 0.4) v = Math.sign(v) * (0.92 + azar() * 0.08);
        else if (tipo < 0.7) v = Math.round(v * 3) / 3 + (azar() - 0.5) * 0.06;
        const px = u * R, py = v * ancho(u) * R * 0.21;
        poner(px * Math.cos(a) - py * Math.sin(a), px * Math.sin(a) + py * Math.cos(a),
          i * 0.045 + u * 0.35, azar() < 0.2 + u * 0.5 ? 'claro' : 'oro', 1.3 + azar() * 2.2, 0.35 + azar() * 0.6);
      }
    }
    // Corona de filamentos rizados
    const filamentos = 130 * densidad;
    for (let i = 0; i < filamentos; i++) {
      const a = (i / filamentos) * TAU, largo = 0.5 + azar() * 0.2, curva = (azar() - 0.5) * 0.35;
      for (let k = 0; k < 9; k++) {
        const u = k / 8, r = R * (0.25 + (largo - 0.25) * u), b = a + curva * u * u;
        poner(Math.cos(b) * r, Math.sin(b) * r, 0.55 + u * 0.3, u > 0.6 ? 'claro' : 'ambar', 1 + azar() * 1.3, 0.55);
      }
    }
    // Aro y centro
    for (let i = 0; i < 520 * densidad; i++) {
      const aro = azar() < 0.6, r = R * (aro ? 0.22 + azar() * 0.035 : 0.2 * Math.sqrt(azar())), a = azar() * TAU;
      poner(Math.cos(a) * r, Math.sin(a) * r, 0.4, aro ? 'claro' : 'ambar', 1.2 + azar() * 1.8, 0.5 + azar() * 0.4);
    }

    const fijar = v => Math.min(1, Math.max(0, v)), suave = p => 1 - Math.pow(1 - p, 3);
    const FORMA = 1.5, ESTALLA = 2.9, FIN = 4;
    return new Promise(listo => {
      let inicio;
      const cuadro = ahora => {
        inicio ??= ahora;
        const t = (ahora - inicio) / 1000;
        if (t >= FIN) { listo(); return; } // el lienzo se queda hasta cambiar de página
        const viaje = suave(fijar(t / 1.5)), cx = ox + (W / 2 - ox) * viaje, cy = oy + (H / 2 - oy) * viaje;
        const fuera = fijar((t - ESTALLA) / (FIN - ESTALLA)), giro = t * 0.12;
        ctx.globalCompositeOperation = 'source-over';
        ctx.clearRect(0, 0, W, H);
        ctx.globalAlpha = 0.86 * fijar(t / 0.9);
        ctx.fillStyle = '#07050c';
        ctx.fillRect(0, 0, W, H);
        ctx.globalCompositeOperation = 'lighter';
        const halo = R * (1.7 + fuera * 1.2 + Math.sin(t * 3) * 0.06);
        ctx.globalAlpha = 0.3 * fijar(t / FORMA) * (1 - fuera);
        ctx.drawImage(ORO.oro, cx - halo, cy - halo, halo * 2, halo * 2);
        for (const p of puntos) {
          const e = suave(fijar((t - p.t0) / 1.1));
          if (e <= 0) continue;
          // Entra girando desde el centro, florece y al final se dispersa
          const ang = giro + (1 - e) * (1.6 + p.giro) + fuera * p.giro * 0.7;
          const k = e * (1 + Math.sin(e * Math.PI) * 0.25) + suave(fuera) * p.lejos * 1.5;
          const c = Math.cos(ang), s = Math.sin(ang);
          const x = cx + (p.x * c - p.y * s) * k, y = cy + (p.x * s + p.y * c) * k - fuera * fuera * 40;
          const chispa = 0.7 + 0.3 * Math.sin(t * p.vel + p.fase), r = p.tam * (1 + fuera * 0.8) * (0.8 + chispa * 0.4);
          ctx.globalAlpha = p.alfa * chispa * e * (1 - fuera);
          ctx.drawImage(p.color, x - r * 1.6, y - r * 1.6, r * 3.2, r * 3.2);
        }
        requestAnimationFrame(cuadro);
      };
      requestAnimationFrame(cuadro);
    });
  }

  // ---------- Formulario ----------
  const estilos = document.createElement('style');
  estilos.textContent = `
    .candado { display: block; width: 58px; height: 58px; color: #ffd36b; filter: drop-shadow(0 0 14px rgba(255, 190, 60, 0.55)); }
    .candado .arco { transform-origin: 34px 22px; transition: transform 0.5s cubic-bezier(0.3, 1.6, 0.5, 1); }
    .abierto .candado .arco { transform: translateY(-4px) rotate(24deg); }
    .clave { display: flex; flex-wrap: wrap; gap: 8px; margin: 14px 8px 0; }
    .clave input {
      flex: 1 1 110px; min-width: 0; padding: 10px 14px; color: #fff; text-align: center;
      font: 500 1rem system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
      background: rgba(255, 255, 255, 0.07); border: 1px solid rgba(255, 211, 107, 0.4); border-radius: 999px;
    }
    .clave input::placeholder { color: #b8b0c4; }
    .clave button {
      padding: 10px 18px; border: 0; border-radius: 999px; cursor: pointer; color: #2a1a02;
      font: 600 0.95rem system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
      background: linear-gradient(135deg, #ffe08a, #f5a623);
    }
    .clave button:disabled { opacity: 0.6; cursor: default; }
    .clave :focus-visible { outline: 2px solid #2dd4bf; outline-offset: 2px; }
    .clave output { flex: 1 0 100%; min-height: 1.4em; font-size: 0.86rem; color: #ffb4a8; text-align: center; }
    .clave.mal { animation: candado-no 0.4s; }
    @keyframes candado-no { 25% { transform: translateX(-7px); } 50% { transform: translateX(6px); } 75% { transform: translateX(-4px); } }
    .pista {
      width: min(400px, calc(100vw - 32px)); margin: auto; padding: 30px 24px 18px; color: #f5f2f7; text-align: center;
      font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
      background: radial-gradient(circle at 50% 0, rgba(255, 190, 60, 0.16), transparent 60%), #17101f;
      border: 1px solid rgba(255, 211, 107, 0.4); border-radius: 24px; box-shadow: 0 24px 70px rgba(0, 0, 0, 0.7);
    }
    .pista[open] { animation: pista-entra 0.4s cubic-bezier(0.2, 1.3, 0.4, 1); }
    .pista::backdrop { background: rgba(7, 5, 12, 0.72); backdrop-filter: blur(5px); }
    .pista .candado { margin: 0 auto 14px; }
    .pista h2 { font-size: 1.3rem; font-weight: 600; margin: 0 0 12px; }
    .pista p { margin: 0; font-size: 1rem; line-height: 1.6; color: #d8cfe2; text-wrap: pretty; }
    .pista .pregunta { margin-top: 14px; font-weight: 600; color: #ffd36b; }
    .pista .cerrar {
      position: absolute; top: 10px; right: 12px; width: 40px; height: 40px; border: 0; border-radius: 50%;
      font-size: 1.4rem; line-height: 1; color: #cfc7da; background: none; cursor: pointer;
    }
    .pista .cerrar:hover { color: #fff; background: rgba(255, 255, 255, 0.1); }
    .pista .cerrar:focus-visible { outline: 2px solid #2dd4bf; }
    @keyframes pista-entra { from { opacity: 0; transform: translateY(18px) scale(0.94); } }
    @media (prefers-reduced-motion: reduce) { .pista[open] { animation: none; } .clave.mal { animation: none; } .candado .arco { transition: none; } }
  `;
  document.head.append(estilos);

  const icono = () => {
    const caja = document.createElement('template');
    caja.innerHTML = `<svg class="candado" viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path class="arco" d="M14 23v-7a10 10 0 0 1 20 0v7" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>
      <rect x="8" y="22" width="32" height="22" rx="6" fill="currentColor"/>
      <path d="M24 30a3 3 0 0 1 1.6 5.500V39h-3.200v-3.500A3 3 0 0 1 24 30Z" fill="#2a1a02"/></svg>`;
    return caja.content.firstElementChild;
  };

  // Añade el formulario a una tarjeta; al acertar hace florecer la pasiflora y llama a alAbrir
  function formulario(tarjeta, origen, alAbrir, alAcertar) {
    const form = document.createElement('form'), campo = document.createElement('input');
    const boton = document.createElement('button'), aviso = document.createElement('output');
    form.className = 'clave';
    Object.assign(campo, { type: 'password', placeholder: 'Escribe su nombre', autocomplete: 'off', required: true });
    campo.setAttribute('aria-label', 'Clave de la sorpresa');
    boton.textContent = 'Abrir';
    form.append(campo, boton, aviso);
    form.addEventListener('submit', async ev => {
      ev.preventDefault();
      const clave = campo.value.trim();
      form.classList.remove('mal');
      campo.disabled = boton.disabled = true;
      aviso.textContent = '';
      boton.textContent = 'Abriendo…';
      let error = 'Mmm, no es ese nombre. Piensa en ella otra vez.';
      try {
        // Un nombre escrito en minúsculas también vale
        const conMayuscula = clave.charAt(0).toUpperCase() + clave.slice(1);
        const buena = await abrir(clave) ? clave : conMayuscula !== clave && await abrir(conMayuscula) ? conMayuscula : null;
        if (buena) {
          recordar(buena);
          tarjeta.classList.add('abierto');
          boton.textContent = 'Abierto';
          await alAcertar?.();
          await florDorada(origen);
          alAbrir();
          return;
        }
      } catch (e) {
        error = e.message === 'https' ? 'Abre la página con https para usar la clave.' : 'No se pudo cargar la sorpresa. Revisa tu conexión.';
      }
      campo.disabled = boton.disabled = false;
      boton.textContent = 'Abrir';
      aviso.textContent = error;
      form.classList.add('mal');
      campo.select();
    });
    tarjeta.append(form);
    return form;
  }

  // Mini ventana con la pista; "tarjeta" es la ventana de la portada que se abre
  function ventana(tarjeta, origen, alAbrir) {
    const dialogo = document.createElement('dialog'), cerrar = document.createElement('button');
    const titulo = document.createElement('h2'), pista = document.createElement('p'), pregunta = document.createElement('p');
    dialogo.className = 'pista';
    titulo.id = 'pista-titulo';
    dialogo.setAttribute('aria-labelledby', titulo.id);
    cerrar.type = 'button';
    cerrar.className = 'cerrar';
    cerrar.textContent = '×';
    cerrar.setAttribute('aria-label', 'Cerrar');
    titulo.textContent = 'Esta sorpresa tiene dueña ❤️';
    pista.textContent = PISTA;
    pregunta.className = 'pregunta';
    pregunta.textContent = '¿Ya sabes de quién hablo?';
    dialogo.append(cerrar, icono(), titulo, pista, pregunta);
    formulario(dialogo, origen, alAbrir, async () => {
      await new Promise(r => setTimeout(r, 650)); // deja ver cómo se abre el candado
      dialogo.close();
      tarjeta.classList.add('abierto');
    });
    cerrar.addEventListener('click', () => dialogo.close());
    dialogo.addEventListener('click', ev => { if (ev.target === dialogo) dialogo.close(); });
    document.body.append(dialogo);
    return () => { dialogo.showModal(); dialogo.querySelector('input').focus(); };
  }

  return { PISTA, abrir, recordada, formulario, ventana, icono };
})();
