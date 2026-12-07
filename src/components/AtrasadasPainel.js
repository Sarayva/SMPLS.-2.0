import { escapeHTML } from '../services/securityService.js';

const NOMES_MESES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

const formatarMoeda = (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const rotuloMes = (mes) => `${NOMES_MESES[Number(mes.slice(5, 7)) - 1]}/${mes.slice(0, 4)}`;

// Painel lateral com as contas vencidas e não pagas de todos os meses.
// Continua aberto enquanto a lista muda: a página chama atualizarPainelAtrasadas
// a cada mudança nas contas, e o item pago some daqui.
let estado = null;

export function abrirPainelAtrasadas(itens, aoPagar) {
  fecharPainel();
  const overlay = document.createElement('div');
  overlay.id = 'modal-overlay';
  overlay.className = 'modal-overlay painel-lateral-overlay';
  overlay.innerHTML = `
    <aside class="painel-lateral" role="dialog" aria-modal="true" aria-label="Contas atrasadas">
      <div class="modal-header">
        <h2>Contas atrasadas</h2>
        <button id="btn-fechar-modal" class="icon-btn" type="button">&times;</button>
      </div>
      <div class="detalhe-categoria-topo">
        <div>
          <p class="detalhe-categoria-total atrasadas-total" id="atrasadas-total"></p>
          <p class="detalhe-categoria-filtrado" id="atrasadas-resumo"></p>
        </div>
      </div>
      <div class="detalhe-categoria-lista" id="atrasadas-lista"></div>
    </aside>
  `;
  document.body.appendChild(overlay);
  requestAnimationFrame(() => overlay.classList.add('aberto'));
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) fecharPainel();
  });
  document.getElementById('btn-fechar-modal').onclick = fecharPainel;
  document.addEventListener('keydown', fecharAoEsc);

  estado = { itens, aoPagar };
  overlay.querySelector('#atrasadas-lista').addEventListener('click', async (e) => {
    const botao = e.target.closest('[data-pagar]');
    if (!botao || !estado) return;
    const item = estado.itens[Number(botao.dataset.pagar)];
    botao.disabled = true;
    try {
      await estado.aoPagar(item.conta, item.mes);
    } finally {
      botao.disabled = false;
    }
  });
  desenhar();
}

export function atualizarPainelAtrasadas(itens) {
  if (!estado || !document.getElementById('atrasadas-lista')) return;
  estado.itens = itens;
  desenhar();
}

function desenhar() {
  const { itens } = estado;
  const total = itens.reduce((s, i) => s + (i.valor ?? 0), 0);
  const aDefinir = itens.filter((i) => i.valor == null).length;
  document.getElementById('atrasadas-total').textContent = formatarMoeda(total);
  document.getElementById('atrasadas-resumo').textContent = itens.length
    ? `${itens.length} ${itens.length === 1 ? 'conta vencida' : 'contas vencidas'}${aDefinir ? ` · ${aDefinir} com valor a definir` : ''}`
    : '';

  const lista = document.getElementById('atrasadas-lista');
  if (!itens.length) {
    lista.innerHTML = '<p class="vazio">Nenhuma conta atrasada. Tudo em dia!</p>';
    return;
  }
  const porMes = {};
  itens.forEach((item, i) => (porMes[item.mes] ??= []).push({ item, i }));
  lista.innerHTML = Object.entries(porMes)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(
      ([mes, grupo]) => `
        <section class="detalhe-mes">
          <div class="detalhe-mes-cabecalho atrasadas-mes">
            <span class="detalhe-mes-nome">${escapeHTML(rotuloMes(mes))}</span>
            <span class="detalhe-mes-qtd">${grupo.length}</span>
            <span class="detalhe-mes-subtotal">${formatarMoeda(grupo.reduce((s, x) => s + (x.item.valor ?? 0), 0))}</span>
          </div>
          ${grupo
            .sort((a, b) => a.item.conta.diaVencimento - b.item.conta.diaVencimento)
            .map(
              ({ item, i }) => `
            <div class="detalhe-categoria-item">
              <div class="detalhe-categoria-info">
                <span class="detalhe-categoria-nome">${escapeHTML(item.conta.nome)}</span>
                <span class="detalhe-categoria-origem">Venceu dia ${Number(item.conta.diaVencimento)} · ${escapeHTML(item.conta.categoria || '')}</span>
              </div>
              <span class="detalhe-categoria-valor">${item.valor == null ? 'A definir' : formatarMoeda(item.valor)}</span>
              <button type="button" class="btn-secondary atrasadas-pagar" data-pagar="${i}">Marcar paga</button>
            </div>`
            )
            .join('')}
        </section>`
    )
    .join('');
}

function fecharAoEsc(e) {
  if (e.key === 'Escape') fecharPainel();
}

function fecharPainel() {
  estado = null;
  document.getElementById('modal-overlay')?.remove();
  document.removeEventListener('keydown', fecharAoEsc);
}
