import { html } from '../util/html.js';
import { iconos } from '../util/iconos.js';
import { placa } from '../util/formato.js';

const PAPELES = [
  { rol: 'maestro', icono: 'lista', titulo: 'Maestra o maestro', texto: 'Paso lista a mi curso.' },
  { rol: 'regencia', icono: 'telefono', titulo: 'Regencia', texto: 'Veo quién faltó y llamo a la familia.' },
  { rol: 'direccion', icono: 'edificio', titulo: 'Dirección', texto: 'Reviso la asistencia de todo el colegio.' },
];

/** Entrada: elegir quién usa la aplicación (la demo no tiene inicio de sesión). */
export class PaginaInicio {
  constructor({ contexto }) { this.contexto = contexto; }

  async montar(raiz, { consulta }) {
    document.title = 'Asistencia escolar';
    const u = this.contexto.unidad;
    if (consulta.elegir === 'curso') {
      this.contexto.migas([{ texto: 'Volver', href: '#/inicio' }]);
      raiz.innerHTML = html`<div class="inicio">
        <h1>¿Cuál es tu curso?</h1>
        <ul class="cursos">${u.paralelos.filter((p) => p.maestro.id).map((p) => html`<li>
          <button type="button" class="curso" data-entrar="maestro" data-maestro="${p.maestro.id}" data-paralelo="${p.id}">${placa(p, true)}<span>${p.maestro.nombre}</span></button></li>`)}</ul>
      </div>`;
    } else {
      raiz.innerHTML = html`<div class="inicio">
        <p class="inicio__colegio">${u.nombre}</p>
        <h1>¿Quién eres?</h1>
        <ul class="papeles">${PAPELES.map((p) => html`<li>${p.rol === 'maestro'
          ? html`<a class="papel" href="#/inicio?elegir=curso">${this.#contenido(p)}</a>`
          : html`<button type="button" class="papel" data-entrar="${p.rol}">${this.#contenido(p)}</button>`}</li>`)}</ul>
      </div>`;
    }
    raiz.addEventListener('click', (e) => {
      const b = e.target.closest('[data-entrar]');
      if (b) this.contexto.entrar(b.dataset.entrar, b.dataset.maestro, b.dataset.paralelo);
    });
  }

  #contenido(p) {
    return html`<span class="papel__icono">${iconos[p.icono]}</span><span class="papel__texto"><strong>${p.titulo}</strong><span>${p.texto}</span></span>`;
  }
}
