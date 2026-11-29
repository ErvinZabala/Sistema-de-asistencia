const ENTIDADES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export const escapar = (valor) => String(valor ?? '').replace(/[&<>"']/g, (c) => ENTIDADES[c]);

class HtmlSeguro {
  constructor(texto) { this.texto = texto; }
  toString() { return this.texto; }
}

/** Marca un fragmento como HTML ya seguro (no se vuelve a escapar). */
export const crudo = (texto) => new HtmlSeguro(texto);

const convertir = (valor) => {
  if (valor instanceof HtmlSeguro) return valor.texto;
  if (Array.isArray(valor)) return valor.map(convertir).join('');
  if (valor === false || valor === null || valor === undefined) return '';
  return escapar(valor);
};

/**
 * Plantilla etiquetada que escapa todo lo interpolado (previene XSS con
 * nombres o justificaciones escritos por el usuario).
 */
export function html(partes, ...valores) {
  return crudo(partes.reduce((acc, parte, i) => acc + parte + (i < valores.length ? convertir(valores[i]) : ''), ''));
}

/** Codifica rutas de imagen con espacios o paréntesis. */
export const rutaImagen = (ruta) => (ruta ? encodeURI(ruta) : '');
