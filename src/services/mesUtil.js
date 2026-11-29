export function mesAtualISO() {
  const hoje = new Date();
  return `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}`;
}

export function somarMeses(mes, quantidade) {
  const [ano, m] = mes.split('-').map(Number);
  const data = new Date(ano, m - 1 + quantidade, 1);
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}`;
}

export function diferencaMeses(de, ate) {
  const [anoDe, mesDe] = de.split('-').map(Number);
  const [anoAte, mesAte] = ate.split('-').map(Number);
  return (anoAte - anoDe) * 12 + (mesAte - mesDe);
}

export function formatarMes(mes) {
  if (!/^\d{4}-\d{2}$/.test(mes || '')) return '—';
  return `${mes.slice(5)}/${mes.slice(0, 4)}`;
}
