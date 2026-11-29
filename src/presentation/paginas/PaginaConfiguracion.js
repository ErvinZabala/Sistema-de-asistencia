import { html } from '../util/html.js';
import { iconos } from '../util/iconos.js';
import { abrirDialogo, campos } from '../componentes/dialogo.js';
import { notificar } from '../componentes/notificaciones.js';
import { mensajeDeError } from '../util/errores.js';

/** Controlador de la vista "Configuración": política de asistencia e instituciones. */
export class PaginaConfiguracion {
  constructor({ actualizarPolitica, crearInstitucion, contexto, navegar }) {
    this.actualizarPolitica = actualizarPolitica;
    this.crearInstitucion = crearInstitucion;
    this.contexto = contexto;
    this.navegar = navegar;
  }

  async montar(raiz) {
    this.raiz = raiz;
    await this.contexto.recargar();
    this.render();
  }

  render() {
    const inst = this.contexto.activa;
    if (!inst) {
      this.raiz.innerHTML = html`
        <section class="panel pagina-error">
          <h1>Sin instituciones</h1>
          <p class="texto-tenue">Registra un colegio o una universidad para empezar.</p>
          <button type="button" class="boton boton--primario" data-accion="nueva">${iconos.mas} Nueva institución</button>
        </section>`;
      this.raiz.querySelector('[data-accion="nueva"]').addEventListener('click', () => this.#nueva());
      return;
    }
    const p = inst.politica;
    document.title = `Configuración · ${inst.nombre}`;

    this.raiz.innerHTML = html`
      <section class="encabezado-pagina">
        <div>
          <p class="sobretitulo">${inst.nombreTipo}</p>
          <h1>Configuración</h1>
          <p class="texto-tenue">Cada institución define sus propias reglas: no existe un porcentaje único para colegios y universidades.</p>
        </div>
      </section>

      <div class="dos-columnas dos-columnas--parejas">
        <section class="panel" aria-labelledby="titulo-politica">
          <h2 id="titulo-politica" class="titulo-seccion">${iconos.ajustes} Política de asistencia</h2>
          <form id="form-politica" class="formulario" novalidate>
            <label class="campo">
              <span>Umbral de riesgo: <output id="salida-umbral">${p.umbralRiesgo}</output>%</span>
              <input type="range" name="umbralRiesgo" min="50" max="100" step="1" value="${p.umbralRiesgo}" aria-describedby="ayuda-umbral">
              <small id="ayuda-umbral" class="campo__ayuda">Un estudiante con asistencia acumulada menor a este valor aparece en las alertas.</small>
            </label>
            <label class="campo campo--check">
              <input type="checkbox" name="tardanzaCuentaComoAsistencia" ${p.tardanzaCuentaComoAsistencia ? 'checked' : ''}>
              <span>La tardanza cuenta como asistencia</span>
            </label>
            <label class="campo">
              <span>Tardanzas que equivalen a una falta</span>
              <select name="tardanzasPorFalta">
                ${[0, 2, 3, 4, 5].map((n) => html`<option value="${n}" ${n === p.tardanzasPorFalta ? 'selected' : ''}>${n === 0 ? 'No convertir' : `${n} tardanzas = 1 falta`}</option>`)}
              </select>
              <small class="campo__ayuda">Solo aplica si la tardanza cuenta como asistencia.</small>
            </label>
            <p class="texto-mini texto-tenue">Las licencias justificadas nunca penalizan.</p>
            <p class="dialogo__error" role="alert" hidden></p>
            <div><button class="boton boton--primario">${iconos.check} Guardar política</button></div>
          </form>
        </section>

        <section class="panel" aria-labelledby="titulo-instituciones">
          <div class="fila-entre">
            <h2 id="titulo-instituciones" class="titulo-seccion">${iconos.edificio} Instituciones</h2>
            <button type="button" class="boton boton--secundario" data-accion="nueva">${iconos.mas} Nueva</button>
          </div>
          <ul class="lista-instituciones">
            ${this.contexto.instituciones.map((i) => html`
              <li class="${i.id === inst.id ? 'activa' : ''}">
                <span class="lista-instituciones__icono" data-tipo="${i.tipo}">${iconos.edificio}</span>
                <span class="lista-instituciones__texto"><strong>${i.nombre}</strong>
                  <small class="texto-tenue">${i.nombreTipo} · ${i.totalCursos} ${i.etiquetas.cursos.toLowerCase()} · riesgo &lt; ${i.politica.umbralRiesgo}%</small></span>
                ${i.id === inst.id
                  ? html`<span class="insignia insignia--primario">Activa</span>`
                  : html`<button type="button" class="boton boton--fantasma boton--chico" data-activar="${i.id}">Usar</button>`}
              </li>`)}
          </ul>
          <p class="texto-mini texto-tenue">Cada institución tiene su propia estructura, aulas, horarios y política (modelo multi-institución).</p>
        </section>
      </div>`;

    const form = this.raiz.querySelector('#form-politica');
    const salida = this.raiz.querySelector('#salida-umbral');
    form.umbralRiesgo.addEventListener('input', (e) => { salida.value = e.target.value; });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const error = form.querySelector('.dialogo__error');
      error.hidden = true;
      try {
        await this.actualizarPolitica.ejecutar({
          institucionId: inst.id,
          umbralRiesgo: Number(form.umbralRiesgo.value),
          tardanzaCuentaComoAsistencia: form.tardanzaCuentaComoAsistencia.checked,
          tardanzasPorFalta: Number(form.tardanzasPorFalta.value),
        });
        await this.contexto.recargar();
        notificar('Política de asistencia guardada. Las estadísticas se recalculan con las nuevas reglas.', 'exito');
        this.render();
      } catch (err) {
        error.textContent = mensajeDeError(err);
        error.hidden = false;
      }
    });

    this.raiz.querySelectorAll('[data-activar]').forEach((b) => b.addEventListener('click', async () => {
      await this.contexto.seleccionar(b.dataset.activar);
      notificar(`Ahora trabajas en ${this.contexto.activa.nombre}.`, 'info');
      this.render();
    }));

    this.raiz.querySelector('[data-accion="nueva"]').addEventListener('click', () => this.#nueva());
  }

  async #nueva() {
    const nueva = await abrirDialogo({
      titulo: 'Nueva institución',
      cuerpo: html`
        ${campos([{ name: 'nombre', label: 'Nombre', required: true, minlength: 3, maxlength: 90, placeholder: 'Ej.: Colegio Nuevo Horizonte' }])}
        <fieldset class="campo selector-tipo">
          <legend>Tipo (define el vocabulario y las reglas)</legend>
          <label><input type="radio" name="tipo" value="colegio" checked><span><strong>Colegio / unidad educativa</strong><small>Niveles, años de escolaridad, paralelos y gestión.</small></span></label>
          <label><input type="radio" name="tipo" value="universidad"><span><strong>Universidad / instituto</strong><small>Facultades, carreras, semestres, materias y grupos.</small></span></label>
        </fieldset>`,
      acciones: [{ texto: 'Cancelar', valor: 'cancelar' }, { texto: 'Crear', valor: 'enviar', variante: 'primario' }],
      alEnviar: (fd) => this.crearInstitucion.ejecutar({ nombre: fd.get('nombre'), tipo: fd.get('tipo') }),
    });
    if (nueva && typeof nueva === 'object') {
      await this.contexto.seleccionar(nueva.id);
      notificar(`Se creó ${nueva.nombre}. Ahora configura su estructura académica.`, 'exito');
      this.navegar('#/estructura');
    }
  }
}
