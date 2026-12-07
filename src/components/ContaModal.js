import { PADRAO_CONTAS, adicionarCategoria } from '../services/categoriasService.js';
import {
  contaEncerrada,
  ehContaCartao,
  encerrarConta,
  erroDeVigencia,
  excluirConta,
  salvarConta,
  temMesFechado,
  valorBase,
  valoresDesdeComMudanca,
} from '../services/contasService.js';
import { formatarMes, mesAtualISO, somarMeses } from '../services/mesUtil.js';
import { escapeHTML } from '../services/securityService.js';

export function abrirModalConta(uid, conta = null, categorias = []) {
  const sugestoesCategoria = categorias.length ? categorias.map((c) => c.nome) : PADRAO_CONTAS;
  const nomesConhecidos = new Set(sugestoesCategoria.map((c) => c.toLowerCase()));
  fecharModal();

  const mesAtual = mesAtualISO();
  const anoAtual = Number(mesAtual.slice(0, 4));
  // Valor e período de conta do cartão vêm da fatura, não se editam aqui.
  const doCartao = ehContaCartao(conta);
  const encerrada = Boolean(conta && contaEncerrada(conta));
  const mesBase = conta?.mesInicio > mesAtual ? conta.mesInicio : mesAtual;
  const valorInicial = conta ? valorBase(conta, mesBase) : null;
  const variavelInicial = Boolean(conta?.valorVariavel);
  const inicioTravado = encerrada || Boolean(conta?.mesInicio && conta.mesInicio < mesAtual);
  const tipoFimInicial = conta?.totalParcelas ? 'parcelas' : conta?.mesFim ? 'mes' : 'sem';
  const preservar = Boolean(conta && temMesFechado(conta));

  const overlay = document.createElement('div');
  overlay.id = 'modal-overlay';
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `
    <div class="elevated-card modal-card">
      <div class="modal-header">
        <h2>${conta ? 'Editar conta' : 'Nova conta fixa'}</h2>
        <button id="btn-fechar-modal" class="icon-btn" type="button">&times;</button>
      </div>
      <form id="form-conta" class="modal-form">
        <label>Nome
          <input type="text" id="campo-nome" placeholder="Ex: Internet Vivo" required value="${conta ? escapeHTML(conta.nome) : ''}">
        </label>
        <label>Categoria
          <input type="text" id="campo-categoria" list="lista-categorias" placeholder="Ex: Internet" required value="${conta ? escapeHTML(conta.categoria) : ''}">
          <datalist id="lista-categorias">
            ${sugestoesCategoria.map((c) => `<option value="${escapeHTML(c)}">`).join('')}
          </datalist>
        </label>
        <label class="checkbox-linha">
          <input type="checkbox" id="campo-variavel" ${variavelInicial ? 'checked' : ''} ${doCartao || encerrada ? 'disabled' : ''}>
          O valor muda todo mês (defino o valor a cada mês, a partir do próximo)
        </label>
        <div class="campo-dupla">
          <label>Valor (R$)
            <input type="number" id="campo-valor" step="0.01" min="0" placeholder="0,00" value="${valorInicial ?? ''}">
          </label>
          <label>Dia de vencimento
            <input type="number" id="campo-dia" min="1" max="31" placeholder="Ex: 10" required value="${conta ? conta.diaVencimento : ''}">
          </label>
        </div>
        ${
          conta && !doCartao && !encerrada
            ? `<label id="linha-desde" hidden>Novo valor vale a partir de
                ${campoMesAno('campo-desde', mesBase, { anoMin: anoAtual, anoMax: anoAtual + 10 })}
              </label>`
            : ''
        }
        ${
          doCartao
            ? ''
            : `<div class="campo-dupla">
          <label>Início
            ${campoMesAno('campo-inicio', conta ? conta.mesInicio || '' : mesAtual, {
              anoMin: anoAtual - 40,
              anoMax: anoAtual + 10,
              vazio: Boolean(conta),
              desativado: inicioTravado,
            })}
          </label>
          <label>Fim
            <select id="campo-tipo-fim" ${encerrada ? 'disabled' : ''}>
              <option value="sem" ${tipoFimInicial === 'sem' ? 'selected' : ''}>Sem fim</option>
              <option value="mes" ${tipoFimInicial === 'mes' ? 'selected' : ''}>Até um mês</option>
              <option value="parcelas" ${tipoFimInicial === 'parcelas' ? 'selected' : ''}>Nº de parcelas</option>
            </select>
          </label>
        </div>
        <label id="linha-mes-fim" hidden>Último mês
          ${campoMesAno('campo-fim', conta?.mesFim || '', { anoMin: anoAtual - 1, anoMax: anoAtual + 50, vazio: true, desativado: encerrada })}
        </label>
        <label id="linha-parcelas" hidden>Quantidade de parcelas
          <input type="number" id="campo-parcelas" min="1" max="600" step="1" placeholder="Ex: 36" value="${conta?.totalParcelas || ''}" ${encerrada ? 'disabled' : ''}>
        </label>
        <p id="resumo-vigencia" class="modal-nota"></p>`
        }
        <label>Observações
          <textarea id="campo-obs" rows="2" placeholder="Opcional">${conta ? escapeHTML(conta.observacoes || '') : ''}</textarea>
        </label>
        <div id="erro-modal" class="form-error"></div>
        <div class="modal-acoes">
          ${conta && !encerrada ? `<button type="button" id="btn-excluir" class="btn-secondary btn-perigo">${preservar ? 'Encerrar' : 'Excluir'}</button>` : '<span></span>'}
          <button type="submit" class="btn-primary">Salvar</button>
        </div>
      </form>
    </div>
  `;
  document.body.appendChild(overlay);
  document.addEventListener('keydown', fecharAoEsc);
  overlay.querySelectorAll('.campo-mes-ano').forEach(ligarCampoMesAno);

  const elErro = document.getElementById('erro-modal');
  function mostrarErro(texto) {
    elErro.textContent = texto;
    elErro.classList.add('visible');
  }

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) fecharModal();
  });
  document.getElementById('btn-fechar-modal').onclick = fecharModal;

  const campoVariavel = document.getElementById('campo-variavel');
  const campoValor = document.getElementById('campo-valor');
  function atualizarCampoValor() {
    const variavel = campoVariavel.checked;
    campoValor.disabled = variavel || doCartao || encerrada;
    campoValor.placeholder = variavel ? 'Definido a cada mês' : '0,00';
    if (variavel) campoValor.value = '';
  }
  const linhaDesde = document.getElementById('linha-desde');
  function valorMudou() {
    if (doCartao || encerrada) return false;
    if (campoVariavel.checked !== variavelInicial) return true;
    return !campoVariavel.checked && Number(campoValor.value) !== valorInicial;
  }
  function aoMudarValor() {
    atualizarCampoValor();
    if (linhaDesde) linhaDesde.hidden = !valorMudou();
  }
  campoVariavel.addEventListener('change', aoMudarValor);
  campoValor.addEventListener('input', aoMudarValor);
  atualizarCampoValor();

  function lerVigencia() {
    const mesInicio = document.getElementById('campo-inicio').value || null;
    const tipo = document.getElementById('campo-tipo-fim').value;
    if (tipo === 'parcelas') {
      const totalParcelas = Number(document.getElementById('campo-parcelas').value);
      const valido = mesInicio && Number.isInteger(totalParcelas) && totalParcelas >= 1 && totalParcelas <= 600;
      if (!valido) return { tipo, mesInicio, mesFim: null, totalParcelas: null, incompleta: true };
      // Encerrada antes da hora: mantém o fim real em vez de recalcular.
      const igual = conta && conta.totalParcelas === totalParcelas && conta.mesInicio === mesInicio && conta.mesFim;
      return { tipo, mesInicio, mesFim: igual ? conta.mesFim : somarMeses(mesInicio, totalParcelas - 1), totalParcelas };
    }
    const mesFim = tipo === 'mes' ? document.getElementById('campo-fim').value || null : null;
    return { tipo, mesInicio, mesFim, totalParcelas: null, incompleta: tipo === 'mes' && !mesFim };
  }

  function atualizarVigencia() {
    const v = lerVigencia();
    document.getElementById('linha-mes-fim').hidden = v.tipo !== 'mes';
    document.getElementById('linha-parcelas').hidden = v.tipo !== 'parcelas';
    const de = v.mesInicio ? `De ${formatarMes(v.mesInicio)}` : 'Sem início definido (vale em todos os meses anteriores)';
    document.getElementById('resumo-vigencia').textContent = v.incompleta
      ? ''
      : `${de} ${v.mesFim ? `até ${formatarMes(v.mesFim)}` : 'em diante'}.`;
  }
  if (!doCartao) {
    ['campo-inicio', 'campo-tipo-fim', 'campo-fim', 'campo-parcelas'].forEach((id) =>
      document.getElementById(id).addEventListener('input', atualizarVigencia)
    );
    atualizarVigencia();
  }

  if (conta && !encerrada) {
    document.getElementById('btn-excluir').onclick = async () => {
      const pergunta = preservar
        ? 'Encerrar esta conta? Ela deixa de valer daqui pra frente; os meses anteriores e o que já foi pago continuam iguais.'
        : 'Excluir esta conta? Ela não tem nenhum mês fechado e será apagada.';
      if (!confirm(pergunta)) return;
      try {
        if (preservar) await encerrarConta(uid, conta);
        else await excluirConta(uid, conta);
        fecharModal();
      } catch (err) {
        console.error(err);
        mostrarErro('Não foi possível concluir. Tente novamente.');
      }
    };
  }

  document.getElementById('form-conta').addEventListener('submit', async (e) => {
    e.preventDefault();
    elErro.classList.remove('visible');

    const valorVariavel = campoVariavel.checked;
    const dados = {
      nome: document.getElementById('campo-nome').value.trim(),
      categoria: document.getElementById('campo-categoria').value.trim(),
      diaVencimento: Number(document.getElementById('campo-dia').value),
      observacoes: document.getElementById('campo-obs').value.trim(),
    };

    if (!dados.nome || !dados.categoria) {
      mostrarErro('Preencha nome e categoria.');
      return;
    }
    const valor = valorVariavel ? null : Number(campoValor.value);
    if (!doCartao && !encerrada && !valorVariavel && (campoValor.value === '' || !Number.isFinite(valor) || valor < 0)) {
      mostrarErro('Valor inválido.');
      return;
    }
    if (!Number.isInteger(dados.diaVencimento) || dados.diaVencimento < 1 || dados.diaVencimento > 31) {
      mostrarErro('Dia de vencimento deve ser entre 1 e 31.');
      return;
    }

    if (!doCartao) {
      const v = lerVigencia();
      if (v.incompleta) {
        mostrarErro(v.tipo === 'mes' ? 'Escolha o último mês.' : 'Informe o início e a quantidade de parcelas (1 a 600).');
        return;
      }
      const erro = erroDeVigencia(conta, v.mesInicio, v.mesFim);
      if (erro) {
        mostrarErro(erro);
        return;
      }
      if (!conta && v.mesInicio < mesAtual) {
        const meses = [];
        for (let m = v.mesInicio; m < mesAtual && (!v.mesFim || m <= v.mesFim); m = somarMeses(m, 1)) meses.push(formatarMes(m));
        const pergunta = `"${dados.nome}" começa em ${formatarMes(v.mesInicio)}, que já fechou. Vai aparecer como atrasada em ${meses.join(', ')} até você marcar como paga, e os totais desses meses passam a incluir esta conta. Depois de salvo, esse início não pode mais mudar.\n\nConfirma?`;
        if (!confirm(pergunta)) return;
      }
      if (conta && !conta.mesInicio && v.mesInicio) {
        const pagos = Object.keys(conta.pagamentos || {}).filter((m) => m < v.mesInicio && conta.pagamentos[m]?.pago).sort();
        const aviso = pagos.length
          ? `\n\nEstes meses têm pagamento registrado e continuam aparecendo: ${pagos.map(formatarMes).join(', ')}. Se algum foi marcado por engano, desmarque no próprio mês.`
          : '';
        const pergunta = `"${conta.nome}" vai sair de todos os meses não pagos antes de ${formatarMes(v.mesInicio)}. Depois de salvo, um início em mês fechado não pode mais mudar.${aviso}\n\nConfirma?`;
        if (!confirm(pergunta)) return;
      }
      Object.assign(dados, { mesInicio: v.mesInicio, mesFim: v.mesFim, totalParcelas: v.totalParcelas });
    }

    if (!conta) {
      Object.assign(dados, { valorVariavel, valor });
    } else if (valorMudou()) {
      const desde = document.getElementById('campo-desde').value;
      if (!/^\d{4}-\d{2}$/.test(desde) || desde < mesAtual) {
        mostrarErro('O novo valor só pode valer do mês atual em diante.');
        return;
      }
      dados.valorVariavel = valorVariavel;
      dados.valoresDesde = valoresDesdeComMudanca(conta, valor, desde);
    }

    const botao = e.target.querySelector('button[type="submit"]');
    botao.disabled = true;
    botao.textContent = 'Salvando...';

    try {
      if (!nomesConhecidos.has(dados.categoria.toLowerCase())) {
        await adicionarCategoria(uid, 'contas', dados.categoria);
      }
      await salvarConta(uid, dados, conta?.id);
      fecharModal();
    } catch (err) {
      console.error(err);
      mostrarErro('Não foi possível salvar. Tente novamente.');
      botao.disabled = false;
      botao.textContent = 'Salvar';
    }
  });
}

const NOMES_MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

// Mês e ano em dois menus, no lugar do <input type="month">, cujo calendário
// do navegador dificulta chegar em outros anos. O valor "YYYY-MM" fica num
// campo oculto com o id pedido, então quem lê .value não muda.
function campoMesAno(id, valor, { anoMin, anoMax, vazio = false, desativado = false }) {
  const [ano, mes] = /^\d{4}-\d{2}$/.test(valor) ? valor.split('-') : ['', ''];
  const anos = [];
  for (let a = Math.min(anoMin, Number(ano) || anoMin); a <= Math.max(anoMax, Number(ano) || anoMax); a++) anos.push(String(a));
  const opcaoVazia = vazio ? '<option value="">—</option>' : '';
  const off = desativado ? 'disabled' : '';
  return `<span class="campo-mes-ano" data-alvo="${id}">
      <select data-parte="mes" aria-label="Mês" ${off}>${opcaoVazia}${NOMES_MESES.map(
        (nome, i) => `<option value="${String(i + 1).padStart(2, '0')}" ${mes === String(i + 1).padStart(2, '0') ? 'selected' : ''}>${nome}</option>`
      ).join('')}</select>
      <select data-parte="ano" aria-label="Ano" ${off}>${opcaoVazia}${anos
        .reverse()
        .map((a) => `<option value="${a}" ${a === ano ? 'selected' : ''}>${a}</option>`)
        .join('')}</select>
      <input type="hidden" id="${id}" value="${ano && mes ? `${ano}-${mes}` : ''}">
    </span>`;
}

function ligarCampoMesAno(caixa) {
  const oculto = caixa.querySelector('input[type="hidden"]');
  const mes = caixa.querySelector('[data-parte="mes"]');
  const ano = caixa.querySelector('[data-parte="ano"]');
  const atualizar = () => {
    oculto.value = mes.value && ano.value ? `${ano.value}-${mes.value}` : '';
    oculto.dispatchEvent(new Event('input'));
  };
  mes.addEventListener('change', atualizar);
  ano.addEventListener('change', atualizar);
}

function fecharAoEsc(e) {
  if (e.key === 'Escape') fecharModal();
}

function fecharModal() {
  document.getElementById('modal-overlay')?.remove();
  document.removeEventListener('keydown', fecharAoEsc);
}
