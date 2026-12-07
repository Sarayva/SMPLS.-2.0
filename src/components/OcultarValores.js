// Esconder valores: borra todo valor em R$ da tela, em qualquer página com a
// barra lateral. As páginas continuam escrevendo os valores normalmente; um
// observador marca cada "R$ ..." que aparece, e o CSS borra só quando o modo
// está ligado. Assim nenhuma tela precisa saber deste recurso.

const CHAVE = 'smpls_ocultar_valores';
const VALOR = /-?\s?R\$\s?-?[\d.,]+/;
const VALORES = /-?\s?R\$\s?-?[\d.,]+/g;
const CLASSE = 'valor-oculto';
const IGNORAR = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'OPTION', 'TITLE', 'INPUT']);

let observador = null;

export function valoresOcultos() {
  return localStorage.getItem(CHAVE) === '1';
}

function aplicarEstado(ocultos) {
  document.documentElement.toggleAttribute('data-ocultar-valores', ocultos);
}

export function alternarValoresOcultos() {
  const ocultos = !valoresOcultos();
  localStorage.setItem(CHAVE, ocultos ? '1' : '0');
  aplicarEstado(ocultos);
  return ocultos;
}

function marcarTexto(no) {
  const pai = no.parentElement;
  if (!pai || IGNORAR.has(pai.tagName) || pai.classList.contains(CLASSE)) return;
  if (pai.closest('[contenteditable]')) return;
  const texto = no.nodeValue;
  if (!VALOR.test(texto)) return;

  // O elemento só tem o valor (cards, colunas de valor, SVG): marca ele mesmo.
  if (pai.childNodes.length === 1 && texto.replace(VALORES, '').trim().length <= 3) {
    pai.classList.add(CLASSE);
    return;
  }
  if (pai.namespaceURI !== 'http://www.w3.org/1999/xhtml') {
    pai.classList.add(CLASSE);
    return;
  }
  // Valor no meio de uma frase: embrulha só o valor.
  const fragmento = document.createDocumentFragment();
  let ultimo = 0;
  for (const m of texto.matchAll(VALORES)) {
    fragmento.append(texto.slice(ultimo, m.index));
    const span = document.createElement('span');
    span.className = CLASSE;
    span.textContent = m[0];
    fragmento.append(span);
    ultimo = m.index + m[0].length;
  }
  fragmento.append(texto.slice(ultimo));
  no.replaceWith(fragmento);
}

function varrer(raiz) {
  if (raiz.nodeType === Node.TEXT_NODE) {
    marcarTexto(raiz);
    return;
  }
  if (raiz.nodeType !== Node.ELEMENT_NODE || IGNORAR.has(raiz.tagName)) return;
  const andador = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
  const textos = [];
  while (andador.nextNode()) textos.push(andador.currentNode);
  textos.forEach(marcarTexto);
}

export function iniciarOcultarValores() {
  aplicarEstado(valoresOcultos());
  if (observador) return;
  varrer(document.body);
  observador = new MutationObserver((mudancas) => {
    for (const m of mudancas) {
      if (m.type === 'characterData') {
        // Texto trocado num elemento já marcado: se deixou de ser valor, desmarca.
        const pai = m.target.parentElement;
        if (pai?.classList.contains(CLASSE) && !VALOR.test(pai.textContent)) pai.classList.remove(CLASSE);
        marcarTexto(m.target);
      } else {
        if (m.target.classList?.contains(CLASSE) && !VALOR.test(m.target.textContent)) m.target.classList.remove(CLASSE);
        m.addedNodes.forEach(varrer);
      }
    }
  });
  observador.observe(document.body, { childList: true, subtree: true, characterData: true });
  // Outras abas: ligar/desligar numa vale pra todas.
  window.addEventListener('storage', (e) => {
    if (e.key === CHAVE) {
      aplicarEstado(valoresOcultos());
      document.dispatchEvent(new CustomEvent('smpls:valores-ocultos'));
    }
  });
}
