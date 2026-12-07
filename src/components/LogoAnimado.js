// Logo "SMPLS." em vetor (fonte Fat, Black[Foundry]) e a animação de abertura do login:
// o ponto percorre o contorno de cada letra, a letra se preenche e, no fim, o ponto
// salta para o lugar dele e fica pulsando. Usa currentColor, então segue o tema.

const NS = 'http://www.w3.org/2000/svg';

export const LOGO_VIEWBOX = '0 0 490 93';

// Um item por letra (S, M, P, L, S); cada letra pode ter mais de um contorno.
const LETRAS = [
  ["M44.93,83.87C35.04,82.85 29.96,81.57 24.48,78.74C15.67,74.20 10.82,66.87 9.41,55.99C9.15,53.98 9.11,49.07 9.33,45.70C9.45,43.76 9.52,43.43 9.83,43.43C10.06,43.43 10.37,43.83 10.69,44.53C12.48,48.46 15.79,51.72 20.27,53.97C26.66,57.18 38.74,59.29 50.92,59.32C53.67,59.32 54.01,59.28 54.34,58.92C54.80,58.41 54.60,57.69 53.97,57.56C53.72,57.51 51.07,57.37 48.09,57.24C37.98,56.81 31.58,55.87 25.81,53.96C19.53,51.88 14.85,48.36 12.41,43.90C10.86,41.07 10.26,38.34 10.26,34.21C10.26,22.42 16.86,13.62 29.01,9.23C35.84,6.76 46.03,5.62 55.92,6.20C62.91,6.61 67.77,7.44 72.64,9.05C85.59,13.35 91.94,22.50 92.03,36.95C92.06,41.52 91.83,44.27 91.41,44.27C91.24,44.27 90.14,43.30 88.96,42.11C86.12,39.26 84.47,38.06 80.96,36.33C75.60,33.68 70.45,32.33 62.31,31.42C58.71,31.02 48.89,30.57 47.87,30.76C46.49,31.02 46.42,32.36 47.77,32.63C48.14,32.71 49.63,32.77 51.09,32.77C53.69,32.77 59.42,33.17 63.15,33.61C66.53,34.01 71.92,35.17 74.99,36.15C80.05,37.77 85.07,40.66 87.58,43.39C91.49,47.67 92.87,51.26 92.85,57.13C92.84,60.43 92.48,62.83 91.63,65.18C90.21,69.12 88.34,71.90 85.31,74.59C79.97,79.34 72.86,82.07 62.10,83.50C59.89,83.80 46.91,84.08 44.93,83.87Z"],
  ["M96.00,45.00L96.00,8.00L120.99,8.00L145.98,8.00L146.04,23.76C146.09,39.39 146.10,39.53 146.56,39.81C146.95,40.05 147.09,40.05 147.52,39.77L148.02,39.45L148.02,23.73L148.02,8.00L173.01,8.00L198.00,8.00L198.00,45.00L198.00,82.00L177.65,82.00L157.29,82.00L157.29,81.43C157.29,81.11 157.85,72.22 158.53,61.68C159.92,40.25 159.94,39.79 159.42,39.60C158.79,39.38 158.03,39.47 157.74,39.79C157.54,40.02 157.08,46.04 156.14,60.90C155.41,72.33 154.81,81.76 154.81,81.84C154.81,81.93 151.29,82.00 147.00,82.00C142.71,82.00 139.19,81.93 139.19,81.84C139.19,81.76 138.59,72.33 137.87,60.90C136.92,45.99 136.47,40.02 136.26,39.79C135.97,39.47 135.21,39.38 134.58,39.60C134.06,39.79 134.08,40.23 135.47,61.67C136.15,72.22 136.71,81.11 136.71,81.42L136.71,82.00L116.35,82.00L96.00,82.00L96.00,45.00Z"],
  ["M202.00,45.00L202.00,8.00L222.59,8.00C251.12,8.01 255.71,8.26 263.57,10.28C273.80,12.90 280.44,18.04 283.74,25.92C287.07,33.85 286.62,46.54 282.75,53.65C276.83,64.54 263.43,69.92 243.50,69.43C236.34,69.26 231.98,68.36 227.14,66.07C226.27,65.66 225.37,65.32 225.14,65.32C224.57,65.32 224.21,66.03 224.50,66.58C225.02,67.56 229.84,69.47 234.02,70.34C235.85,70.72 240.75,71.36 241.88,71.37C242.22,71.37 242.25,71.76 242.25,76.68L242.25,82.00L222.12,82.00L202.00,82.00L202.00,45.00Z", "M243.47,50.43C244.31,49.99 244.49,49.04 244.76,43.61C245.01,38.50 244.75,30.00 244.28,28.25C244.09,27.52 243.91,27.28 243.36,27.05C242.98,26.89 242.58,26.76 242.46,26.76C242.31,26.76 242.25,30.65 242.25,38.75C242.25,51.92 242.16,51.11 243.47,50.43Z"],
  ["M290.00,45.00L290.00,8.00L310.02,8.00L330.03,8.00L330.03,27.07L330.03,46.15L341.02,46.15L352.00,46.15L352.00,64.07L352.00,82.00L321.00,82.00L290.00,82.00L290.00,45.00Z"],
  ["M390.50,83.87C380.73,82.85 375.72,81.57 370.29,78.74C361.59,74.20 356.80,66.87 355.40,55.99C355.14,53.98 355.11,49.07 355.32,45.70C355.45,43.76 355.52,43.43 355.82,43.43C356.04,43.43 356.35,43.83 356.67,44.53C358.44,48.46 361.71,51.72 366.14,53.97C372.45,57.18 384.39,59.29 396.42,59.32C399.14,59.32 399.47,59.28 399.80,58.92C400.25,58.41 400.06,57.69 399.44,57.56C399.19,57.51 396.57,57.37 393.62,57.24C383.63,56.81 377.31,55.87 371.61,53.96C365.40,51.88 360.78,48.36 358.37,43.90C356.84,41.07 356.24,38.34 356.24,34.21C356.25,22.42 362.77,13.62 374.77,9.23C381.52,6.76 391.59,5.62 401.36,6.20C408.27,6.61 413.07,7.44 417.88,9.05C430.67,13.35 436.96,22.50 437.05,36.95C437.07,41.52 436.84,44.27 436.42,44.27C436.26,44.27 435.17,43.30 434.01,42.11C431.20,39.26 429.57,38.06 426.10,36.33C420.81,33.68 415.72,32.33 407.68,31.42C404.12,31.02 394.42,30.57 393.41,30.76C392.05,31.02 391.97,32.36 393.31,32.63C393.67,32.71 395.14,32.77 396.59,32.77C399.16,32.77 404.82,33.17 408.50,33.61C411.85,34.01 417.17,35.17 420.20,36.15C425.21,37.77 430.17,40.66 432.64,43.39C436.51,47.67 437.87,51.26 437.86,57.13C437.85,60.43 437.49,62.83 436.65,65.18C435.24,69.12 433.39,71.90 430.40,74.59C425.13,79.34 418.10,82.07 407.47,83.50C405.28,83.80 392.46,84.08 390.50,83.87Z"]
];

const PONTO = ["M456.44,83.80C451.95,83.19 448.66,81.51 445.77,78.34C441.18,73.29 439.71,64.48 442.20,56.92C444.13,51.06 448.66,46.90 454.65,45.48C455.78,45.21 457.09,45.13 460.10,45.12C463.53,45.12 464.31,45.19 465.88,45.59C471.53,47.02 475.92,51.20 477.80,56.92C479.72,62.74 479.33,69.20 476.76,74.57C474.56,79.14 470.38,82.44 465.44,83.49C463.61,83.88 458.39,84.06 456.44,83.80Z"];

function el(tag, attrs, pai) {
  const e = document.createElementNS(NS, tag);
  Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v));
  if (pai) pai.appendChild(e);
  return e;
}

const suave = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

/** Desenha o logo pronto, sem animação. */
export function desenharLogo(svg) {
  svg.innerHTML = '';
  svg.setAttribute('viewBox', LOGO_VIEWBOX);
  const d = LETRAS.map((l) => l.join(' ')).join(' ') + ' ' + PONTO.join(' ');
  el('path', { d, fill: 'currentColor', 'fill-rule': 'evenodd' }, svg);
}

/**
 * Anima o logo dentro do <svg>. Retorna uma função que interrompe a animação
 * e deixa o logo pronto. `aoTerminar` é chamado uma vez, ao fim ou ao interromper.
 */
export function animarLogo(svg, { duracao = 1800, aoTerminar } = {}) {
  svg.innerHTML = '';
  svg.setAttribute('viewBox', LOGO_VIEWBOX);
  const anims = [];
  let raf = 0;
  let terminou = false;

  const raiz = el('g', {}, svg);
  const letras = LETRAS.map((contornos) => {
    const g = el('g', {}, raiz);
    const preenchimento = el('path', { d: contornos.join(' '), fill: 'currentColor', 'fill-rule': 'evenodd', 'fill-opacity': 0 }, g);
    const tracos = contornos.map((d) => {
      const p = el('path', { d, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.3, 'stroke-linejoin': 'round' }, g);
      const len = p.getTotalLength();
      p.style.strokeDasharray = len;
      p.style.strokeDashoffset = len;
      return { p, len };
    });
    return { preenchimento, tracos };
  });

  const ponto = el('path', { d: PONTO.join(' '), fill: 'currentColor', opacity: 0 }, svg);
  const caixa = ponto.getBBox();
  const cx = caixa.x + caixa.width / 2;
  const cy = caixa.y + caixa.height / 2;
  ponto.style.transformBox = 'fill-box';
  ponto.style.transformOrigin = 'center';
  const caneta = el('g', {}, svg);
  el('circle', { cx: 0, cy: 0, r: caixa.width / 2, fill: 'currentColor' }, caneta);
  const PENA = 0.28;

  // Linha do tempo: saltos curtos entre contornos e desenho em velocidade constante.
  const k = Math.min(1, duracao / 3200);
  const SALTO = Math.round(110 * k);
  const FINAL = Math.round(450 * k);
  let saltos = 0;
  let comprimento = 0;
  letras.forEach((l) => l.tracos.forEach((t) => { comprimento += t.len; saltos += 1; }));
  const velocidade = comprimento / Math.max(400, duracao - saltos * SALTO - FINAL);

  const trechos = [];
  let t = 0;
  let atual = null;
  letras.forEach((l) => {
    l.tracos.forEach((tr) => {
      const inicio = tr.p.getPointAtLength(0);
      trechos.push(atual
        ? { tipo: 'salto', t0: t, dur: SALTO, a: atual, b: inicio, s0: PENA, s1: PENA }
        : { tipo: 'salto', t0: t, dur: SALTO, a: { x: inicio.x, y: inicio.y - 20 }, b: inicio, s0: 0, s1: PENA });
      t += SALTO;
      const dur = tr.len / velocidade;
      trechos.push({ tipo: 'traco', t0: t, dur, tr });
      t += dur;
      atual = tr.p.getPointAtLength(tr.len);
    });
    anims.push(l.preenchimento.animate([{ fillOpacity: 0 }, { fillOpacity: 1 }], { duration: 200, delay: t - 30, fill: 'both' }));
    l.tracos.forEach((tr) => anims.push(tr.p.animate([{ strokeOpacity: 1 }, { strokeOpacity: 0 }], { duration: 250, delay: t + 150, fill: 'both' })));
  });
  trechos.push({ tipo: 'salto', t0: t, dur: FINAL, a: atual, b: { x: cx, y: cy }, s0: PENA, s1: 1, arco: true });
  t += FINAL;
  const total = t;

  anims.push(ponto.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 140, delay: total - 40, fill: 'both' }));
  anims.push(caneta.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, delay: total, fill: 'both' }));
  anims.push(ponto.animate(
    [{ transform: 'scale(1)' }, { transform: 'scale(0.82)' }, { transform: 'scale(1)' }],
    { duration: 1600, delay: total + 300, iterations: Infinity, easing: 'ease-in-out' },
  ));

  const tracos = trechos.filter((x) => x.tipo === 'traco');
  const comeco = performance.now();

  function finalizar() {
    if (terminou) return;
    terminou = true;
    if (aoTerminar) aoTerminar();
  }

  function quadro(agora) {
    const tt = agora - comeco;
    tracos.forEach((x) => {
      const q = Math.min(1, Math.max(0, (tt - x.t0) / x.dur));
      x.tr.p.style.strokeDashoffset = x.tr.len * (1 - q);
    });
    const tr = trechos.find((x) => tt < x.t0 + x.dur) || trechos[trechos.length - 1];
    const q = Math.min(1, Math.max(0, (tt - tr.t0) / tr.dur));
    let x;
    let y;
    let s = PENA;
    if (tr.tipo === 'traco') {
      const p = tr.tr.p.getPointAtLength(tr.tr.len * q);
      x = p.x;
      y = p.y;
    } else {
      const e = suave(q);
      x = tr.a.x + (tr.b.x - tr.a.x) * e;
      y = tr.a.y + (tr.b.y - tr.a.y) * e - (tr.arco ? Math.sin(Math.PI * q) * 22 : 0);
      s = tr.s0 + (tr.s1 - tr.s0) * e;
    }
    caneta.setAttribute('transform', `translate(${x.toFixed(2)},${y.toFixed(2)}) scale(${s.toFixed(3)})`);
    if (tt < total + 60) raf = requestAnimationFrame(quadro);
    else finalizar();
  }
  raf = requestAnimationFrame(quadro);

  return function interromper() {
    if (terminou) return;
    cancelAnimationFrame(raf);
    anims.forEach((a) => a.cancel());
    desenharLogo(svg);
    finalizar();
  };
}
