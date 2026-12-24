import { html } from '../util/html.js';
import { iconos } from '../util/iconos.js';
import {
  ETIQUETAS_ESTADO, LETRAS, alertas, contacto, diaMes, etiqueta, familiar, fechaHora, fechaLarga, formatearFecha, llamar, mesCorto, pct, placa, plural, telefono,
} from '../util/formato.js';
import { boton, cabecera, firmas, franja, selector, vacio } from '../util/ui.js';
import { mensajeDeError } from '../util/errores.js';
import { abrirDialogo, campos, confirmar } from '../componentes/dialogo.js';
import { notificar } from '../componentes/notificaciones.js';
import { dialogoAbrirSeguimiento } from './regencia.js';

const opcionesTrimestre = (trimestres) => trimestres.map((t) => ({ valor: t.numero, texto: `${t.nombre}${t.cerrado ? ' · cerrado' : ''}` }));

/** Resumen de dirección: asistencia por nivel y paralelo en el trimestre. */
export class PaginaResumen {
  constructor({ cu, contexto, navegar }) { this.cu = cu; this.contexto = contexto; this.navegar = navegar; }

  async montar(raiz, { consulta }) {
    const r = await this.cu.resumenUnidad.ejecutar({ trimestre: consulta.trimestre ?? null });
    document.title = 'Resumen · Asistencia escolar';
    const t = r.totales;
    const minimo = r.reglas.asistenciaMinima;

    raiz.innerHTML = html`
      ${cabecera({
        titulo: 'Asistencia del colegio',
        meta: `${r.trimestre.nombre}, del ${diaMes(r.trimestre.inicio)} al ${diaMes(r.trimestre.fin)}${r.trimestre.cerrado ? ' (cerrado)' : ''}.`,
        acciones: selector({ id: 'trimestre', etiqueta: 'Trimestre', valor: r.trimestre.numero, opciones: opcionesTrimestre(r.trimestres) }),
      })}
      ${franja([
        { valor: pct(t.porcentaje), etiqueta: 'De asistencia' },
        { valor: t.inscritos, etiqueta: 'Estudiantes' },
        { valor: t.conAlerta, etiqueta: 'Con alertas', tono: t.conAlerta ? 'alerta' : null },
        { valor: t.enSeguimiento, etiqueta: 'En seguimiento' },
      ])}
      ${r.niveles.map((n) => html`
        <section class="seccion" aria-labelledby="nivel-${n.clave}">
          <h2 id="nivel-${n.clave}">${n.corto}</h2>
          <ul class="renglones">${n.paralelos.map((p) => {
            const bajo = p.porcentaje !== null && p.porcentaje < minimo;
            return html`<li class="renglon">
              ${placa(p)}
              <div class="renglon__datos">
                <span><strong>${p.maestro.nombre}</strong> <span class="texto-tenue">con ${plural(p.inscritos, 'estudiante')}</span></span>
                <span class="medida"><span class="barra ${bajo ? 'barra--baja' : ''}"><i style="width:${p.porcentaje ?? 0}%"></i></span><strong class="${bajo ? 'texto-peligro' : ''}">${pct(p.porcentaje)}</strong></span>
                ${p.conAlerta || p.listasPendientes ? html`<span class="alertas">${p.conAlerta ? etiqueta({ texto: `${p.conAlerta} con alerta`, tono: 'alerta' }) : ''}${p.listasPendientes ? etiqueta({ texto: p.listasPendientes === 1 ? 'Falta 1 lista' : `Faltan ${p.listasPendientes} listas`, tono: 'alerta' }) : ''}</span>` : ''}
              </div>
              <div class="renglon__acciones">${boton({ texto: 'Ver trimestre', href: `#/centralizador?paralelo=${p.id}&trimestre=${r.trimestre.numero}` })}</div>
            </li>`;
          })}</ul>
        </section>`)}`;
    raiz.querySelector('#trimestre').addEventListener('change', (e) => this.navegar(`#/resumen?trimestre=${e.target.value}`));
  }
}

/** Centralizador trimestral: documento oficial que dirección firma al cerrar el trimestre. */
export class PaginaCentralizador {
  constructor({ cu, contexto, navegar }) { this.cu = cu; this.contexto = contexto; this.navegar = navegar; }

  async montar(raiz, { consulta }) {
    this.raiz = raiz;
    this.paraleloId = consulta.paralelo ?? this.contexto.unidad.paralelos[0]?.id;
    this.trimestre = consulta.trimestre ? Number(consulta.trimestre) : null;
    raiz.addEventListener('click', (e) => this.#alHacerClic(e));
    raiz.addEventListener('change', (e) => {
      if (e.target.id === 'paralelo') this.navegar(`#/centralizador?paralelo=${e.target.value}&trimestre=${this.c.trimestre.numero}`);
      if (e.target.id === 'trimestre') this.navegar(`#/centralizador?paralelo=${this.paraleloId}&trimestre=${e.target.value}`);
    });
    await this.cargar();
  }

  async cargar() {
    const c = await this.cu.centralizador.ejecutar({ paraleloId: this.paraleloId, trimestre: this.trimestre });
    this.c = c;
    const p = c.paralelo;
    const t = c.trimestre;
    this.contexto.migas([]);
    document.title = `Centralizador ${p.nombreCompleto} T${t.numero} · Asistencia escolar`;
    const terminado = c.hoy >= t.fin;
    const minimo = c.reglas.asistenciaMinima;

    this.raiz.innerHTML = html`
      ${cabecera({
        antes: placa(p, true),
        titulo: `Centralizador del ${t.nombre.toLowerCase()}`,
        meta: `${p.maestro.nombre}, del ${diaMes(t.inicio)} al ${diaMes(t.fin)}`,
        acciones: html`
          ${selector({ id: 'paralelo', etiqueta: 'Curso', valor: p.id, opciones: this.contexto.unidad.paralelos.map((x) => ({ valor: x.id, texto: `${x.nombre} · ${x.nivelCorto}` })) })}
          ${selector({ id: 'trimestre', etiqueta: 'Trimestre', valor: t.numero, opciones: opcionesTrimestre(c.trimestres) })}
          ${boton({ texto: 'Excel', icono: 'descargar', accion: 'excel' })}
          ${boton({ texto: 'Imprimir', icono: 'impresora', accion: 'imprimir' })}
          ${this.contexto.rol === 'direccion' && !t.cerrado && terminado ? boton({ texto: 'Cerrar trimestre', icono: 'candado', accion: 'cerrar', variante: 'primario' }) : ''}`,
      })}
      ${t.cerrado
        ? html`<p class="aviso no-imprimir">${iconos.candado}<span>Trimestre cerrado por ${t.cerradoPor} el ${fechaHora(t.cerradoEn)}. La asistencia ya no se puede modificar.</span></p>`
        : html`<p class="aviso no-imprimir">${iconos.reloj}<span>${terminado
          ? 'Las clases del trimestre terminaron: revisa que no falten listas y ciérralo para que el centralizador sea oficial.'
          : `El trimestre sigue en curso hasta el ${fechaLarga(t.fin)}. Este centralizador es provisional.`}${c.resumen.listasPendientes ? ` Faltan ${plural(c.resumen.listasPendientes, 'lista')} de este paralelo.` : ''}</span></p>`}
      ${franja([
        { valor: pct(c.resumen.porcentaje), etiqueta: 'De asistencia' },
        { valor: c.resumen.falta, etiqueta: c.resumen.falta === 1 ? 'Falta' : 'Faltas' },
        { valor: c.resumen.bajoMinimo, etiqueta: `Por debajo de ${minimo} %`, tono: c.resumen.bajoMinimo ? 'peligro' : null },
      ])}
      <section class="hoja" aria-labelledby="titulo-hoja">
        <header class="hoja__encabezado">
          <div>
            <h2 id="titulo-hoja">${c.unidad.nombre}</h2>
            <p class="texto-tenue">SIE ${c.unidad.codigoSie} · ${c.unidad.distrito} · Gestión ${c.unidad.gestion}</p>
            <p class="texto-tenue">${p.nivelNombre} · Centralizador de asistencia del ${t.nombre.toLowerCase()}</p>
          </div>
          <dl class="hoja__datos"><dt>Paralelo</dt><dd>${p.nombreCompleto} · ${p.turnoNombre.toLowerCase()}</dd><dt>${p.nivel === 'secundaria' ? 'Asesor/a' : 'Maestra/o'}</dt><dd>${p.maestro.nombre}</dd></dl>
        </header>
        <div class="tabla-scroll" tabindex="0" role="region" aria-labelledby="titulo-hoja"><table class="tabla tabla--planilla tabla--centralizador">
          <thead>
            <tr><th scope="col" rowspan="2" class="fijo fijo-1">N.º</th><th scope="col" rowspan="2" class="fijo fijo-3 izq">Apellidos y nombres</th><th scope="col" rowspan="2" class="izq">RUDE</th>
              <th scope="colgroup" colspan="${c.meses.length}">Días asistidos por mes</th><th scope="colgroup" colspan="4">Total del trimestre</th>
              <th scope="col" rowspan="2">%</th><th scope="col" rowspan="2" class="izq">Observación</th></tr>
            <tr>${c.meses.map((m) => html`<th scope="col">${mesCorto(m.mes)}<small>${m.dias} d</small></th>`)}
              <th scope="col" class="col-total">P</th><th scope="col">A</th><th scope="col">F</th><th scope="col">L</th></tr>
          </thead>
          <tbody>${c.filas.map((f, i) => html`<tr class="${f.estudiante.activo ? '' : 'fila--retirada'}">
            <td class="fijo fijo-1">${i + 1}</td>
            <th scope="row" class="fijo fijo-3 izq"><a href="#/estudiante/${f.estudiante.id}">${f.estudiante.nombre}</a></th>
            <td class="izq codigo">${f.estudiante.rude}</td>
            ${f.porMes.map((m) => html`<td>${m.asistidos}</td>`)}
            <td class="col-total">${f.total.presente}</td><td>${f.total.atraso}</td><td>${f.total.falta}</td><td>${f.total.licencia}</td>
            <td class="pct ${f.bajo ? 'texto-peligro' : ''}">${pct(f.total.porcentaje)}</td>
            <td class="izq texto-chico">${f.observacion ?? ''}</td>
          </tr>`)}</tbody>
        </table></div>
        <div class="leyenda">
          <span>P presente · A atraso (cuenta como asistencia) · F falta · L licencia (no se computa)</span>
          <span>% = (P + A) / (P + A + F)</span>
        </div>
        ${firmas({
          personas: [{ nombre: p.maestro.nombre, cargo: p.nivel === 'secundaria' ? 'Asesor/a de curso' : 'Maestra/o de grado' }, { nombre: c.unidad.director, cargo: 'Dirección' }],
          emitidoEl: fechaLarga(c.hoy),
          codigo: c.codigoVerificacion,
          valido: t.cerrado,
          sello: t.cerrado ? { texto: 'Cerrado', detalle: fechaLarga(t.cerradoEn.slice(0, 10)) } : null,
        })}
      </section>`;
  }

  async #alHacerClic(e) {
    const accion = e.target.closest('[data-accion]')?.dataset.accion;
    if (!accion) return;
    try {
      if (accion === 'imprimir') window.print();
      if (accion === 'excel') {
        const r = await this.cu.exportarCsv.ejecutar({ reporte: 'centralizador', paraleloId: this.paraleloId, trimestre: this.c.trimestre.numero });
        notificar(`Se descargó ${r.nombreArchivo}.`, 'exito');
      }
      if (accion === 'cerrar') {
        const ok = await confirmar({
          titulo: `Cerrar el ${this.c.trimestre.nombre.toLowerCase()}`,
          mensaje: 'Se cierra para todos los paralelos: ninguna lista del trimestre se podrá modificar y los centralizadores quedan oficiales.',
          textoConfirmar: 'Cerrar trimestre',
        });
        if (!ok) return;
        await this.cu.cerrarTrimestre.ejecutar({ numero: this.c.trimestre.numero, actor: this.contexto.actor });
        notificar('Trimestre cerrado. Los centralizadores ya son oficiales.', 'exito');
        await this.contexto.recargar();
        await this.cargar();
      }
    } catch (error) {
      notificar(mensajeDeError(error), 'error');
    }
  }
}

/** Padrón de estudiantes con su contacto y alertas. */
export class PaginaEstudiantes {
  constructor({ cu, contexto, navegar }) { this.cu = cu; this.contexto = contexto; this.navegar = navegar; }

  async montar(raiz, { consulta }) {
    this.raiz = raiz;
    this.consulta = consulta;
    raiz.addEventListener('click', (e) => this.#alHacerClic(e));
    raiz.addEventListener('change', (e) => {
      if (e.target.id === 'paralelo' || e.target.id === 'retirados') this.#navegar();
    });
    raiz.addEventListener('submit', (e) => { e.preventDefault(); this.#navegar(); });
    await this.cargar();
  }

  #navegar() {
    const f = new URLSearchParams();
    const paralelo = this.raiz.querySelector('#paralelo').value;
    const q = this.raiz.querySelector('#buscar').value.trim();
    if (paralelo) f.set('paralelo', paralelo);
    if (q) f.set('q', q);
    if (this.raiz.querySelector('#retirados').checked) f.set('retirados', '1');
    this.navegar(`#/estudiantes${f.size ? `?${f}` : ''}`);
  }

  async cargar() {
    const { paralelo = '', q = '', retirados } = this.consulta;
    const r = await this.cu.listarEstudiantes.ejecutar({ paraleloId: paralelo || null, busqueda: q, incluirRetirados: Boolean(retirados) });
    this.r = r;
    document.title = 'Estudiantes · Asistencia escolar';

    this.raiz.innerHTML = html`
      ${cabecera({
        titulo: 'Estudiantes',
        meta: `${plural(r.total, 'estudiante')}${paralelo || q ? '' : ' en el colegio'}`,
        acciones: boton({ texto: 'Inscribir estudiante', icono: 'mas', accion: 'nuevo', variante: 'primario' }),
      })}
      <form class="filtros-barra" role="search">
        <label class="buscador">${iconos.buscar}<input type="search" id="buscar" value="${q}" placeholder="Buscar por nombre o familiar" aria-label="Buscar estudiante"></label>
        ${selector({ id: 'paralelo', etiqueta: 'Curso', valor: paralelo, opciones: [{ valor: '', texto: 'Todos los cursos' }, ...this.contexto.unidad.paralelos.map((x) => ({ valor: x.id, texto: `${x.nombre} · ${x.nivelCorto}` }))] })}
        <label class="campo campo--check"><input type="checkbox" id="retirados" ${retirados ? 'checked' : ''}><span>Incluir retirados</span></label>
      </form>
      ${r.filas.length === 0 ? vacio('No hay estudiantes con esa búsqueda.') : html`
        <ul class="renglones">${r.filas.map((e) => html`<li class="renglon ${e.activo ? '' : 'renglon--retirado'}">
          ${e.paralelo ? placa(e.paralelo) : html`<span></span>`}
          <div class="renglon__datos"><a class="renglon__nombre" href="#/estudiante/${e.id}">${e.nombre}</a>
            ${e.activo ? alertas(e.alertas, 2) : html`<span class="texto-tenue">Se retiró el ${diaMes(e.retiro.fecha)}</span>`}
            <span>${familiar(e.tutor)}</span></div>
          <div class="renglon__acciones">${llamar(e.tutor)}</div>
        </li>`)}</ul>`}`;
  }

  async #alHacerClic(e) {
    if (!e.target.closest('[data-accion="nuevo"]')) return;
    const u = this.contexto.unidad;
    const r = await abrirDialogo({
      titulo: 'Inscribir estudiante',
      cuerpo: campos([
        { name: 'paraleloId', label: 'Paralelo', type: 'select', required: true, placeholder: 'Selecciona…', value: this.consulta.paralelo ?? '', options: u.paralelos.map((p) => ({ value: p.id, label: p.nombreCompleto })) },
        { name: 'apellidos', label: 'Apellidos', required: true, maxlength: 60, autocomplete: 'off' },
        { name: 'nombres', label: 'Nombres', required: true, maxlength: 60, autocomplete: 'off' },
        { name: 'rude', label: 'Código RUDE', required: true, maxlength: 17, ayuda: 'Del Registro Único de Estudiantes (SIE).', autocomplete: 'off' },
        { name: 'fechaNacimiento', label: 'Fecha de nacimiento', type: 'date', required: true },
        { name: 'ingreso', label: 'Fecha de inscripción', type: 'date', required: true, value: u.hoy, min: u.inicio, max: u.fin },
        { name: 'tutorNombre', label: 'Madre, padre o tutor', required: true, maxlength: 60, autocomplete: 'off' },
        { name: 'tutorParentesco', label: 'Parentesco', type: 'select', required: true, placeholder: 'Selecciona…', options: this.r.parentescos.map((x) => ({ value: x, label: x })) },
        { name: 'tutorTelefono', label: 'Celular de contacto', type: 'tel', required: true, inputmode: 'numeric', maxlength: 10, placeholder: '71234567' },
      ]),
      acciones: [{ texto: 'Cancelar', valor: 'cancelar' }, { texto: 'Inscribir', valor: 'enviar', variante: 'primario' }],
      alEnviar: (fd) => this.cu.registrarEstudiante.ejecutar(Object.fromEntries(fd)),
    });
    if (r && typeof r === 'object') {
      notificar(`${r.nombre} quedó inscrito.`, 'exito');
      this.navegar(`#/estudiante/${r.id}`);
    }
  }
}

/** Ficha del estudiante: asistencia por trimestre, ausencias, licencias y seguimiento. */
export class PaginaEstudiante {
  constructor({ cu, contexto, navegar }) { this.cu = cu; this.contexto = contexto; this.navegar = navegar; }

  async montar(raiz, { id }) {
    this.raiz = raiz;
    this.id = id;
    raiz.addEventListener('click', (e) => this.#alHacerClic(e));
    await this.cargar();
  }

  async cargar() {
    const f = await this.cu.fichaEstudiante.ejecutar({ id: this.id });
    this.f = f;
    const e = f.estudiante;
    const rol = this.contexto.rol;
    this.contexto.migas(rol === 'maestro'
      ? [{ texto: 'Mi registro', href: `#/registro/${e.paraleloId}` }, { texto: e.nombre }]
      : [{ texto: 'Estudiantes', href: '#/estudiantes' }, { texto: e.nombre }]);
    document.title = `${e.nombre} · Asistencia escolar`;
    const abierto = f.seguimientos.find((s) => s.abierto);
    const minimo = f.reglas.asistenciaMinima;

    this.raiz.innerHTML = html`
      ${cabecera({
        antes: f.paralelo ? placa(f.paralelo, true) : null,
        titulo: e.nombre,
        meta: `${f.edad} años, RUDE ${e.rude}${e.activo ? '' : `. Se retiró el ${fechaLarga(e.retiro.fecha)}`}`,
        acciones: html`
          ${rol !== 'maestro' && e.activo && !abierto ? boton({ texto: 'Abrir seguimiento', accion: 'seguimiento' }) : ''}
          ${abierto ? boton({ texto: 'Ver seguimiento', icono: 'alerta', href: `#/seguimiento/${abierto.id}` }) : ''}
          ${rol === 'direccion' && e.activo ? boton({ texto: 'Registrar retiro', accion: 'retirar', variante: 'fantasma' }) : ''}`,
      })}
      ${f.alertas.length ? html`<p class="aviso aviso--alerta">${iconos.alerta}<span><strong>Alertas:</strong> ${f.alertas.map((a) => a.texto).join(' · ')}${abierto ? '. Tiene un seguimiento abierto.' : '.'}</span></p>` : ''}
      <div class="columnas">
        <section class="panel" aria-labelledby="t-datos">
          <h2 id="t-datos" class="titulo-seccion">Datos</h2>
          <dl class="ficha">
            <dt>Paralelo</dt><dd>${f.paralelo ? html`<a href="#/registro/${f.paralelo.id}">${f.paralelo.nombreCompleto}</a> · ${f.paralelo.turnoNombre.toLowerCase()}` : '—'}</dd>
            <dt>${f.paralelo?.nivel === 'secundaria' ? 'Asesor/a' : 'Maestra/o'}</dt><dd>${f.paralelo?.maestro.nombre ?? '—'}</dd>
            <dt>Nacimiento</dt><dd>${fechaLarga(e.fechaNacimiento)}</dd>
            <dt>Inscripción</dt><dd>${fechaLarga(e.ingreso)}</dd>
            ${e.retiro ? html`<dt>Retiro</dt><dd>${fechaLarga(e.retiro.fecha)}: ${e.retiro.motivo}</dd>` : ''}
            <dt>Familia</dt><dd>${contacto(e.tutor)}</dd>
          </dl>
        </section>
        <section class="panel" aria-labelledby="t-asistencia">
          <h2 id="t-asistencia" class="titulo-seccion">Asistencia de la gestión</h2>
          <table class="tabla tabla--compacta">
            <thead><tr><th scope="col" class="izq">Trimestre</th><th scope="col">Faltas</th><th scope="col">Atrasos</th><th scope="col">Licencias</th><th scope="col">Asistencia</th></tr></thead>
            <tbody>${f.trimestres.map((t) => html`<tr><th scope="row" class="izq">${['Primero', 'Segundo', 'Tercero'][t.numero - 1]}</th><td>${t.falta}</td><td>${t.atraso}</td><td>${t.licencia}</td>
              <td class="pct ${t.porcentaje !== null && t.porcentaje < minimo ? 'texto-peligro' : ''}">${pct(t.porcentaje)}</td></tr>`)}
              <tr class="fila--total"><th scope="row" class="izq">Todo el año</th><td>${f.gestion.falta}</td><td>${f.gestion.atraso}</td><td>${f.gestion.licencia}</td><td class="pct">${pct(f.gestion.porcentaje)}</td></tr>
            </tbody>
          </table>
          <h3 class="titulo-seccion titulo-seccion--chico">Últimos ${f.ultimosDias.length} días de clases</h3>
          <p class="tira">${f.ultimosDias.map((d) => html`<span class="marca marca--${LETRAS[d.estado].toLowerCase()}" title="${formatearFecha(d.fecha)}: ${ETIQUETAS_ESTADO[d.estado]}">${LETRAS[d.estado]}</span>`)}</p>
        </section>
      </div>
      <div class="columnas">
        <section class="panel" aria-labelledby="t-ausencias">
          <h2 id="t-ausencias" class="titulo-seccion">Faltas, atrasos y licencias recientes</h2>
          ${f.ausencias.length === 0 ? vacio('Asistió a todas las clases.') : html`<ul class="lista-fechas">${f.ausencias.map((a) => html`<li>
            <span class="marca marca--${LETRAS[a.estado].toLowerCase()}">${LETRAS[a.estado]}</span><span>${formatearFecha(a.fecha, { weekday: 'short', day: 'numeric', month: 'short' })}</span><span class="texto-tenue">${a.nota}</span></li>`)}</ul>`}
        </section>
        <section class="panel" aria-labelledby="t-seguimiento">
          <h2 id="t-seguimiento" class="titulo-seccion">Seguimiento y licencias</h2>
          ${f.seguimientos.length === 0 && f.licencias.length === 0 ? vacio('Sin seguimientos ni licencias en la gestión.') : html`<ul class="lista-fechas">
            ${f.seguimientos.map((s) => html`<li><span>${s.abierto ? etiqueta({ texto: 'Abierto', tono: 'alerta' }) : etiqueta({ texto: 'Cerrado', tono: 'neutro' })}</span>
              <span>${diaMes(s.abiertoEn)}</span><a href="#/seguimiento/${s.id}">${s.motivo}</a></li>`)}
            ${f.licencias.map((l) => html`<li><span>${etiqueta({ texto: 'Licencia', tono: 'info' })}</span>
              <span>${l.desde === l.hasta ? diaMes(l.desde) : `${diaMes(l.desde)} – ${diaMes(l.hasta)}`}</span><span>${l.motivo}</span></li>`)}
          </ul>`}
        </section>
      </div>`;
  }

  async #alHacerClic(ev) {
    const accion = ev.target.closest('[data-accion]')?.dataset.accion;
    if (!accion) return;
    const { f } = this;
    if (accion === 'seguimiento') {
      const r = await dialogoAbrirSeguimiento({ cu: this.cu, contexto: this.contexto, estudiante: f.estudiante, alertasActuales: f.alertas });
      if (r && typeof r === 'object') {
        await this.contexto.recargar();
        this.navegar(`#/seguimiento/${r.id}`);
      }
    } else if (accion === 'retirar') {
      const r = await abrirDialogo({
        titulo: 'Registrar retiro',
        cuerpo: html`<p class="texto-tenue">Desde esa fecha ${f.estudiante.nombres} deja de figurar en las listas. Su asistencia anterior se conserva.</p>${campos([
          { name: 'fecha', label: 'Fecha de retiro', type: 'date', required: true, value: f.hoy, max: f.hoy },
          { name: 'motivo', label: 'Motivo', required: true, minlength: 5, maxlength: 120, placeholder: 'Ej.: Traslado a otra unidad educativa' },
        ])}`,
        acciones: [{ texto: 'Cancelar', valor: 'cancelar' }, { texto: 'Registrar retiro', valor: 'enviar', variante: 'peligro' }],
        alEnviar: (fd) => this.cu.retirarEstudiante.ejecutar({ id: f.estudiante.id, fecha: fd.get('fecha'), motivo: fd.get('motivo') }),
      });
      if (r && typeof r === 'object') {
        notificar('Retiro registrado.', 'exito');
        await this.contexto.recargar();
        await this.cargar();
      }
    }
  }
}

/** Paralelos de la gestión y plantel de maestras y maestros. */
export class PaginaParalelos {
  constructor({ cu, contexto }) { this.cu = cu; this.contexto = contexto; }

  async montar(raiz) {
    this.raiz = raiz;
    raiz.addEventListener('click', (e) => this.#alHacerClic(e));
    await this.cargar();
  }

  async cargar() {
    const [r, maestros] = await Promise.all([this.cu.listarParalelos.ejecutar(), this.cu.listarMaestros.ejecutar()]);
    this.r = r;
    this.maestros = maestros;
    document.title = 'Cursos · Asistencia escolar';

    this.raiz.innerHTML = html`
      ${cabecera({
        titulo: 'Cursos',
        meta: `${plural(r.paralelos.length, 'paralelo')} y ${plural(maestros.length, 'maestra o maestro', 'maestras y maestros')}.`,
        acciones: html`${boton({ texto: 'Registrar maestra/o', icono: 'persona', accion: 'maestro' })}${boton({ texto: 'Abrir paralelo', icono: 'mas', accion: 'paralelo', variante: 'primario' })}`,
      })}
      <section class="seccion" aria-labelledby="t-paralelos">
        <h2 id="t-paralelos">Paralelos</h2>
        <ul class="renglones">${r.paralelos.map((p) => html`<li class="renglon">
          ${placa(p)}
          <div class="renglon__datos"><strong class="renglon__nombre">${p.maestro.nombre}</strong>
            <span class="texto-tenue">${plural(p.inscritos, 'estudiante')}, turno ${p.turnoNombre.toLowerCase()}${p.aula ? `, ${p.aula.toLowerCase()}` : ''}</span></div>
          <div class="renglon__acciones">${boton({ texto: 'Cambiar maestra/o', accion: 'asignar', variante: 'fantasma', datos: { id: p.id } })}
            ${boton({ texto: 'Ver estudiantes', href: `#/estudiantes?paralelo=${p.id}` })}</div>
        </li>`)}</ul>
      </section>
      <section class="seccion" aria-labelledby="t-maestros">
        <h2 id="t-maestros">Maestras y maestros</h2>
        <ul class="renglones">${maestros.map((m) => html`<li class="renglon">
          ${m.paralelos.length ? placa(m.paralelos[0]) : html`<span class="placa" style="--placa: var(--tenue)"><small>Sin curso</small></span>`}
          <div class="renglon__datos"><strong class="renglon__nombre">${m.apellidos}, ${m.nombres}</strong>
            <span class="texto-tenue">${m.especialidad ?? 'Sin especialidad registrada'}${m.paralelos.length > 1 ? `. También ${m.paralelos.slice(1).map((p) => p.nombreCompleto).join(', ')}` : ''}</span></div>
          <div class="renglon__acciones">${m.telefono ? html`<a class="boton boton--fantasma" href="tel:+591${m.telefono}">${iconos.telefono}${telefono(m.telefono)}</a>` : ''}</div>
        </li>`)}</ul>
      </section>`;
  }

  async #alHacerClic(e) {
    const btn = e.target.closest('[data-accion]');
    if (!btn) return;
    const opcionesMaestro = this.maestros.map((m) => ({ value: m.id, label: `${m.apellidos}, ${m.nombres}` }));
    let r;
    if (btn.dataset.accion === 'maestro') {
      r = await abrirDialogo({
        titulo: 'Registrar maestra o maestro',
        cuerpo: campos([
          { name: 'nombres', label: 'Nombres', required: true, maxlength: 60 },
          { name: 'apellidos', label: 'Apellidos', required: true, maxlength: 60 },
          { name: 'especialidad', label: 'Especialidad', maxlength: 50, placeholder: 'Ej.: Maestra de primaria, Matemática' },
          { name: 'telefono', label: 'Celular', type: 'tel', inputmode: 'numeric', maxlength: 10 },
        ]),
        acciones: [{ texto: 'Cancelar', valor: 'cancelar' }, { texto: 'Registrar', valor: 'enviar', variante: 'primario' }],
        alEnviar: (fd) => this.cu.registrarMaestro.ejecutar(Object.fromEntries(fd)),
      });
    } else if (btn.dataset.accion === 'paralelo') {
      const grados = this.r.niveles.flatMap((n) => n.grados.map((g) => ({ value: `${n.clave}:${g.valor}`, label: `${g.nombre} de ${n.nombre}` })));
      r = await abrirDialogo({
        titulo: 'Abrir paralelo',
        cuerpo: campos([
          { name: 'grado', label: 'Año de escolaridad', type: 'select', required: true, placeholder: 'Selecciona…', options: grados },
          { name: 'letra', label: 'Paralelo', required: true, maxlength: 1, placeholder: 'A', pattern: '[A-Fa-f]' },
          { name: 'turno', label: 'Turno', type: 'select', required: true, value: 'manana', options: Object.entries(this.r.turnos).map(([value, label]) => ({ value, label })) },
          { name: 'aula', label: 'Aula', maxlength: 30 },
          { name: 'maestroId', label: 'Responsable de la lista', type: 'select', placeholder: 'Sin asignar', options: opcionesMaestro },
        ]),
        acciones: [{ texto: 'Cancelar', valor: 'cancelar' }, { texto: 'Abrir paralelo', valor: 'enviar', variante: 'primario' }],
        alEnviar: (fd) => {
          const [nivel, grado] = fd.get('grado').split(':');
          return this.cu.crearParalelo.ejecutar({ nivel, grado: Number(grado), letra: fd.get('letra'), turno: fd.get('turno'), aula: fd.get('aula'), maestroId: fd.get('maestroId') });
        },
      });
    } else if (btn.dataset.accion === 'asignar') {
      const p = this.r.paralelos.find((x) => x.id === btn.dataset.id);
      r = await abrirDialogo({
        titulo: `Responsable de ${p.nombreCompleto}`,
        cuerpo: campos([{ name: 'maestroId', label: 'Maestra o maestro', type: 'select', required: true, value: p.maestro.id ?? '', options: opcionesMaestro }]),
        acciones: [{ texto: 'Cancelar', valor: 'cancelar' }, { texto: 'Guardar', valor: 'enviar', variante: 'primario' }],
        alEnviar: (fd) => this.cu.asignarMaestro.ejecutar({ paraleloId: p.id, maestroId: fd.get('maestroId') }),
      });
    }
    if (r && typeof r === 'object') {
      notificar('Cambios guardados.', 'exito');
      await this.contexto.recargar();
      await this.cargar();
    }
  }
}

/** Gestión escolar: trimestres, días sin clases y reglas de seguimiento. */
export class PaginaGestion {
  constructor({ cu, contexto, navegar }) { this.cu = cu; this.contexto = contexto; this.navegar = navegar; }

  async montar(raiz) {
    this.raiz = raiz;
    raiz.addEventListener('click', (e) => this.#alHacerClic(e));
    raiz.addEventListener('submit', (e) => this.#guardarReglas(e));
    this.render();
  }

  render() {
    const u = this.contexto.unidad;
    document.title = 'Ajustes · Asistencia escolar';
    const r = u.reglas;

    this.raiz.innerHTML = html`
      ${cabecera({ titulo: `Ajustes de la gestión ${u.gestion}`, meta: `${u.nombre}, SIE ${u.codigoSie}, ${u.distrito}` })}
      <div class="columnas">
        <section class="panel" aria-labelledby="t-trimestres">
          <h2 id="t-trimestres" class="titulo-seccion">Trimestres</h2>
          <ul class="lista-fechas">${u.trimestres.map((t) => html`<li>
            <span>${t.cerrado ? etiqueta({ texto: 'Cerrado', tono: 'neutro' }) : t.inicio <= u.hoy && u.hoy <= t.fin ? etiqueta({ texto: 'En curso', tono: 'exito' }) : etiqueta({ texto: u.hoy < t.inicio ? 'Próximo' : 'Por cerrar', tono: u.hoy < t.inicio ? 'neutro' : 'alerta' })}</span>
            <strong>${t.nombre}</strong><span class="texto-tenue">${diaMes(t.inicio)} – ${diaMes(t.fin)}${t.cerrado ? ` · cerró ${t.cerradoPor}` : ''}</span></li>`)}</ul>
          <p class="texto-tenue texto-chico">Para cerrar un trimestre, abre su centralizador cuando terminen las clases.</p>
        </section>
        <form class="panel" aria-labelledby="t-reglas" id="reglas">
          <h2 id="t-reglas" class="titulo-seccion">Reglas de seguimiento</h2>
          <p class="texto-tenue texto-chico">No hay un porcentaje de asistencia que defina la promoción: estas reglas solo avisan a regencia a quién llamar.</p>
          ${campos([
            { name: 'faltasSeguidas', label: 'Faltas seguidas para alertar', type: 'number', min: 2, max: 10, required: true, value: r.faltasSeguidas },
            { name: 'faltasMes', label: 'Faltas en 30 días', type: 'number', min: 2, max: 20, required: true, value: r.faltasMes },
            { name: 'atrasosMes', label: 'Atrasos en 30 días', type: 'number', min: 0, max: 20, required: true, value: r.atrasosMes, ayuda: '0 desactiva esta alerta.' },
            { name: 'asistenciaMinima', label: 'Asistencia mínima del trimestre (%)', type: 'number', min: 50, max: 100, required: true, value: r.asistenciaMinima },
          ])}
          <div class="acciones-form">${html`<button class="boton boton--primario" type="submit">Guardar reglas</button>`}</div>
        </form>
      </div>
      <section class="panel" aria-labelledby="t-nolectivos">
        <div class="panel__cabecera"><h2 id="t-nolectivos" class="titulo-seccion">Días sin clases</h2>${boton({ texto: 'Agregar', icono: 'mas', accion: 'agregar', variante: 'secundario' })}</div>
        <ul class="lista-fechas">${u.noLectivos.map((n) => html`<li>
          <span class="nowrap">${n.desde === n.hasta ? formatearFecha(n.desde, { weekday: 'short', day: 'numeric', month: 'short' }) : `${diaMes(n.desde)} – ${diaMes(n.hasta)}`}</span>
          <span>${n.motivo}</span>
          <button type="button" class="boton-icono" data-accion="quitar" data-id="${n.id}" aria-label="Quitar ${n.motivo}">${iconos.basura}</button></li>`)}</ul>
      </section>`;
  }

  async #guardarReglas(e) {
    e.preventDefault();
    const form = e.target;
    try {
      await this.cu.actualizarReglas.ejecutar(Object.fromEntries(new FormData(form)));
      await this.contexto.recargar();
      notificar('Reglas guardadas. Las alertas se recalcularon.', 'exito');
      this.render();
    } catch (error) {
      notificar(mensajeDeError(error), 'error');
    }
  }

  async #alHacerClic(e) {
    const btn = e.target.closest('[data-accion]');
    if (!btn) return;
    try {
      if (btn.dataset.accion === 'agregar') {
        const r = await abrirDialogo({
          titulo: 'Agregar días sin clases',
          cuerpo: campos([
            { name: 'desde', label: 'Desde', type: 'date', required: true, value: this.contexto.unidad.hoy },
            { name: 'hasta', label: 'Hasta', type: 'date', ayuda: 'Déjalo vacío si es un solo día.' },
            { name: 'motivo', label: 'Motivo', required: true, maxlength: 60, placeholder: 'Ej.: Feriado, ola de frío, elecciones' },
          ]),
          acciones: [{ texto: 'Cancelar', valor: 'cancelar' }, { texto: 'Agregar', valor: 'enviar', variante: 'primario' }],
          alEnviar: (fd) => this.cu.agregarNoLectivo.ejecutar({ desde: fd.get('desde'), hasta: fd.get('hasta'), motivo: fd.get('motivo') }),
        });
        if (!r || typeof r !== 'object') return;
        notificar('Días sin clases agregados.', 'exito');
      } else if (btn.dataset.accion === 'quitar') {
        const ok = await confirmar({ titulo: 'Quitar del calendario', mensaje: 'Esos días vuelven a ser de clases y aparecerán como listas por tomar.', textoConfirmar: 'Quitar', peligro: true });
        if (!ok) return;
        await this.cu.quitarNoLectivo.ejecutar({ id: btn.dataset.id });
        notificar('Días quitados del calendario.', 'exito');
      } else return;
      await this.contexto.recargar();
      this.render();
    } catch (error) {
      notificar(mensajeDeError(error), 'error');
    }
  }
}
