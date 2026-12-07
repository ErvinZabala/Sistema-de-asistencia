import { html } from '../util/html.js';
import { iconos } from '../util/iconos.js';
import { mensajeDeError } from '../util/errores.js';
import { abrirDialogo } from './dialogo.js';

const DIAS = [[1, 'Lunes'], [2, 'Martes'], [3, 'Miércoles'], [4, 'Jueves'], [5, 'Viernes'], [6, 'Sábado']];

/**
 * Diálogo para gestionar el horario semanal de un curso.
 * Agrega o quita bloques sin cerrarse; los choques de aula o docente
 * (reglas del dominio) se muestran como error.
 * @returns {Promise<boolean>} true si el horario cambió
 */
export async function abrirGestorHorario({ curso, aulas, agregarBloqueHorario, quitarBloqueHorario }) {
  let horario = [...curso.horario];
  let cambio = false;

  await abrirDialogo({
    titulo: `Horario · ${curso.sigla} ${curso.materia} · Grupo ${curso.grupo}`,
    clase: 'dialogo--horario',
    cuerpo: html`
      <div class="gestor-horario">
        <ul class="gestor-horario__lista" aria-live="polite"></ul>
        <fieldset class="gestor-horario__nuevo">
          <legend>Agregar bloque</legend>
          <div class="gestor-horario__campos">
            <label class="campo"><span>Día</span>
              <select name="dia">${DIAS.map(([n, d]) => html`<option value="${n}">${d}</option>`)}</select>
            </label>
            <label class="campo"><span>Inicio</span><input type="time" name="inicio" value="08:00" min="06:00" max="23:00" step="300" required></label>
            <label class="campo"><span>Fin</span><input type="time" name="fin" value="09:30" min="06:00" max="23:00" step="300" required></label>
            <label class="campo"><span>Tipo</span>
              <select name="tipo"><option value="teoria">Teoría</option><option value="practica">Práctica</option></select>
            </label>
            <label class="campo"><span>Aula</span>
              <select name="aulaId">
                <option value="">${curso.aula ? `Aula del curso (${curso.aula.nombre})` : 'Sin aula'}</option>
                ${aulas.map((a) => html`<option value="${a.id}">${a.nombre} (${a.capacidad})</option>`)}
              </select>
            </label>
          </div>
          <p class="gestor-horario__error" role="alert" hidden></p>
          <button type="button" class="boton boton--primario" data-accion="agregar-bloque">${iconos.mas} Agregar al horario</button>
        </fieldset>
      </div>`,
    acciones: [{ texto: 'Listo', valor: 'cerrar', variante: 'secundario' }],
    alAbrir: (dialogo) => {
      const lista = dialogo.querySelector('.gestor-horario__lista');
      const error = dialogo.querySelector('.gestor-horario__error');
      const form = dialogo.querySelector('form');

      const pintar = () => {
        lista.innerHTML = horario.length === 0
          ? html`<li class="vacio vacio--compacto">Todavía no tiene horario.</li>`
          : html`${horario.map((b) => html`
              <li class="bloque-item">
                <span class="bloque-item__dia">${b.nombreDia}</span>
                <span>${b.inicio}–${b.fin} · ${b.tipo === 'practica' ? 'Práctica' : 'Teoría'}</span>
                <span class="texto-tenue">${b.aula ?? curso.aula?.nombre ?? 'Sin aula'}</span>
                <button type="button" class="boton-icono boton-icono--suave" data-dia="${b.dia}" data-inicio="${b.inicio}"
                  aria-label="Quitar ${b.nombreDia} ${b.inicio}">${iconos.basura}</button>
              </li>`)}`;
      };
      pintar();

      lista.addEventListener('click', async (e) => {
        const boton = e.target.closest('[data-dia]');
        if (!boton) return;
        try {
          horario = await quitarBloqueHorario.ejecutar({ cursoId: curso.id, dia: boton.dataset.dia, inicio: boton.dataset.inicio });
          cambio = true;
          pintar();
        } catch (err) {
          error.textContent = mensajeDeError(err);
          error.hidden = false;
        }
      });

      dialogo.querySelector('[data-accion="agregar-bloque"]').addEventListener('click', async (e) => {
        error.hidden = true;
        const datos = new FormData(form);
        const boton = e.currentTarget; // tras un await, currentTarget ya es null
        boton.disabled = true;
        try {
          horario = await agregarBloqueHorario.ejecutar({
            cursoId: curso.id,
            dia: Number(datos.get('dia')),
            inicio: datos.get('inicio'),
            fin: datos.get('fin'),
            aulaId: datos.get('aulaId') || null,
            tipo: datos.get('tipo'),
          });
          cambio = true;
          pintar();
        } catch (err) {
          error.textContent = mensajeDeError(err);
          error.hidden = false;
        } finally {
          boton.disabled = false;
        }
      });
    },
  });
  return cambio;
}
