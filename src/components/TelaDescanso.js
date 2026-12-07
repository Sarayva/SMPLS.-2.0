import { confirmarSenha, signOut, usuarioAtual } from '../firebase/auth.js';
import { escapeHTML } from '../services/securityService.js';
import { animarLogo, desenharLogo } from './LogoAnimado.js';

// Tela de descanso e bloqueio.
// - Descanso: depois de alguns minutos sem mexer, cobre tudo com o logo, a
//   hora e a data — nenhum valor fica à vista. Só um clique (ou toque) volta:
//   mexer o mouse sem querer não tira o descanso.
// - Bloqueio: parado por mais tempo, o clique passa a pedir a senha da conta.
//   O bloqueio vale para todas as abas e continua ao recarregar a página ou
//   reabrir o navegador, até a senha ser digitada (ou sair da conta).
// - Desconectar: parado por muito mais tempo, sai da conta de verdade e
//   volta para o login, avisando o motivo.
// A atividade é compartilhada entre as abas: mexer numa conta como atividade
// em todas. Os tempos ficam neste navegador (Perfil > Segurança).

const CHAVE_DESCANSO = 'smpls_descanso_min';
const CHAVE_BLOQUEIO_MIN = 'smpls_bloqueio_min';
const CHAVE_ATIVIDADE = 'smpls_ultima_atividade';
const CHAVE_BLOQUEADO = 'smpls_bloqueado';
const CHAVE_DESCONECTAR_MIN = 'smpls_desconectar_min';
export const CHAVE_MOTIVO_SAIDA = 'smpls_motivo_saida';
export const DESCANSO_PADRAO_MIN = 5;
export const BLOQUEIO_PADRAO_MIN = 15;
export const DESCONECTAR_PADRAO_MIN = 60;
const EVENTOS = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'];

let ultimaAtividade = Date.now();
let ultimaGravacao = 0;
let overlay = null;
let bloqueada = false;
let mostradaEm = 0;
let pararTela = null;
let iniciada = false;

function lerMinutos(chave, padrao) {
  const salvo = localStorage.getItem(chave);
  const n = salvo == null ? padrao : Number(salvo);
  return Number.isFinite(n) && n >= 0 ? n : padrao;
}

export const minutosDescanso = () => lerMinutos(CHAVE_DESCANSO, DESCANSO_PADRAO_MIN);
export const minutosBloqueio = () => lerMinutos(CHAVE_BLOQUEIO_MIN, BLOQUEIO_PADRAO_MIN);
export const definirMinutosDescanso = (minutos) => localStorage.setItem(CHAVE_DESCANSO, String(minutos));
export const definirMinutosBloqueio = (minutos) => localStorage.setItem(CHAVE_BLOQUEIO_MIN, String(minutos));
export const minutosDesconectar = () => lerMinutos(CHAVE_DESCONECTAR_MIN, DESCONECTAR_PADRAO_MIN);
export const definirMinutosDesconectar = (minutos) => localStorage.setItem(CHAVE_DESCONECTAR_MIN, String(minutos));

export function textoDuracao(minutos) {
  if (minutos < 60) return `${minutos} min`;
  const horas = minutos / 60;
  return `${String(horas).replace('.', ',')} ${horas === 1 ? 'hora' : 'horas'}`;
}

let desconectando = false;
async function desconectar() {
  if (desconectando) return;
  desconectando = true;
  // Cobre a tela enquanto sai, pra nenhum valor aparecer no caminho.
  mostrar();
  localStorage.removeItem(CHAVE_BLOQUEADO);
  localStorage.setItem(CHAVE_MOTIVO_SAIDA, JSON.stringify({ minutos: minutosDesconectar(), em: Date.now() }));
  try {
    await signOut();
  } finally {
    window.location.href = 'login.html';
  }
}

const estaBloqueado = () => localStorage.getItem(CHAVE_BLOQUEADO) === '1';

// Chamado no login: senha acabou de ser digitada, começa tudo do zero.
export function reiniciarSessao() {
  localStorage.removeItem(CHAVE_BLOQUEADO);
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
    if (e?.type !== 'pointerdown' || Date.now() - mostradaEm < 700) return;
    if (!bloqueada) esconder();
    else if (!e.target.closest('.tela-bloqueio')) abrirFormularioSenha();
    return;
  }
  ultimaAtividade = Date.now();
  if (ultimaAtividade - ultimaGravacao > 5000) gravarAtividade();
}

function atividadeMaisRecente() {
  const outraAba = Number(localStorage.getItem(CHAVE_ATIVIDADE)) || 0;
  return Math.max(ultimaAtividade, outraAba);
}

function bloquear() {
  localStorage.setItem(CHAVE_BLOQUEADO, '1');
  mostrar();
  if (bloqueada) return;
  bloqueada = true;
  overlay.classList.add('bloqueada');
  overlay.querySelector('.tela-descanso-dica').textContent = 'Bloqueado · clique para desbloquear';
}

function verificar() {
  const parado = Date.now() - atividadeMaisRecente();
  const limiteSaida = minutosDesconectar();
  if (limiteSaida && parado >= limiteSaida * 60000) {
    desconectar();
    return;
  }
  if (estaBloqueado()) {
    bloquear();
    return;
  }
  const bloqueio = minutosBloqueio();
  if (bloqueio && parado >= bloqueio * 60000) {
    bloquear();
    return;
  }
  const descanso = minutosDescanso();
  if (!overlay && descanso && parado >= descanso * 60000) mostrar();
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
      <form class="tela-bloqueio" hidden autocomplete="on">
        <p class="tela-bloqueio-titulo">Digite sua senha para continuar</p>
        <p class="tela-bloqueio-conta"></p>
        <input type="password" class="tela-bloqueio-senha" autocomplete="current-password" placeholder="Senha" aria-label="Senha" required>
        <p class="tela-bloqueio-erro" role="alert"></p>
        <button type="submit" class="btn-primary">Desbloquear</button>
        <button type="button" class="tela-bloqueio-sair">Sair da conta</button>
      </form>
    </div>
    <p class="tela-descanso-dica">Clique para voltar</p>
  `;
  document.body.appendChild(overlay);
  document.documentElement.classList.add('em-descanso');
  ligarFormularioSenha();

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
  // do app continua o mesmo). Parado enquanto a senha está sendo digitada.
  let tema = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
  overlay.dataset.theme = tema;
  const repetir = semMovimento
    ? 0
    : setInterval(() => {
        if (!overlay || document.visibilityState !== 'visible') return;
        if (!overlay.querySelector('.tela-bloqueio').hidden) return;
        tema = tema === 'dark' ? 'light' : 'dark';
        overlay.dataset.theme = tema;
        setTimeout(tocarLogo, 700);
      }, 20000);
  const aoVoltarParaAba = () => {
    if (document.visibilityState === 'visible') tocarLogo();
  };
  document.addEventListener('visibilitychange', aoVoltarParaAba);

  const hora = overlay.querySelector('.tela-descanso-hora');
  const data = overlay.querySelector('.tela-descanso-data');
  const atualizar = () => {
    const agora = new Date();
    hora.textContent = formatoHora.format(agora);
    data.textContent = formatoData.format(agora);
  };
  atualizar();
  const relogio = setInterval(atualizar, 10000);
  pararTela = () => {
    clearInterval(relogio);
    clearInterval(repetir);
    interromperLogo?.();
    document.removeEventListener('visibilitychange', aoVoltarParaAba);
  };
  requestAnimationFrame(() => overlay?.classList.add('visivel'));
}

async function abrirFormularioSenha() {
  const form = overlay?.querySelector('.tela-bloqueio');
  if (!form || !form.hidden) return;
  form.hidden = false;
  overlay.classList.add('pedindo-senha');
  overlay.querySelector('.tela-descanso-dica').textContent = '';
  form.querySelector('.tela-bloqueio-senha').focus();
  const usuario = await usuarioAtual();
  const conta = form.querySelector('.tela-bloqueio-conta');
  if (conta) conta.innerHTML = usuario?.email ? escapeHTML(usuario.email) : '';
}

function ligarFormularioSenha() {
  const form = overlay.querySelector('.tela-bloqueio');
  const campo = form.querySelector('.tela-bloqueio-senha');
  const erro = form.querySelector('.tela-bloqueio-erro');
  const botao = form.querySelector('button[type="submit"]');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    erro.textContent = '';
    botao.disabled = true;
    botao.textContent = 'Conferindo...';
    try {
      await confirmarSenha(campo.value);
      localStorage.removeItem(CHAVE_BLOQUEADO);
      esconder();
    } catch (err) {
      const codigo = err?.code || '';
      erro.textContent =
        codigo === 'auth/too-many-requests'
          ? 'Muitas tentativas. Espere um pouco e tente de novo.'
          : codigo === 'auth/network-request-failed'
            ? 'Sem conexão. Confira a internet e tente de novo.'
            : codigo === 'sem-usuario'
              ? 'Sua sessão terminou. Saia e entre de novo.'
              : 'Senha incorreta.';
      campo.value = '';
      campo.focus();
      botao.disabled = false;
      botao.textContent = 'Desbloquear';
    }
  });

  form.querySelector('.tela-bloqueio-sair').onclick = async () => {
    localStorage.removeItem(CHAVE_BLOQUEADO);
    await signOut();
    window.location.href = 'login.html';
  };
}

function esconder() {
  if (!overlay) return;
  pararTela?.();
  overlay.remove();
  overlay = null;
  bloqueada = false;
  document.documentElement.classList.remove('em-descanso');
  ultimaAtividade = Date.now();
  gravarAtividade();
}

export function iniciarTelaDescanso() {
  if (iniciada) return;
  iniciada = true;

  // Ao abrir a página: se o tempo parado (desde a última atividade em
  // qualquer aba, mesmo com o navegador fechado) passou do bloqueio, já
  // abre bloqueado, antes de qualquer valor aparecer.
  const ultimaSalva = Number(localStorage.getItem(CHAVE_ATIVIDADE)) || 0;
  const bloqueio = minutosBloqueio();
  const limiteSaida = minutosDesconectar();
  if (limiteSaida && ultimaSalva && Date.now() - ultimaSalva >= limiteSaida * 60000) {
    desconectar();
    return;
  }
  if (estaBloqueado() || (bloqueio && ultimaSalva && Date.now() - ultimaSalva >= bloqueio * 60000)) {
    bloquear();
  } else {
    gravarAtividade();
  }

  EVENTOS.forEach((tipo) => window.addEventListener(tipo, registrarAtividade, { passive: true, capture: true }));
  setInterval(verificar, 2000);
  // Aba em segundo plano: o navegador atrasa os timers (até 1 vez por minuto).
  // Ao voltar para a aba, confere na hora, antes de qualquer valor aparecer.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') verificar();
  });
  // Desbloqueou em outra aba: libera esta também.
  window.addEventListener('storage', (e) => {
    if (e.key === CHAVE_BLOQUEADO && e.newValue !== '1' && bloqueada) esconder();
    else if (e.key === CHAVE_BLOQUEADO && e.newValue === '1') bloquear();
  });
}
