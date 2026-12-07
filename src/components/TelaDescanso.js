import { segurarSaidaNaTela, signOut } from '../firebase/auth.js';
import { animarLogo, desenharLogo } from './LogoAnimado.js';

// Tela de descanso que desconecta: depois de alguns minutos sem mexer, cobre
// tudo com o logo, a hora e a data e, por trás, já sai da conta. A tela fica
// à vista até alguém clicar; aí vai para o login, que explica o motivo.
// Mexer o mouse sem querer não faz nada.
// A atividade é compartilhada entre as abas (mexer numa conta como atividade
// em todas) e vale com o navegador fechado: reabrir depois do tempo já cai no
// login. O tempo fica neste navegador (Perfil > Segurança).

const CHAVE_MINUTOS = 'smpls_descanso_min';
const CHAVE_ATIVIDADE = 'smpls_ultima_atividade';
export const CHAVE_MOTIVO_SAIDA = 'smpls_motivo_saida';
export const DESCANSO_PADRAO_MIN = 5;
const EVENTOS = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'];

let ultimaAtividade = Date.now();
let ultimaGravacao = 0;
let overlay = null;
let mostradaEm = 0;
let iniciada = false;

export function minutosDescanso() {
  const salvo = localStorage.getItem(CHAVE_MINUTOS);
  const n = salvo == null ? DESCANSO_PADRAO_MIN : Number(salvo);
  return Number.isFinite(n) && n >= 0 ? n : DESCANSO_PADRAO_MIN;
}

export function definirMinutosDescanso(minutos) {
  localStorage.setItem(CHAVE_MINUTOS, String(minutos));
}

export function textoDuracao(minutos) {
  if (minutos < 60) return `${String(minutos).replace('.', ',')} min`;
  const horas = minutos / 60;
  return `${String(horas).replace('.', ',')} ${horas === 1 ? 'hora' : 'horas'}`;
}

// Chamado no login: senha acabou de ser digitada, começa tudo do zero.
export function reiniciarSessao() {
  localStorage.removeItem(CHAVE_MOTIVO_SAIDA);
  localStorage.setItem(CHAVE_ATIVIDADE, String(Date.now()));
}

function gravarAtividade() {
  ultimaGravacao = ultimaAtividade;
  try {
    localStorage.setItem(CHAVE_ATIVIDADE, String(ultimaAtividade));
  } catch {
    // sem localStorage, cada aba conta sozinha
  }
}

function registrarAtividade(e) {
  if (overlay) {
    // Só um clique (ou toque) sai da tela — e leva ao login.
    if (e?.type === 'pointerdown' && Date.now() - mostradaEm > 700) irParaLogin();
    return;
  }
  ultimaAtividade = Date.now();
  if (ultimaAtividade - ultimaGravacao > 5000) gravarAtividade();
}

function atividadeMaisRecente() {
  const outraAba = Number(localStorage.getItem(CHAVE_ATIVIDADE)) || 0;
  return Math.max(ultimaAtividade, outraAba);
}

function verificar() {
  const minutos = minutosDescanso();
  if (overlay || !minutos) return;
  if (Date.now() - atividadeMaisRecente() >= minutos * 60000) descansarEDesconectar();
}

function irParaLogin() {
  window.location.href = 'login.html';
}

// Mostra a tela e sai da conta por trás. A página não pula para o login
// sozinha (segurarSaidaNaTela): só depois do clique.
async function descansarEDesconectar() {
  mostrar();
  localStorage.setItem(CHAVE_MOTIVO_SAIDA, JSON.stringify({ minutos: minutosDescanso(), em: Date.now() }));
  segurarSaidaNaTela();
  try {
    await signOut();
  } catch (err) {
    console.error(err);
  }
}

const formatoHora = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });
const formatoData = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });

function mostrar() {
  if (overlay) return;
  mostradaEm = Date.now();
  overlay = document.createElement('div');
  overlay.className = 'tela-descanso';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-label', 'Tela de descanso');
  overlay.innerHTML = `
    <div class="tela-descanso-centro">
      <div class="tela-descanso-logo" aria-hidden="true"><svg></svg></div>
      <div class="tela-descanso-hora"></div>
      <div class="tela-descanso-data"></div>
    </div>
    <p class="tela-descanso-dica">Clique para entrar de novo</p>
  `;
  document.body.appendChild(overlay);
  document.documentElement.classList.add('em-descanso');

  const svg = overlay.querySelector('svg');
  const semMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let interromperLogo = null;
  // O navegador pausa animações em aba escondida: só desenha quando a tela
  // está à vista, e repete de tempos em tempos enquanto ela fica aberta.
  const tocarLogo = () => {
    if (!overlay || document.visibilityState !== 'visible') return;
    interromperLogo?.();
    if (semMovimento) desenharLogo(svg);
    else interromperLogo = animarLogo(svg, { duracao: 2600 });
  };
  tocarLogo();
  // A cada repetição a tela troca entre escuro e claro (só esta tela; o tema
  // do app continua o mesmo).
  let tema = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
  overlay.dataset.theme = tema;
  if (!semMovimento) {
    setInterval(() => {
      if (!overlay || document.visibilityState !== 'visible') return;
      tema = tema === 'dark' ? 'light' : 'dark';
      overlay.dataset.theme = tema;
      setTimeout(tocarLogo, 700);
    }, 20000);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') tocarLogo();
  });

  const hora = overlay.querySelector('.tela-descanso-hora');
  const data = overlay.querySelector('.tela-descanso-data');
  const atualizar = () => {
    const agora = new Date();
    hora.textContent = formatoHora.format(agora);
    data.textContent = formatoData.format(agora);
  };
  atualizar();
  setInterval(atualizar, 10000);
  requestAnimationFrame(() => overlay?.classList.add('visivel'));
}

export function iniciarTelaDescanso() {
  if (iniciada) return;
  iniciada = true;

  // Ao abrir a página: se ficou parado (mesmo com o navegador fechado) mais
  // que o tempo, sai da conta e vai direto ao login, antes de qualquer valor.
  const ultimaSalva = Number(localStorage.getItem(CHAVE_ATIVIDADE)) || 0;
  const minutos = minutosDescanso();
  if (minutos && ultimaSalva && Date.now() - ultimaSalva >= minutos * 60000) {
    mostrar();
    localStorage.setItem(CHAVE_MOTIVO_SAIDA, JSON.stringify({ minutos, em: Date.now() }));
    signOut().finally(irParaLogin);
    return;
  }
  gravarAtividade();

  EVENTOS.forEach((tipo) => window.addEventListener(tipo, registrarAtividade, { passive: true, capture: true }));
  setInterval(verificar, 2000);
  // Aba em segundo plano: o navegador atrasa os timers (até 1 vez por minuto).
  // Ao voltar para a aba, confere na hora, antes de qualquer valor aparecer.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') verificar();
  });
}
