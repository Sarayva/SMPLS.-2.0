import { diferencaMeses, mesAtualISO, somarMeses } from './mesUtil.js';

// Parcelas do cartão num mês. Só leitura, nada é gravado:
// - fatura importada que vence no mês: as parcelas reais dela;
// - mês atual ou futuro sem a fatura daquele banco: calcula a partir da
//   última parcela conhecida e marca como prevista;
// - mês passado sem fatura: não inventa nada.
export function parcelasDoMes(parcelamentos, faturas, mes) {
  const faturasDoMes = faturas.filter((f) => f.vencimento?.slice(0, 7) === mes);

  const reais = faturasDoMes
    .flatMap((f) => f.transacoes || [])
    .filter((t) => t.parcelaTotal)
    .map((t) => ({
      descricao: t.descricao,
      categoria: t.categoria,
      numero: t.parcelaAtual,
      total: t.parcelaTotal,
      valor: t.valor,
      quitaEm: t.antecipada ? null : somarMeses(mes, t.parcelaTotal - t.parcelaAtual),
      prevista: false,
    }));

  const previstas = mes < mesAtualISO() ? [] : parcelasPrevistas(parcelamentos, faturasDoMes, mes);
  return [...reais, ...previstas].sort((a, b) => (a.quitaEm || '').localeCompare(b.quitaEm || ''));
}

function parcelasPrevistas(parcelamentos, faturasDoMes, mes) {
  const bancosComFatura = new Set(faturasDoMes.map((f) => f.banco));
  const previstas = [];
  for (const p of parcelamentos) {
    if (p.quitado || bancosComFatura.has(p.banco)) continue;
    const ultimo = p.ultimoVencimento || (p.ultimaCompetencia && somarMeses(p.ultimaCompetencia, 1));
    if (!ultimo || mes <= ultimo) continue;
    const numero = p.parcelaAtual + diferencaMeses(ultimo, mes);
    if (numero > p.parcelaTotal) continue;
    previstas.push({
      descricao: p.descricao,
      categoria: p.categoria,
      numero,
      total: p.parcelaTotal,
      valor: p.valorParcela,
      quitaEm: somarMeses(ultimo, p.parcelaTotal - p.parcelaAtual),
      prevista: true,
    });
  }
  return previstas;
}
