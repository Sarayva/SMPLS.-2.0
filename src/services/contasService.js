import {
  collection,
  db,
  deleteDoc,
  deleteField,
  doc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  writeBatch,
} from '../firebase/firestore.js';
import { diferencaMeses, mesAtualISO, somarMeses } from './mesUtil.js';

export { mesAtualISO };

function contasRef(uid) {
  return collection(db, 'users', uid, 'contasFixas');
}

function contaRef(uid, contaId) {
  return doc(db, 'users', uid, 'contasFixas', contaId);
}

export function ouvirContas(uid, callback) {
  return onSnapshot(query(contasRef(uid)), (snapshot) => {
    const contas = snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
    callback(contas);
  });
}

export async function buscarContas(uid) {
  const snapshot = await getDocs(query(contasRef(uid)));
  return snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
}

export async function salvarConta(uid, dados, contaId) {
  if (contaId) {
    await updateDoc(contaRef(uid, contaId), dados);
    return contaId;
  }
  const ref = doc(contasRef(uid));
  await setDoc(ref, {
    ...dados,
    ativa: true,
    pagamentos: {},
    createdAt: new Date().toISOString(),
  });
  return ref.id;
}

// Meses anteriores ao atual são fechados: uma conta que já existiu em algum
// deles não pode ser apagada, só encerrada.
export function temMesFechado(conta) {
  const atual = mesAtualISO();
  return !conta.mesInicio || conta.mesInicio < atual || Object.keys(conta.pagamentos || {}).some((mes) => mes < atual);
}

export function contaEncerrada(conta) {
  return Boolean(conta.mesFim && conta.mesFim < mesAtualISO());
}

export async function excluirConta(uid, conta) {
  if (temMesFechado(conta)) throw new Error('Conta com meses fechados não pode ser excluída.');
  await deleteDoc(contaRef(uid, conta.id));
}

// Para de valer a partir do mês atual (ou do próximo, se o atual já foi
// pago). Nunca mexe nos meses anteriores.
export async function encerrarConta(uid, conta) {
  if (contaEncerrada(conta)) return;
  const atual = mesAtualISO();
  const mesFim = conta.pagamentos?.[atual]?.pago ? atual : somarMeses(atual, -1);
  await updateDoc(contaRef(uid, conta.id), { mesFim });
}

export async function marcarPago(uid, contaId, mes, valorPago) {
  await updateDoc(contaRef(uid, contaId), {
    [`pagamentos.${mes}`]: {
      pago: true,
      valorPago,
      dataPagamento: new Date().toISOString().slice(0, 10),
    },
  });
}

export async function desmarcarPago(uid, contaId, mes) {
  await updateDoc(contaRef(uid, contaId), {
    [`pagamentos.${mes}`]: deleteField(),
  });
}

// Valor esperado de uma conta num mês específico: usa o ajuste daquele mês
// se existir, senão cai no valor padrão da conta. Editar o valor de um mês
// grava só em "valoresMensais.<mes>" — nunca no valor padrão — pra mudar
// outubro não vazar pra novembro nem pra nenhum outro mês.
export function valorEsperado(conta, mes) {
  const ajuste = conta.valoresMensais?.[mes];
  return ajuste != null ? ajuste : valorBase(conta, mes);
}

// Valor da conta sem o ajuste avulso do mês. "valoresDesde" guarda cada
// mudança de valor com o mês em que passou a valer ({ '2027-01': 150 });
// antes da primeira, vale o valor original, que nunca é sobrescrito.
// null numa mudança = valor variável, a definir a cada mês.
export function valorBase(conta, mes) {
  const desde = Object.keys(conta.valoresDesde || {})
    .filter((m) => m <= mes)
    .sort()
    .pop();
  return (desde ? conta.valoresDesde[desde] : conta.valor) ?? null;
}

export function valoresDesdeComMudanca(conta, valor, aPartirDe) {
  if (aPartirDe < mesAtualISO()) throw new Error('O valor de um mês fechado não pode mudar.');
  const anteriores = Object.entries(conta.valoresDesde || {}).filter(([mes]) => mes < aPartirDe);
  return { ...Object.fromEntries(anteriores), [aPartirDe]: valor };
}

// Qual parcela cai no mês, em contas com número de parcelas definido.
export function parcelaDaConta(conta, mes) {
  if (!conta.totalParcelas || !conta.mesInicio) return null;
  const numero = diferencaMeses(conta.mesInicio, mes) + 1;
  return numero >= 1 && numero <= conta.totalParcelas ? { numero, total: conta.totalParcelas } : null;
}

// Início e fim escolhidos no formulário: devolve o erro a mostrar, ou null.
export function erroDeVigencia(conta, mesInicio, mesFim) {
  const atual = mesAtualISO();
  const formato = /^\d{4}-(0[1-9]|1[0-2])$/;
  if (mesInicio && !formato.test(mesInicio)) return 'Mês de início inválido.';
  if (mesFim && !formato.test(mesFim)) return 'Mês final inválido.';

  const inicioAntigo = conta?.mesInicio || null;
  if (!conta && !mesInicio) return 'Escolha o mês de início.';
  // Conta nova pode começar num mês já fechado (conta paga com atraso);
  // o formulário pede confirmação, porque muda os totais daquele mês.
  if (inicioAntigo && mesInicio !== inicioAntigo) {
    if (inicioAntigo < atual) return 'O início já está em um mês fechado e não pode mudar.';
    if (!mesInicio || mesInicio < atual) return 'O início não pode ir para um mês já fechado.';
  }

  const fimAntigo = conta?.mesFim || null;
  if ((mesFim || null) !== fimAntigo) {
    if (conta && contaEncerrada(conta)) return 'Esta conta já foi encerrada; cadastre uma nova.';
    if (mesFim && mesFim < somarMeses(atual, -1)) return 'O fim não pode cair em um mês já fechado.';
  }
  if (mesInicio && mesFim && mesFim < mesInicio) return 'O fim precisa ser depois do início.';
  return null;
}

export async function definirValorMensal(uid, contaId, mes, valor) {
  await updateDoc(contaRef(uid, contaId), {
    [`valoresMensais.${mes}`]: valor,
  });
}

// Preenche o histórico de meses passados de uma vez só (usado pela
// importação de planilha) — só mexe em meses estritamente anteriores ao
// atual, marcados como pagos com o valor real daquele mês, pra não aplicar
// o valor mais recente "espelhado" pra trás. O dia usado na data de
// pagamento é aproximado (dia de vencimento da conta, ou o 1º do mês) já
// que a planilha não traz a data exata. Meses que já têm um pagamento
// registrado (marcado manualmente na tela de Contas) não são sobrescritos —
// a planilha só preenche o que ainda está em branco.
export async function importarHistoricoPagamentos(uid, contaId, historico, diaVencimento, pagamentosExistentes = {}) {
  const mesAtual = mesAtualISO();
  const dia = String(diaVencimento || 1).padStart(2, '0');

  const campos = {};
  for (const { mesISO, valor } of historico) {
    if (!mesISO || mesISO >= mesAtual) continue;
    if (pagamentosExistentes[mesISO]) continue;
    campos[`pagamentos.${mesISO}`] = {
      pago: true,
      valorPago: valor,
      dataPagamento: `${mesISO}-${dia}`,
    };
  }

  if (Object.keys(campos).length === 0) return;
  await updateDoc(contaRef(uid, contaId), campos);
}

function normalizarNomeConta(nome) {
  return (nome || '').trim().toLowerCase();
}

// Mesmo esquema da tela de Parcelamentos: agrupa por nome (sem diferenciar
// maiúscula/espaço nas pontas) e deixa o usuário decidir se quer mesclar —
// nunca mescla sozinho.
export function encontrarContasDuplicadas(contas) {
  const grupos = {};
  for (const c of contas.filter((c) => c.ativa !== false && !ehContaCartao(c) && !contaEncerrada(c))) {
    const chave = normalizarNomeConta(c.nome);
    (grupos[chave] ??= []).push(c);
  }
  return Object.values(grupos).filter((grupo) => grupo.length > 1);
}

// Une do mês atual em diante, sem tocar no passado: a conta base continua, e
// as outras são encerradas no mês anterior (ficam no histórico), ou apagadas
// se só existiam do mês atual pra frente.
export function planejarUniao(grupo) {
  const atual = mesAtualISO();
  const [base, ...outras] = [...grupo].sort(
    (a, b) => Object.keys(b.pagamentos || {}).length - Object.keys(a.pagamentos || {}).length
  );

  const pagamentos = { ...(base.pagamentos || {}) };
  const valoresMensais = { ...(base.valoresMensais || {}) };
  for (const outra of outras) {
    for (const [mes, pagamento] of Object.entries(outra.pagamentos || {})) {
      if (mes >= atual && !pagamentos[mes]) pagamentos[mes] = pagamento;
    }
    for (const [mes, valor] of Object.entries(outra.valoresMensais || {})) {
      if (mes >= atual && valoresMensais[mes] == null) valoresMensais[mes] = valor;
    }
  }

  const camposBase = { pagamentos, valoresMensais };
  if (valorBase(base, atual) == null) {
    const comValor = outras.find((o) => valorBase(o, atual) != null);
    if (comValor) camposBase.valoresDesde = valoresDesdeComMudanca(base, valorBase(comValor, atual), atual);
  }
  if (base.diaVencimento == null) {
    camposBase.diaVencimento = outras.find((o) => o.diaVencimento != null)?.diaVencimento ?? null;
  }
  if (base.mesInicio && base.mesInicio > atual) {
    camposBase.mesInicio = grupo.map((c) => (!c.mesInicio || c.mesInicio < atual ? atual : c.mesInicio)).sort()[0];
  }
  const fins = grupo.map((c) => c.mesFim || null);
  camposBase.mesFim = fins.includes(null) ? null : fins.sort().pop();
  if (camposBase.mesFim !== (base.mesFim || null) || camposBase.mesInicio) camposBase.totalParcelas = null;

  return {
    base,
    camposBase,
    encerrar: outras
      .filter((o) => temMesFechado(o))
      .map((o) => ({
        conta: o,
        campos: {
          mesFim: somarMeses(atual, -1),
          pagamentos: Object.fromEntries(Object.entries(o.pagamentos || {}).filter(([mes]) => mes < atual)),
        },
      })),
    apagar: outras.filter((o) => !temMesFechado(o)),
  };
}

export async function mesclarContasDuplicadas(uid, grupo) {
  if (grupo.some((c) => ehContaCartao(c) || contaEncerrada(c))) {
    throw new Error('Contas do cartão ou já encerradas não podem ser unidas.');
  }
  const { base, camposBase, encerrar, apagar } = planejarUniao(grupo);
  // Tudo ou nada: uma falha no meio não pode deixar as contas pela metade.
  const lote = writeBatch(db);
  lote.update(contaRef(uid, base.id), camposBase);
  for (const { conta, campos } of encerrar) lote.update(contaRef(uid, conta.id), campos);
  for (const conta of apagar) lote.delete(contaRef(uid, conta.id));
  await lote.commit();
}

// Contas que vêm da fatura do cartão (assinaturas: Spotify, Wellhub...)
// têm começo e fim — só valem entre o mês da fatura em que foram marcadas
// e o mês em que foram encerradas. Contas comuns não têm nenhum dos dois e
// continuam valendo em todos os meses, como sempre. Um mês com pagamento
// registrado sempre aparece, mesmo fora do período: definir o início ou o
// fim depois nunca esconde algo que já foi pago.
export function contaVigenteNoMes(conta, mes) {
  if (conta.ativa === false) return false;
  if (conta.pagamentos?.[mes]?.pago) return true;
  if (conta.mesInicio && mes < conta.mesInicio) return false;
  if (conta.mesFim && mes > conta.mesFim) return false;
  return true;
}

export function ehContaCartao(conta) {
  return conta?.origem === 'cartao';
}

// Valor de uma conta do cartão num mês: se a fatura que vence nesse mês já
// foi importada, é exatamente o que foi vinculado a essa conta nela (nada
// vinculado = zero, a compra continua contando como gasto do cartão). Sem
// fatura ainda (mês futuro), usa o último valor conhecido. Assim nunca conta
// duas vezes, mesmo se a fatura for reimportada com a marcação desfeita.
export function valorContaCartaoNoMes(conta, mes, faturas) {
  const faturasDoMes = (faturas || []).filter((f) => f.vencimento && f.vencimento.slice(0, 7) === mes);
  if (faturasDoMes.length === 0) return valorEsperado(conta, mes);
  return faturasDoMes
    .flatMap((f) => f.transacoes || [])
    .filter((t) => t.contaFixaId === conta.id)
    .reduce((s, t) => s + t.valor, 0);
}

// Uma compra marcada como conta fixa sai da parte "cartão" dos totais —
// mas só enquanto a conta existir e valer naquele mês. Se a conta foi
// excluída ou encerrada antes, a compra volta a contar como gasto do cartão
// em vez de sumir.
export function transacaoViraContaFixa(transacao, mes, contas) {
  if (!transacao.contaFixaId) return false;
  const conta = contas.find((c) => c.id === transacao.contaFixaId);
  return Boolean(conta && ehContaCartao(conta) && contaVigenteNoMes(conta, mes));
}

export function statusConta(conta, mes) {
  if (ehContaCartao(conta)) return 'cartao';
  const pagamento = conta.pagamentos?.[mes];
  if (pagamento?.pago) return 'pago';

  const atual = mesAtualISO();
  if (mes < atual) return 'atrasado';
  if (mes === atual && conta.diaVencimento < new Date().getDate()) return 'atrasado';
  return 'pendente';
}

// Tudo o que venceu e não foi pago até hoje, de qualquer mês. Conta sem mês
// de início só conta a partir do mês em que foi cadastrada — senão "vale em
// todos os meses anteriores" viraria anos de atraso que nunca existiram.
// valor null = conta de valor variável, definido ao pagar.
export function contasAtrasadas(contas) {
  const atual = mesAtualISO();
  const itens = [];
  for (const conta of contas) {
    if (conta.ativa === false || ehContaCartao(conta)) continue;
    let mes = conta.mesInicio || (conta.createdAt || '').slice(0, 7) || atual;
    const ultimo = conta.mesFim && conta.mesFim < atual ? conta.mesFim : atual;
    for (let passos = 0; mes <= ultimo && passos < 240; mes = somarMeses(mes, 1), passos++) {
      if (!contaVigenteNoMes(conta, mes) || statusConta(conta, mes) !== 'atrasado') continue;
      itens.push({ conta, mes, valor: valorEsperado(conta, mes) });
    }
  }
  return itens;
}

export function calcularTotais(contas, mes) {
  let total = 0;
  let pago = 0;
  let pendente = 0;
  let atrasado = 0;

  for (const conta of contas.filter((c) => contaVigenteNoMes(c, mes))) {
    const status = statusConta(conta, mes);
    if (status === 'cartao') {
      total += valorEsperado(conta, mes) ?? 0;
    } else if (status === 'pago') {
      const valorPago = conta.pagamentos?.[mes]?.valorPago ?? valorEsperado(conta, mes) ?? 0;
      total += valorPago;
      pago += valorPago;
    } else {
      const valor = valorEsperado(conta, mes) ?? 0;
      total += valor;
      if (status === 'atrasado') atrasado += valor;
      else pendente += valor;
    }
  }

  return { total, pago, pendente, atrasado };
}
