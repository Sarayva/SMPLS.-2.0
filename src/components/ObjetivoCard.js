import { situacaoDoMes, tetoDoObjetivo } from '../services/objetivoService.js';
import { escapeHTML } from '../services/securityService.js';

const META_SUGERIDA = 70;
const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

// Edição fica fora do HTML: a Visão geral redesenha o painel inteiro a cada
// atualização do Firestore, e o que está sendo digitado não pode se perder.
let edicao = null;

function moeda(valor) {
  return (valor ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function pct(valor) {
  return `${(valor ?? 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
}

function arredondar(valor, casas) {
  const f = 10 ** casas;
  return Math.round(valor * f) / f;
}

function formularioHTML(renda) {
  const semRenda = !(renda > 0);
  return `
    <form class="objetivo-form" id="objetivo-form">
      <div class="objetivo-campos">
        <label>Teto de despesas (R$)
          <input type="number" id="objetivo-valor" min="0" step="0.01" placeholder="0,00" value="${escapeHTML(edicao.valor)}">
        </label>
        <span class="objetivo-troca" aria-hidden="true">⇄</span>
        <label>% da renda
          <input type="number" id="objetivo-pct" min="0" max="1000" step="0.1" placeholder="70" value="${escapeHTML(edicao.percentual)}" ${semRenda ? 'disabled' : ''}>
        </label>
      </div>
      <p class="objetivo-nota">${
        semRenda
          ? 'Sem renda cadastrada: dá pra definir o teto em R$, a porcentagem aparece quando houver renda.'
          : `Renda considerada: ${moeda(renda)}. Fica fixo o campo que você digitar por último.`
      }</p>
      <p class="form-error" id="objetivo-erro"></p>
      <div class="objetivo-acoes">
        <button type="button" class="btn-secondary" id="objetivo-cancelar">Cancelar</button>
        <button type="submit" class="btn-primary">Salvar meta</button>
      </div>
    </form>
  `;
}

function barraHTML(despesas, renda, teto, estado) {
  // Escala da barra: a renda (100%), ou mais se as despesas passarem dela.
  const base = renda > 0 ? renda : teto.valor;
  const escala = Math.max(base, despesas, teto.valor) || 1;
  const larguraUso = Math.min((despesas / escala) * 100, 100);
  const posicaoMeta = Math.min((teto.valor / escala) * 100, 100);
  return `
    <div class="objetivo-barra" role="img" aria-label="Despesas em relação à meta">
      <div class="objetivo-barra-uso ${estado}" style="width:${larguraUso}%"></div>
      <div class="objetivo-barra-meta" style="left:${posicaoMeta}%"><span>Meta</span></div>
    </div>
  `;
}

function historicoHTML(historico, renda, teto) {
  return `
    <div class="objetivo-historico">
      ${historico
        .map(({ mes, despesas }) => {
          const s = situacaoDoMes(despesas, teto);
          const [ano, m] = mes.split('-');
          const valor = renda > 0 ? pct((despesas / renda) * 100) : moeda(despesas);
          const icone = s.estado === 'acima' ? '✗' : '✓';
          return `
            <div class="objetivo-historico-item ${s.estado}" title="${escapeHTML(moeda(despesas))}">
              <span class="objetivo-historico-mes">${MESES_CURTOS[Number(m) - 1]}/${ano.slice(2)}</span>
              <span class="objetivo-historico-valor">${valor}</span>
              <span class="objetivo-historico-icone">${icone}</span>
            </div>
          `;
        })
        .join('')}
    </div>
  `;
}

export function objetivoCardHTML({ objetivo, renda, despesas, historico, nomeMes }) {
  const cabecalho = (botao) => `
    <div class="painel-card-cabecalho">
      <span class="painel-card-titulo">Objetivo — comprometimento da renda · ${escapeHTML(nomeMes)}</span>
      ${botao ? '<button type="button" class="objetivo-editar" id="objetivo-editar">Editar meta</button>' : ''}
    </div>
  `;

  if (edicao) return `${cabecalho(false)}${formularioHTML(renda)}`;

  if (!objetivo) {
    return `
      ${cabecalho(false)}
      <p class="objetivo-vazio">Defina quanto da sua renda pode ir para despesas — em R$ ou em % — e acompanhe mês a mês se está dentro.</p>
      <button type="button" class="btn-primary objetivo-definir" id="objetivo-editar">Definir meta</button>
    `;
  }

  const teto = tetoDoObjetivo(objetivo, renda);
  if (teto.valor == null) {
    return `
      ${cabecalho(true)}
      <p class="objetivo-vazio">Sua meta é ${pct(teto.percentual)} da renda, mas não há renda cadastrada. <a href="renda.html">Cadastre sua renda</a> para acompanhar.</p>
    `;
  }

  const { folga, estado } = situacaoDoMes(despesas, teto);
  const temRenda = renda > 0;
  const usoPct = temRenda ? (despesas / renda) * 100 : null;
  const pctDe = (valor) => (temRenda ? ` (${pct((Math.abs(valor) / renda) * 100)} da renda)` : '');
  const frase =
    folga >= 0
      ? `Você ainda pode comprometer <strong>${moeda(folga)}</strong>${pctDe(folga)}.`
      : `Passou <strong>${moeda(-folga)}</strong>${pctDe(folga)} da meta.`;

  return `
    ${cabecalho(true)}
    <div class="objetivo-resumo">
      <span class="objetivo-principal ${estado}">${temRenda ? pct(usoPct) : moeda(despesas)}</span>
      <span class="objetivo-legenda">${temRenda ? 'da renda comprometida' : 'em despesas (sem renda cadastrada)'}</span>
    </div>
    <p class="objetivo-detalhe">
      Comprometido: <strong>${moeda(despesas)}</strong>${temRenda ? ` (${pct(usoPct)})` : ''}
      de <strong>${moeda(teto.valor)}</strong>${teto.percentual != null ? ` (${pct(teto.percentual)})` : ''}
    </p>
    ${barraHTML(despesas, renda, teto, estado)}
    <p class="objetivo-frase ${estado}">${frase}</p>
    <p class="objetivo-nota">Meta fixa em ${objetivo.modo === 'valor' ? 'R$' : '%'}${
      temRenda ? ` · renda de ${moeda(renda)}` : ''
    }</p>
    ${historico.length ? historicoHTML(historico, renda, teto) : ''}
  `;
}

export function ligarObjetivoCard({ objetivo, renda, salvar, redesenhar }) {
  const botaoEditar = document.getElementById('objetivo-editar');
  if (botaoEditar) {
    botaoEditar.onclick = () => {
      const teto = tetoDoObjetivo(objetivo, renda);
      const percentual = teto?.percentual ?? (objetivo ? null : META_SUGERIDA);
      const valor = teto?.valor ?? (renda > 0 && percentual != null ? (renda * percentual) / 100 : null);
      edicao = {
        modo: objetivo?.modo || 'percentual',
        valor: valor != null ? String(arredondar(valor, 2)) : '',
        percentual: percentual != null ? String(arredondar(percentual, 1)) : '',
      };
      redesenhar();
      document.getElementById(edicao.modo === 'valor' ? 'objetivo-valor' : 'objetivo-pct')?.focus();
    };
  }

  const form = document.getElementById('objetivo-form');
  if (!form) return;
  const campoValor = document.getElementById('objetivo-valor');
  const campoPct = document.getElementById('objetivo-pct');
  const erro = document.getElementById('objetivo-erro');

  campoValor.addEventListener('input', () => {
    edicao.modo = 'valor';
    edicao.valor = campoValor.value;
    const valor = Number(campoValor.value);
    if (renda > 0 && campoValor.value !== '' && Number.isFinite(valor)) {
      edicao.percentual = String(arredondar((valor / renda) * 100, 1));
      campoPct.value = edicao.percentual;
    }
  });
  campoPct.addEventListener('input', () => {
    edicao.modo = 'percentual';
    edicao.percentual = campoPct.value;
    const percentual = Number(campoPct.value);
    if (renda > 0 && campoPct.value !== '' && Number.isFinite(percentual)) {
      edicao.valor = String(arredondar((renda * percentual) / 100, 2));
      campoValor.value = edicao.valor;
    }
  });

  document.getElementById('objetivo-cancelar').onclick = () => {
    edicao = null;
    redesenhar();
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const modo = renda > 0 ? edicao.modo : 'valor';
    const numero = Number(modo === 'valor' ? edicao.valor : edicao.percentual);
    const vazio = (modo === 'valor' ? edicao.valor : edicao.percentual) === '';
    if (vazio || !Number.isFinite(numero) || numero <= 0) {
      erro.textContent = modo === 'valor' ? 'Informe um teto em R$ maior que zero.' : 'Informe uma porcentagem maior que zero.';
      erro.classList.add('visible');
      return;
    }
    const botao = form.querySelector('button[type="submit"]');
    botao.disabled = true;
    botao.textContent = 'Salvando...';
    try {
      await salvar({
        modo,
        valor: modo === 'valor' ? arredondar(numero, 2) : null,
        percentual: modo === 'percentual' ? arredondar(numero, 1) : null,
      });
      edicao = null;
      redesenhar();
    } catch (err) {
      console.error(err);
      erro.textContent = 'Não foi possível salvar a meta. Tente novamente.';
      erro.classList.add('visible');
      botao.disabled = false;
      botao.textContent = 'Salvar meta';
    }
  });
}
