const ENTIDADES_HTML = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

// Escapa também as aspas: o resultado é usado dentro de atributos HTML
// (ex: value="..."), onde uma aspa solta permitiria injetar código.
export function escapeHTML(texto) {
  return String(texto ?? '').replace(/[&<>"']/g, (caractere) => ENTIDADES_HTML[caractere]);
}
