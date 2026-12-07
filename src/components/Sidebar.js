import { signOut } from '../firebase/auth.js';
import { avatarHTML } from '../services/avatarService.js';
import { alternarValoresOcultos, iniciarOcultarValores, valoresOcultos } from './OcultarValores.js';
import { iniciarTelaDescanso } from './TelaDescanso.js';
import { icones } from '../services/icones.js';
import { getTheme, toggleTheme } from '../services/themeService.js';

// Já na carga do módulo, pra nenhum valor aparecer antes de borrar.
document.documentElement.toggleAttribute('data-ocultar-valores', valoresOcultos());

const botaoOcultarHTML = (ocultos) =>
  ocultos ? `${icones.olhoFechado}<span>Mostrar valores</span>` : `${icones.olho}<span>Esconder valores</span>`;

const ITENS_NAV = [
  { pagina: 'geral', href: 'index.html', icone: 'home', label: 'Visão geral' },
  { pagina: 'contas', href: 'contas.html', icone: 'resumo', label: 'Contas fixas' },
  { pagina: 'fatura', href: 'fatura.html', icone: 'fatura', label: 'Importar fatura' },
  { pagina: 'parcelamentos', href: 'parcelamentos.html', icone: 'parcelamentos', label: 'Parcelamentos' },
  { pagina: 'renda', href: 'renda.html', icone: 'renda', label: 'Renda' },
  { pagina: 'planejamento', href: 'planejamento.html', icone: 'planejamento', label: 'Planejamento' },
];

export function sidebarHTML(paginaAtiva, extraHTML = '') {
  const nav = ITENS_NAV.map(
    (item) => `
      <a href="${item.href}" class="painel-nav-item ${item.pagina === paginaAtiva ? 'ativo' : ''}">
        ${icones[item.icone]}<span>${item.label}</span>
      </a>
    `
  ).join('');

  return `
    <aside class="painel-sidebar">
      <div class="painel-marca">
        <span class="painel-marca-nome">SMPLS.</span>
        <span class="painel-marca-tag">Gestão financeira</span>
      </div>

      <nav class="painel-nav">${nav}</nav>

      ${extraHTML}

      <div class="painel-sidebar-rodape">
        <a href="perfil.html" class="painel-perfil-link" id="perfil-link">
          ${avatarHTML('', 34)}
          <span id="perfil-nome">Definir apelido</span>
        </a>
        <button id="btn-ocultar-valores" class="painel-nav-item" type="button" aria-pressed="${valoresOcultos()}">${botaoOcultarHTML(valoresOcultos())}</button>
        <button id="btn-theme" class="painel-nav-item" type="button">${getTheme() === 'dark' ? icones.sol : icones.lua}<span>Mudar tema</span></button>
        <button id="btn-sair" class="painel-nav-item" type="button">${icones.sair}<span>Sair</span></button>
        <span class="painel-versao" title="Versão do app no ar">v${__APP_VERSAO__} · ${__APP_DATA_BUILD__} · ${__APP_COMMIT__}</span>
      </div>
    </aside>
  `;
}

export function ligarSidebar() {
  iniciarOcultarValores();
  iniciarTelaDescanso();
  const btnOcultar = document.getElementById('btn-ocultar-valores');
  const desenharOcultar = () => {
    btnOcultar.innerHTML = botaoOcultarHTML(valoresOcultos());
    btnOcultar.setAttribute('aria-pressed', String(valoresOcultos()));
  };
  btnOcultar.onclick = () => {
    alternarValoresOcultos();
    desenharOcultar();
  };
  document.addEventListener('smpls:valores-ocultos', desenharOcultar);

  document.getElementById('btn-theme').onclick = (e) => {
    const novoTema = toggleTheme();
    e.currentTarget.innerHTML = (novoTema === 'dark' ? icones.sol : icones.lua) + '<span>Mudar tema</span>';
  };

  document.getElementById('btn-sair').onclick = () => signOut();
}

export function atualizarPerfilSidebar(nome) {
  const linkEl = document.getElementById('perfil-link');
  const nomeEl = document.getElementById('perfil-nome');
  if (!linkEl || !nomeEl) return;

  linkEl.querySelector('.avatar-circulo')?.replaceWith(
    document.createRange().createContextualFragment(avatarHTML(nome, 34))
  );
  nomeEl.textContent = nome || 'Definir apelido';
}
