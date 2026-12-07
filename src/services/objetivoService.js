import { db, doc, onSnapshot, setDoc } from '../firebase/firestore.js';

// Objetivo de comprometimento da renda: quanto das despesas do mês pode
// pesar sobre a renda. Guarda o que o usuário digitou por último ("modo"):
// se foi em R$, o teto fica fixo em reais e a % acompanha a renda; se foi
// em %, a % fica fixa e o teto em reais acompanha a renda.
function objetivoRef(uid) {
  return doc(db, 'users', uid, 'config', 'objetivo');
}

export function ouvirObjetivo(uid, callback) {
  return onSnapshot(objetivoRef(uid), (snap) => {
    callback(snap.exists() ? snap.data() : null);
  });
}

export async function salvarObjetivo(uid, { modo, valor, percentual }) {
  await setDoc(objetivoRef(uid), {
    modo,
    valor: modo === 'valor' ? valor : null,
    percentual: modo === 'percentual' ? percentual : null,
    atualizadoEm: new Date().toISOString(),
  });
}

// Teto em reais e em % para uma renda. % fica null sem renda cadastrada.
export function tetoDoObjetivo(objetivo, renda) {
  if (!objetivo) return null;
  if (objetivo.modo === 'valor') {
    return { valor: objetivo.valor, percentual: renda > 0 ? (objetivo.valor / renda) * 100 : null };
  }
  return { valor: renda > 0 ? (renda * objetivo.percentual) / 100 : null, percentual: objetivo.percentual };
}

// Situação de um mês: verde até 85% do teto, âmbar até o teto, vermelho acima.
export function situacaoDoMes(despesas, teto) {
  if (!teto || teto.valor == null) return null;
  const folga = teto.valor - despesas;
  const usoDoTeto = teto.valor > 0 ? despesas / teto.valor : despesas > 0 ? Infinity : 0;
  const estado = usoDoTeto > 1 ? 'acima' : usoDoTeto > 0.85 ? 'perto' : 'ok';
  return { folga, estado };
}
