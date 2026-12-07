import { escapeHTML } from '../services/securityService.js';

function formatarMoeda(valor) {
  return (valor ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

// Ordem dos lançamentos dentro de cada mês; a escolha fica salva no navegador.
const CHAVE_ORDEM = 'smpls_ordem_detalhe_categoria';
const ORDENS = {
  'valor-desc': { rotulo: 'Maior valor', comparar: (a, b) => b.valor - a.valor },
  'valor-asc': { rotulo: 'Menor valor', comparar: (a, b) => a.valor - b.valor },
  nome: {
    rotulo: 'Nome (A–Z)',
    comparar: (a, b) => (a.nome || '').localeCompare(b.nome || '', 'pt-BR') || b.valor - a.valor,
  },
};

const ORIGENS = ['Conta fixa', 'Conta fixa (cartão)', 'Cartão', 'Cartão (previsto)', 'Débito', 'Pix'];

function lerOrdemSalva() {
  try {
    const salva = localStorage.getItem(CHAVE_ORDEM);
    return ORDENS[salva] ? salva : 'valor-desc';
  } catch {
    return 'valor-desc';
  }
}

function salvarOrdem(ordem) {
  try {
    localStorage.setItem(CHAVE_ORDEM, ordem);
  } catch {
    // Sem localStorage (modo privado etc.): vale só pra esta abertura.
  }
}

const NOMES_MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

function rotuloMes(mes) {
  const [ano, m] = (mes || '').split('-');
  const nome = NOMES_MESES[Number(m) - 1];
  return nome && ano ? `${nome}/${ano}` : mes || 'Sem mês';
}

function normalizar(texto) {
  return (texto || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function abrirModalDetalheCategoria(categoriaInicial, itensIniciais, totalInicial, opcoes = {}) {
  fecharModal();
  const { categoriasConhecidas = [], onSalvar = null } = opcoes;

  let itens = [...itensIniciais];
  let total = totalInicial;
  let ordem = lerOrdemSalva();
  // Filtros sempre começam limpos a cada abertura.
  const filtro = { busca: '', origensDesligadas: new Set(), de: '', ate: '' };
  const mesesRecolhidos = new Set();

  // Todas as origens possíveis aparecem sempre, mesmo zeradas, pra deixar
  // claro o que não tem nessa categoria. Alguma fora da lista vai pro fim.
  const extras = [...new Set(itens.map((i) => i.origem).filter((o) => o && !ORIGENS.includes(o)))];
  const origens = [...ORIGENS, ...extras];
  const meses = [...new Set(itens.map((i) => i.mes).filter(Boolean))].sort();
  const opcoesMes = (vazio) =>
    `<option value="">${vazio}</option>` + meses.map((m) => `<option value="${escapeHTML(m)}">${escapeHTML(rotuloMes(m))}</option>`).join('');

  const overlay = document.createElement('div');
  overlay.id = 'modal-overlay';
  overlay.className = 'modal-overlay painel-lateral-overlay';
  overlay.innerHTML = `
    <aside class="painel-lateral" role="dialog" aria-modal="true" aria-label="${escapeHTML(categoriaInicial)}">
      <div class="modal-header">
        <h2>${escapeHTML(categoriaInicial)}</h2>
        <button id="btn-fechar-modal" class="icon-btn" type="button">&times;</button>
      </div>
      <div class="detalhe-categoria-topo">
        <div>
          <p class="detalhe-categoria-total" id="detalhe-categoria-total"></p>
          <p class="detalhe-categoria-filtrado" id="detalhe-categoria-filtrado" hidden></p>
        </div>
        <label class="detalhe-categoria-ordem">
          <span>Ordenar por</span>
          <select id="detalhe-categoria-ordem">
            ${Object.entries(ORDENS)
              .map(([valor, { rotulo }]) => `<option value="${valor}">${rotulo}</option>`)
              .join('')}
          </select>
        </label>
      </div>
      <div class="detalhe-filtros">
        <input type="search" id="filtro-busca" placeholder="Buscar pelo nome" autocomplete="off">
        <div class="detalhe-filtro-origens">${origens
          .map(
            (o) =>
              `<button type="button" class="filtro-chip ativo" data-origem="${escapeHTML(o)}" aria-pressed="true">${escapeHTML(o)} <span class="filtro-chip-qtd"></span></button>`
          )
          .join('')}</div>
        ${
          meses.length > 1
            ? `<div class="detalhe-filtro-periodo">
                <label>De <select id="filtro-de">${opcoesMes('Início')}</select></label>
                <label>Até <select id="filtro-ate">${opcoesMes('Fim')}</select></label>
              </div>`
            : ''
        }
        <button type="button" id="filtro-limpar" class="detalhe-filtro-limpar" hidden>Limpar filtros</button>
      </div>
      <datalist id="lista-categorias-detalhe">
        ${categoriasConhecidas.map((c) => `<option value="${escapeHTML(c)}">`).join('')}
      </datalist>
      <div class="detalhe-categoria-lista" id="detalhe-categoria-lista"></div>
    </aside>
  `;
  document.body.appendChild(overlay);
  document.addEventListener('keydown', fecharAoEsc);
  requestAnimationFrame(() => overlay.classList.add('aberto'));

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) fecharModal();
  });
  document.getElementById('btn-fechar-modal').onclick = fecharModal;

  const seletorOrdem = document.getElementById('detalhe-categoria-ordem');
  seletorOrdem.value = ordem;
  seletorOrdem.onchange = () => {
    ordem = seletorOrdem.value;
    salvarOrdem(ordem);
    renderLista();
  };

  const campoBusca = document.getElementById('filtro-busca');
  campoBusca.addEventListener('input', () => {
    filtro.busca = campoBusca.value;
    renderLista();
  });
  overlay.querySelectorAll('.filtro-chip').forEach((chip) => {
    chip.onclick = () => {
      const origem = chip.dataset.origem;
      if (filtro.origensDesligadas.has(origem)) filtro.origensDesligadas.delete(origem);
      else filtro.origensDesligadas.add(origem);
      const ligado = !filtro.origensDesligadas.has(origem);
      chip.classList.toggle('ativo', ligado);
      chip.setAttribute('aria-pressed', String(ligado));
      renderLista();
    };
  });
  const seletorDe = document.getElementById('filtro-de');
  const seletorAte = document.getElementById('filtro-ate');
  if (seletorDe) {
    seletorDe.onchange = () => {
      filtro.de = seletorDe.value;
      renderLista();
    };
    seletorAte.onchange = () => {
      filtro.ate = seletorAte.value;
      renderLista();
    };
  }
  document.getElementById('filtro-limpar').onclick = () => {
    filtro.busca = '';
    filtro.origensDesligadas.clear();
    filtro.de = '';
    filtro.ate = '';
    campoBusca.value = '';
    if (seletorDe) seletorDe.value = seletorAte.value = '';
    overlay.querySelectorAll('.filtro-chip').forEach((chip) => {
      chip.classList.add('ativo');
      chip.setAttribute('aria-pressed', 'true');
    });
    renderLista();
  };

  function filtroAtivo() {
    return Boolean(filtro.busca.trim() || filtro.origensDesligadas.size || filtro.de || filtro.ate);
  }

  function passaNoFiltro(item, ignorarOrigem = false) {
    const busca = normalizar(filtro.busca.trim());
    if (busca && !normalizar(item.nome).includes(busca)) return false;
    if (!ignorarOrigem && filtro.origensDesligadas.has(item.origem)) return false;
    // "De" depois de "Até": vale como intervalo invertido, sem lista vazia.
    const [de, ate] = filtro.de && filtro.ate && filtro.de > filtro.ate ? [filtro.ate, filtro.de] : [filtro.de, filtro.ate];
    if (de && (item.mes || '') < de) return false;
    if (ate && (item.mes || '') > ate) return false;
    return true;
  }

  function renderItem(item, i) {
    // Encargos (juros, multa, IOF...) não têm descrição de compra reaproveitável
    // pra virar uma regra de categorização — a categoria fica fixa.
    const categoriaHTML =
      item.tipo === 'encargo'
        ? `<span class="detalhe-categoria-fixa">${escapeHTML(item.categoria)}</span>`
        : `<button class="detalhe-categoria-editar" data-idx="${i}" type="button">${escapeHTML(item.categoria)}</button>`;
    return `
      <div class="detalhe-categoria-item">
        <div>
          <span class="detalhe-categoria-nome">${escapeHTML(item.nome)}</span>
          <span class="detalhe-categoria-origem">${escapeHTML(item.origem)} · ${categoriaHTML}</span>
        </div>
        <span class="detalhe-categoria-valor">${formatarMoeda(item.valor)}</span>
      </div>
    `;
  }

  function renderLista() {
    const totalEl = document.getElementById('detalhe-categoria-total');
    const filtradoEl = document.getElementById('detalhe-categoria-filtrado');
    const listaEl = document.getElementById('detalhe-categoria-lista');
    if (!totalEl || !listaEl) return;

    // Guarda o índice original: é por ele que a edição de categoria acha o item.
    const entradas = itens.map((item, i) => ({ item, i })).filter(({ item }) => passaNoFiltro(item));
    const somaDe = (lista) => lista.reduce((s, x) => s + x.item.valor, 0);
    const ativo = filtroAtivo();

    totalEl.textContent = formatarMoeda(ativo ? somaDe(entradas) : total);
    filtradoEl.hidden = !ativo;
    filtradoEl.textContent = `Filtrado: ${entradas.length} ${entradas.length === 1 ? 'lançamento' : 'lançamentos'}`;
    document.getElementById('filtro-limpar').hidden = !ativo;

    // Quantidade por origem segue a busca e o período, não o próprio botão.
    const qtdPorOrigem = {};
    itens.filter((item) => passaNoFiltro(item, true)).forEach((item) => (qtdPorOrigem[item.origem] = (qtdPorOrigem[item.origem] || 0) + 1));
    overlay.querySelectorAll('.filtro-chip').forEach((chip) => {
      const qtd = qtdPorOrigem[chip.dataset.origem] || 0;
      chip.querySelector('.filtro-chip-qtd').textContent = `(${qtd})`;
      chip.classList.toggle('vazio', qtd === 0);
    });

    if (entradas.length === 0) {
      listaEl.innerHTML = `<p class="vazio">${itens.length ? 'Nenhum lançamento com esses filtros.' : 'Nenhum lançamento encontrado.'}</p>`;
      return;
    }

    const comparar = ORDENS[ordem].comparar;
    const porMes = {};
    entradas.forEach((x) => (porMes[x.item.mes || ''] ??= []).push(x));
    listaEl.innerHTML = Object.entries(porMes)
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([mes, lista]) => {
        const recolhido = mesesRecolhidos.has(mes);
        return `
          <section class="detalhe-mes">
            <button type="button" class="detalhe-mes-cabecalho" data-mes="${escapeHTML(mes)}" aria-expanded="${!recolhido}">
              <span class="detalhe-mes-seta">${recolhido ? '▸' : '▾'}</span>
              <span class="detalhe-mes-nome">${escapeHTML(rotuloMes(mes))}</span>
              <span class="detalhe-mes-qtd">${lista.length}</span>
              <span class="detalhe-mes-subtotal">${formatarMoeda(somaDe(lista))}</span>
            </button>
            ${recolhido ? '' : lista.sort((a, b) => comparar(a.item, b.item)).map(({ item, i }) => renderItem(item, i)).join('')}
          </section>
        `;
      })
      .join('');

    listaEl.querySelectorAll('.detalhe-mes-cabecalho').forEach((btn) => {
      btn.onclick = () => {
        const mes = btn.dataset.mes;
        if (mesesRecolhidos.has(mes)) mesesRecolhidos.delete(mes);
        else mesesRecolhidos.add(mes);
        renderLista();
      };
    });
    listaEl.querySelectorAll('.detalhe-categoria-editar').forEach((btn) => {
      btn.onclick = () => editarCategoriaDoItem(btn, itens[Number(btn.dataset.idx)]);
    });
  }

  function editarCategoriaDoItem(botao, item) {
    if (!onSalvar) return;

    const campo = document.createElement('input');
    campo.type = 'text';
    campo.setAttribute('list', 'lista-categorias-detalhe');
    campo.value = item.categoria;
    campo.className = 'campo-categoria-inline';
    botao.replaceWith(campo);
    campo.focus();
    campo.select();

    let resolvido = false;
    async function salvar() {
      if (resolvido) return;
      resolvido = true;
      const nova = campo.value.trim();
      if (nova && nova !== item.categoria) {
        try {
          await onSalvar(item, nova);
        } catch (err) {
          console.error('Falha ao salvar categoria:', err);
          alert('Não foi possível salvar essa categoria. Tente de novo.');
          renderLista();
          return;
        }
        // Categoria vale por descrição da compra, não só por este lançamento
        // — tira da lista todos os outros que são a mesma compra também.
        const tiposPorDescricao = ['transacao', 'lancamento'];
        const mesmaCompra = (i) =>
          tiposPorDescricao.includes(item.tipo) &&
          tiposPorDescricao.includes(i.tipo) &&
          i.nome.trim().toLowerCase() === item.nome.trim().toLowerCase();
        itens = itens.filter((i) => i !== item && !mesmaCompra(i));
        total = itens.reduce((soma, i) => soma + i.valor, 0);
        renderLista();
      } else {
        renderLista();
      }
    }

    campo.addEventListener('blur', salvar);
    campo.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') campo.blur();
      if (e.key === 'Escape') {
        e.stopPropagation();
        resolvido = true;
        renderLista();
      }
    });
  }

  renderLista();
}

function fecharAoEsc(e) {
  if (e.key === 'Escape') fecharModal();
}

function fecharModal() {
  document.getElementById('modal-overlay')?.remove();
  document.removeEventListener('keydown', fecharAoEsc);
}
