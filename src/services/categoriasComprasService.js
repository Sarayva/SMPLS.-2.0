import { collection, db, doc, getDocs, onSnapshot, query, setDoc } from '../firebase/firestore.js';
import { semPrefixoCartao } from '../parsers/descricaoUtil.js';

function categoriasComprasRef(uid) {
  return collection(db, 'users', uid, 'categoriasCompras');
}

function chaveBruta(descricao) {
  // "/" não pode aparecer num ID de documento do Firestore (vira separador
  // de caminho) — troca por um espaço antes de normalizar.
  return (descricao || '').trim().toLowerCase().replace(/\//g, ' ').replace(/\s+/g, ' ').trim() || 'sem-descricao';
}

// Sem o final do cartão ("•••• 5163 "): a mesma loja vem com e sem ele
// (PDF x CSV), e o número muda de pessoa pra pessoa — com ele na chave, a
// categoria ensinada numa fatura não valia na outra.
export function chaveCompra(descricao) {
  return chaveBruta(semPrefixoCartao(descricao));
}

function mapaDoSnapshot(snapshot) {
  const mapa = {};
  snapshot.docs.forEach((docSnap) => {
    mapa[docSnap.id] = docSnap.data().categoria;
  });
  return mapa;
}

export async function buscarCategoriasCompras(uid) {
  return mapaDoSnapshot(await getDocs(query(categoriasComprasRef(uid))));
}

export function ouvirCategoriasCompras(uid, callback) {
  return onSnapshot(query(categoriasComprasRef(uid)), (snapshot) => callback(mapaDoSnapshot(snapshot)));
}

// As categorias de compra ficam só no espaço do próprio usuário: descrições
// de compras e de Pix são dados pessoais e não devem ser compartilhadas.
export async function definirCategoriaCompra(uid, descricao, categoria) {
  const chave = chaveCompra(descricao);
  const dados = { descricao, categoria, atualizadoEm: new Date().toISOString() };
  await setDoc(doc(categoriasComprasRef(uid), chave), dados);
}

export function categoriaResolvida(overrides, descricao, categoriaOriginal) {
  // A chave bruta cobre categorias gravadas antes da limpeza do prefixo.
  return overrides?.[chaveCompra(descricao)] ?? overrides?.[chaveBruta(descricao)] ?? categoriaOriginal;
}
