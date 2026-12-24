import { html } from '../util/html.js';
import { iconos } from '../util/iconos.js';
import {
  ESTADOS, ETIQUETAS_ESTADO, alertas, diaMes, fechaDia, formatearFecha, hora, nombreMes, pct, placa, plural,
} from '../util/formato.js';
import { boton, cabecera, franja, selector, vacio } from '../util/ui.js';
import { mensajeDeError } from '../util/errores.js';
import { confirmar } from '../componentes/dialogo.js';
import { notificar } from '../componentes/notificaciones.js';

const DIAS = ['', 'lu', 'ma', 'mi', 'ju', 'vi', 'sá', 'do'];
const diaSemana = (iso) => DIAS[new Date(`${iso}T00:00:00Z`).getUTCDay() || 7];

const PISTAS = { atraso: 'Hora de llegada (opcional)', falta: 'Aviso de la familia (opcional)', licencia: 'Motivo de la licencia' };

/** Paralelos que el rol puede elegir: la maestra solo los suyos. */
const paralelosVisibles = (contexto) => (contexto.rol === 'maestro' ? contexto.misParalelos : contexto.unidad.paralelos);

/** Paralelo que corresponde mostrar: el pedido si el rol puede verlo; si no, el primero que le toca. */
const paraleloInicial = (contexto, id) => {
  const visibles = paralelosVisibles(contexto);
  return visibles.some((p) => p.id === id) ? id : visibles[0]?.id;
};

/** Pasar lista: la tarea diaria de la maestra o el maestro (también la usa regencia). */
export class PaginaLista {
  constructor({ cu, contexto, navegar }) {
    this.cu = cu; this.contexto = contexto; this.navegar = navegar;
    this.cambiosSinGuardar = false;
  }

  async montar(raiz, { id, consulta }) {
    this.raiz = raiz;
    this.paraleloId = paraleloInicial(this.contexto, id);
    if (!this.paraleloId) {
      raiz.innerHTML = vacio('No tienes un paralelo asignado.');
      return;
    }
    this.#escuchar();
    try {
      await this.cargar(consulta.fecha ?? null);
    } catch (error) {
      if (error.campo !== 'fecha' || !consulta.fecha) throw error;
      notificar(error.message, 'error');
      await this.cargar();
    }
  }

  async puedeSalir() {
    if (!this.cambiosSinGuardar) return true;
    return confirmar({ titulo: 'Lista sin guardar', mensaje: 'Marcaste asistencia que todavía no guardaste. ¿Salir y descartar los cambios?', textoConfirmar: 'Descartar y salir', peligro: true });
  }

  async cargar(fecha = null) {
    this.lista = await this.cu.obtenerLista.ejecutar({ paraleloId: this.paraleloId, fecha });
    this.cambiosSinGuardar = false;
    this.render();
  }

  render() {
    const l = this.lista;
    const p = l.paralelo;
    const esMaestro = this.contexto.rol === 'maestro';
    this.contexto.migas(esMaestro ? [] : [{ texto: 'Hoy', href: '#/hoy' }]);
    document.title = `Lista ${p.nombreCompleto} · Asistencia escolar`;
    const visibles = paralelosVisibles(this.contexto);
    const tomada = l.estado === 'registrada';
    const dia = fechaDia(l.fecha);

    this.raiz.innerHTML = html`
      ${cabecera({
        antes: placa(p, true),
        titulo: tomada ? 'Lista tomada' : 'Pasar lista',
        meta: `${l.fecha === l.hoy ? 'Hoy, ' : ''}${dia}${tomada ? `. Guardada a las ${hora(l.registradaEn)} por ${l.registradaPor}` : esMaestro ? '' : `. ${p.maestro.nombre}`}.`,
        acciones: visibles.length > 1 ? selector({ id: 'paralelo', etiqueta: 'Curso', valor: p.id, opciones: visibles.map((x) => ({ valor: x.id, texto: `${x.nombre} · ${x.nivelCorto}` })) }) : null,
      })}

      <nav class="dias" aria-label="Día de la lista">${this.#dias().map((x) => html`<a class="dia ${x.fecha === l.fecha ? 'dia--activo' : ''} ${x.registrada ? '' : 'dia--falta'}"
        href="#/lista/${p.id}?fecha=${x.fecha}" ${x.fecha === l.fecha ? 'aria-current="date"' : ''}><strong>${x.fecha === l.hoy ? 'Hoy' : formatearFecha(x.fecha, { weekday: 'short', day: 'numeric' }).replace(/[.,]/g, '')}</strong><small>${x.registrada ? 'Tomada' : 'Sin tomar'}</small></a>`)}</nav>

      ${l.editable
        ? html`<p class="ayuda-lista">${tomada ? 'Si algo cambió, corrige la marca y vuelve a guardar.' : html`Todos empiezan como presentes. <strong>Marca solo a quien faltó, llegó tarde o tiene licencia.</strong>`}</p>`
        : html`<p class="aviso">${iconos.candado}<span>${l.motivoBloqueo}</span></p>`}

      <ol class="alumnos" id="filas">${l.estudiantes.map((e, i) => this.#fila(e, i))}</ol>

      ${l.editable ? html`
        <div class="barra-guardar no-imprimir">
          <p class="conteos" id="conteos" aria-live="polite"></p>
          ${boton({ texto: tomada ? 'Guardar cambios' : 'Guardar lista', icono: 'check', accion: 'guardar', variante: 'primario', deshabilitado: tomada })}
        </div>` : html`<p class="conteos" id="conteos"></p>`}`;

    // En el celular la tira de días se desliza: el día abierto queda siempre a la vista.
    const tira = this.raiz.querySelector('.dias');
    const activo = tira.querySelector('.dia--activo');
    tira.scrollLeft = activo.offsetLeft - tira.offsetLeft - (tira.clientWidth - activo.offsetWidth) / 2;
    this.#actualizarConteos();
  }

  /** Los últimos cinco días de clases y, si se abrió uno anterior, también ese. De más antiguo a hoy. */
  #dias() {
    const { diasRecientes, fecha } = this.lista;
    return diasRecientes.filter((x, i) => i < 5 || x.fecha === fecha || !x.registrada).toReversed();
  }

  #fila(e, i) {
    const editable = this.lista.editable;
    return html`<li class="alumno alumno--${e.estado}" data-id="${e.id}">
      <span class="alumno__numero" aria-hidden="true">${i + 1}</span>
      <span class="alumno__nombre"><a href="#/estudiante/${e.id}">${e.nombre}</a>${alertas(e.alertas.slice(0, 1))}</span>
      <div class="marcar" role="radiogroup" aria-label="Asistencia de ${e.nombre}">
        ${ESTADOS.map((est) => html`<button type="button" role="radio" class="marcar__opcion marcar__opcion--${est}" data-estado="${est}"
          aria-checked="${e.estado === est}" tabindex="${e.estado === est ? 0 : -1}" ${editable ? '' : 'disabled'}>${ETIQUETAS_ESTADO[est]}</button>`)}
      </div>
      ${e.estado === 'presente' ? '' : html`<div class="alumno__nota">${editable
        ? html`<input class="nota" type="text" maxlength="120" value="${e.nota}" placeholder="${PISTAS[e.estado]}" aria-label="${PISTAS[e.estado]}, ${e.nombre}" ${e.estado === 'licencia' ? 'required' : ''}><small class="error-fila" role="alert"></small>`
        : (e.nota ? html`<span class="texto-tenue">${e.nota}</span>` : '')}</div>`}
    </li>`;
  }

  #actualizarConteos() {
    const c = { presente: 0, atraso: 0, falta: 0, licencia: 0 };
    this.lista.estudiantes.forEach((e) => { c[e.estado] += 1; });
    this.raiz.querySelector('#conteos').innerHTML = html`
      <span><b>${c.presente}</b> ${c.presente === 1 ? 'presente' : 'presentes'}</span>
      ${c.atraso ? html`<span class="texto-alerta"><b>${c.atraso}</b> ${c.atraso === 1 ? 'atraso' : 'atrasos'}</span>` : ''}
      ${c.falta ? html`<span class="texto-peligro"><b>${c.falta}</b> ${c.falta === 1 ? 'falta' : 'faltas'}</span>` : ''}
      ${c.licencia ? html`<span><b>${c.licencia}</b> ${c.licencia === 1 ? 'licencia' : 'licencias'}</span>` : ''}`;
    const guardar = this.raiz.querySelector('[data-accion="guardar"]');
    if (guardar && this.cambiosSinGuardar) guardar.disabled = false;
  }

  #marcar(li, estado, conTeclado = false) {
    const e = this.lista.estudiantes.find((x) => x.id === li.dataset.id);
    if (e.estado === estado) return;
    e.estado = estado;
    e.nota = estado === 'licencia' && e.licencia ? e.licencia : '';
    li.outerHTML = this.#fila(e, this.lista.estudiantes.indexOf(e)).toString();
    this.cambiosSinGuardar = true;
    this.#actualizarConteos();
    const nueva = this.raiz.querySelector(`li[data-id="${e.id}"]`);
    // La licencia pide su motivo: el cursor va directo a escribirlo.
    (estado === 'licencia' && !conTeclado ? nueva.querySelector('.nota') : nueva.querySelector(`[data-estado="${estado}"]`))?.focus();
  }

  #escuchar() {
    this.raiz.addEventListener('click', async (ev) => {
      const opcion = ev.target.closest('[data-estado]');
      if (opcion && !opcion.disabled) this.#marcar(opcion.closest('li'), opcion.dataset.estado);
      else if (ev.target.closest('[data-accion="guardar"]')) await this.#guardar(ev.target.closest('button'));
    });
    // Grupo de opciones: las flechas cambian la marca, Tab pasa al siguiente estudiante.
    this.raiz.addEventListener('keydown', (ev) => {
      const opcion = ev.target.closest('[data-estado]');
      const paso = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[ev.key];
      if (!opcion || !paso) return;
      ev.preventDefault();
      const i = ESTADOS.indexOf(opcion.dataset.estado);
      this.#marcar(opcion.closest('li'), ESTADOS[(i + paso + ESTADOS.length) % ESTADOS.length], true);
    });
    this.raiz.addEventListener('input', (ev) => {
      if (!ev.target.classList.contains('nota')) return;
      const li = ev.target.closest('li');
      this.lista.estudiantes.find((x) => x.id === li.dataset.id).nota = ev.target.value;
      li.querySelector('.error-fila').textContent = '';
      ev.target.removeAttribute('aria-invalid');
      this.cambiosSinGuardar = true;
      this.#actualizarConteos();
    });
    this.raiz.addEventListener('change', async (ev) => {
      if (ev.target.id !== 'paralelo') return;
      const destino = `#/lista/${ev.target.value}`;
      if (!(await this.puedeSalir())) {
        ev.target.value = this.paraleloId;
        return;
      }
      this.cambiosSinGuardar = false;
      this.navegar(destino);
    });
  }

  async #guardar(btn) {
    btn.disabled = true;
    try {
      const r = await this.cu.guardarLista.ejecutar({
        paraleloId: this.paraleloId, fecha: this.lista.fecha, actor: this.contexto.actor,
        registros: this.lista.estudiantes.map((e) => ({ estudianteId: e.id, estado: e.estado, nota: e.nota })),
      });
      notificar(`Lista guardada: ${plural(r.conteo.falta, 'falta')} y ${plural(r.conteo.atraso, 'atraso')}.`, 'exito');
      await this.contexto.recargar();
      await this.cargar(this.lista.fecha);
    } catch (error) {
      btn.disabled = false;
      const ids = error.detalles?.estudiantes ?? [];
      ids.forEach((id) => {
        const li = this.raiz.querySelector(`li[data-id="${id}"]`);
        const msg = li?.querySelector('.error-fila');
        if (msg) msg.textContent = 'Escribe el motivo de la licencia.';
        li?.querySelector('.nota')?.setAttribute('aria-invalid', 'true');
      });
      this.raiz.querySelector(`li[data-id="${ids[0]}"] .nota`)?.focus();
      notificar(mensajeDeError(error), 'error');
    }
  }
}

/** Registro mensual de un paralelo: el cuadro de asistencia del mes. */
export class PaginaRegistro {
  constructor({ cu, contexto, navegar }) { this.cu = cu; this.contexto = contexto; this.navegar = navegar; }

  async montar(raiz, { id, consulta }) {
    const paraleloId = paraleloInicial(this.contexto, id);
    if (!paraleloId) {
      raiz.innerHTML = vacio('No tienes un paralelo asignado.');
      return;
    }
    const r = await this.cu.registroMensual.ejecutar({ paraleloId, mes: consulta.mes ?? null });
    const p = r.paralelo;
    this.contexto.migas([]);
    document.title = `Registro ${p.nombreCompleto} ${r.mes} · Asistencia escolar`;
    const visibles = paralelosVisibles(this.contexto);
    const minimo = this.contexto.unidad.reglas.asistenciaMinima;

    raiz.innerHTML = html`
      ${cabecera({
        antes: placa(p, true),
        titulo: `Registro de ${nombreMes(r.mes).toLowerCase()}`,
        meta: p.maestro.nombre,
        acciones: html`
          ${visibles.length > 1 ? selector({ id: 'paralelo', etiqueta: 'Curso', valor: p.id, opciones: visibles.map((x) => ({ valor: x.id, texto: `${x.nombre} · ${x.nivelCorto}` })) }) : ''}
          ${selector({ id: 'mes', etiqueta: 'Mes', valor: r.mes, opciones: r.meses.map((m) => ({ valor: m, texto: nombreMes(m) })) })}
          ${boton({ texto: 'Excel', icono: 'descargar', accion: 'excel' })}
          ${boton({ texto: 'Imprimir', icono: 'impresora', accion: 'imprimir' })}`,
      })}
      ${franja([
        { valor: pct(r.resumen.porcentaje), etiqueta: 'De asistencia' },
        { valor: r.resumen.falta, etiqueta: r.resumen.falta === 1 ? 'Falta' : 'Faltas' },
        { valor: r.resumen.atraso, etiqueta: r.resumen.atraso === 1 ? 'Atraso' : 'Atrasos' },
        { valor: r.resumen.diasDeClases, etiqueta: 'Días de clases' },
      ])}
      ${r.resumen.listasPendientes ? html`<p class="aviso no-imprimir">${iconos.reloj}<span>${plural(r.resumen.listasPendientes, 'día', 'días')} del mes sin lista. ${boton({ texto: 'Pasar lista', href: `#/lista/${p.id}`, variante: 'fantasma' })}</span></p>` : ''}

      <section class="hoja" aria-labelledby="titulo-hoja">
        <header class="hoja__encabezado">
          <div>
            <h2 id="titulo-hoja">${r.unidad.nombre} · SIE ${r.unidad.codigoSie}</h2>
            <p class="texto-tenue">${p.nivelNombre} · Gestión ${r.unidad.gestion} · Registro de ${nombreMes(r.mes).toLowerCase()}</p>
          </div>
          <dl class="hoja__datos"><dt>Paralelo</dt><dd>${p.nombreCompleto}</dd><dt>${p.nivel === 'secundaria' ? 'Asesor/a' : 'Maestra/o'}</dt><dd>${p.maestro.nombre}</dd></dl>
        </header>
        ${r.filas.length === 0 ? vacio('El paralelo no tiene estudiantes inscritos este mes.') : html`
        <div class="tabla-scroll" tabindex="0" role="region" aria-labelledby="titulo-hoja">
          <table class="tabla tabla--planilla">
            <thead><tr>
              <th scope="col" class="fijo fijo-1">N.º</th><th scope="col" class="fijo fijo-3 izq">Apellidos y nombres</th>
              ${r.dias.map((x) => html`<th scope="col" class="${x.futura ? 'col-futura' : ''}" title="${formatearFecha(x.fecha)}">${Number(x.fecha.slice(8))}<small>${diaSemana(x.fecha)}</small></th>`)}
              <th scope="col" class="col-total">P</th><th scope="col">A</th><th scope="col">F</th><th scope="col">L</th>
              <th scope="col">%</th><th scope="col" class="izq no-imprimir">Alertas</th>
            </tr></thead>
            <tbody>${r.filas.map((f, i) => html`<tr class="${f.estudiante.activo ? '' : 'fila--retirada'}">
              <td class="fijo fijo-1">${i + 1}</td>
              <th scope="row" class="fijo fijo-3 izq"><a href="#/estudiante/${f.estudiante.id}">${f.estudiante.nombre}</a></th>
              ${f.marcas.map((m) => html`<td>${m && m !== '—' ? html`<span class="marca marca--${m.toLowerCase()}">${m}</span>` : html`<span class="texto-tenue">${m || '·'}</span>`}</td>`)}
              <td class="col-total">${f.conteo.presente}</td><td>${f.conteo.atraso}</td><td>${f.conteo.falta}</td><td>${f.conteo.licencia}</td>
              <td class="pct ${f.porcentaje !== null && f.porcentaje < minimo ? 'texto-peligro' : ''}">${pct(f.porcentaje)}</td>
              <td class="izq no-imprimir">${f.estudiante.activo ? alertas(f.alertas, 1) : html`<span class="texto-tenue texto-chico">Retirado ${diaMes(f.estudiante.retiro.fecha)}</span>`}</td>
            </tr>`)}</tbody>
          </table>
        </div>`}
        <div class="leyenda">
          <span><span class="marca marca--p">P</span>Presente</span>
          <span><span class="marca marca--a">A</span>Atraso</span>
          <span><span class="marca marca--f">F</span>Falta</span>
          <span><span class="marca marca--l">L</span>Licencia (no se computa)</span>
          ${r.noLectivos.map((n) => html`<span class="texto-tenue">Sin clases ${n.desde === n.hasta ? diaMes(n.desde) : `${diaMes(n.desde)}–${diaMes(n.hasta)}`}: ${n.motivo}</span>`)}
        </div>
      </section>`;

    raiz.addEventListener('change', (e) => {
      if (e.target.id === 'mes') this.navegar(`#/registro/${p.id}?mes=${e.target.value}`);
      if (e.target.id === 'paralelo') this.navegar(`#/registro/${e.target.value}?mes=${r.mes}`);
    });
    raiz.addEventListener('click', async (e) => {
      const accion = e.target.closest('[data-accion]')?.dataset.accion;
      if (accion === 'imprimir') window.print();
      if (accion === 'excel') {
        try {
          const x = await this.cu.exportarCsv.ejecutar({ reporte: 'registro', paraleloId: p.id, mes: r.mes });
          notificar(`Se descargó ${x.nombreArchivo}.`, 'exito');
        } catch (error) {
          notificar(mensajeDeError(error), 'error');
        }
      }
    });
  }
}
