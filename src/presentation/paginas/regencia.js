import { html } from '../util/html.js';
import { iconos } from '../util/iconos.js';
import {
  ETIQUETAS_ESTADO, LETRAS, alertas, contacto, diaMes, etiqueta, familiar, fechaDia, fechaLarga, formatearFecha, llamar, pct, placa, plural,
} from '../util/formato.js';
import { boton, cabecera, franja, vacio } from '../util/ui.js';
import { mensajeDeError } from '../util/errores.js';
import { abrirDialogo, campos } from '../componentes/dialogo.js';
import { notificar } from '../componentes/notificaciones.js';

/** Diálogo para abrir un seguimiento (desde Hoy, Seguimiento o la ficha). */
export async function dialogoAbrirSeguimiento({ cu, contexto, estudiante, alertasActuales = [] }) {
  return abrirDialogo({
    titulo: 'Abrir seguimiento',
    cuerpo: html`<p class="texto-tenue">${estudiante.nombre}. Regencia registrará cada contacto con la familia hasta cerrar el caso.</p>
      ${campos([{ name: 'motivo', label: 'Motivo', required: true, minlength: 5, maxlength: 160, value: alertasActuales.map((a) => a.texto).join(', ') || '', placeholder: 'Ej.: 3 faltas seguidas sin aviso' }])}`,
    acciones: [{ texto: 'Cancelar', valor: 'cancelar' }, { texto: 'Abrir seguimiento', valor: 'enviar', variante: 'primario' }],
    alEnviar: (fd) => cu.abrirSeguimiento.ejecutar({ estudianteId: estudiante.id, motivo: fd.get('motivo'), actor: contexto.actor }),
  });
}

/** Panel del día de regencia: listas tomadas, quiénes faltaron y a quién llamar. */
export class PaginaHoy {
  constructor({ cu, contexto, navegar }) { this.cu = cu; this.contexto = contexto; this.navegar = navegar; }

  async montar(raiz) {
    this.raiz = raiz;
    raiz.addEventListener('click', (e) => this.#alHacerClic(e));
    await this.cargar();
  }

  async cargar() {
    const p = await this.cu.panelDelDia.ejecutar();
    this.p = p;
    document.title = 'Hoy · Asistencia escolar';
    const t = p.totales;
    const faltaron = p.ausentes.filter((a) => a.estado === 'falta');
    const conLicencia = p.ausentes.filter((a) => a.estado === 'licencia');
    const titulo = `Hoy, ${fechaDia(p.hoy)}`;

    if (!p.lectivo) {
      this.raiz.innerHTML = html`${cabecera({ titulo, meta: `Hoy no hay clases${p.motivoNoLectivo ? `: ${p.motivoNoLectivo}` : ''}.` })}
        ${vacio('No hay listas que revisar. Puedes aprovechar para ponerte al día con las familias.', boton({ texto: 'Ver seguimiento', href: '#/seguimiento', variante: 'primario' }))}`;
      return;
    }
    this.raiz.innerHTML = html`
      ${cabecera({ titulo })}
      ${franja([
        { valor: `${t.listasTomadas} de ${t.paralelos}`, etiqueta: 'Listas tomadas' },
        { valor: t.falta, etiqueta: t.falta === 1 ? 'Falta' : 'Faltas', tono: t.falta ? 'peligro' : null },
        { valor: t.atraso, etiqueta: t.atraso === 1 ? 'Atraso' : 'Atrasos' },
        { valor: t.licencia, etiqueta: t.licencia === 1 ? 'Licencia' : 'Licencias' },
      ])}
      <div class="columnas columnas--hoy">
        <section class="seccion" aria-labelledby="titulo-ausentes">
          <h2 id="titulo-ausentes">Faltaron hoy</h2>
          ${faltaron.length === 0 ? vacio('Nadie faltó en las listas tomadas hasta ahora.') : html`
          <ul class="renglones">${faltaron.map((a) => html`<li class="renglon">
            ${placa(a.paralelo)}
            <div class="renglon__datos">
              <a class="renglon__nombre" href="#/estudiante/${a.estudiante.id}">${a.estudiante.nombre}</a>
              ${alertas(a.alertas.slice(0, 1))}
              <span>${familiar(a.estudiante.tutor)}</span>
            </div>
            <div class="renglon__acciones">
              ${llamar(a.estudiante.tutor)}
              ${a.seguimientoId
                ? boton({ texto: 'Ver caso', href: `#/seguimiento/${a.seguimientoId}`, variante: 'fantasma' })
                : a.alertas.length ? boton({ texto: 'Abrir seguimiento', accion: 'abrir', variante: 'primario', datos: { id: a.estudiante.id } }) : ''}
            </div>
          </li>`)}</ul>`}
          ${conLicencia.length ? html`<p class="texto-tenue"><strong>Con licencia:</strong> ${conLicencia.map((a, i) => html`${i ? '; ' : ''}<a href="#/estudiante/${a.estudiante.id}">${a.estudiante.nombre}</a>`)}.</p>` : ''}
        </section>
        <section class="seccion" aria-labelledby="titulo-paralelos">
          <h2 id="titulo-paralelos">Listas de los cursos</h2>
          <ul class="renglones">${p.paralelos.map((x) => html`<li class="renglon renglon--enlace"><a href="#/lista/${x.id}">
            ${placa(x)}
            <span class="renglon__datos"><strong>${x.maestro.nombre}</strong>${this.#estadoLista(x)}</span>
          </a></li>`)}</ul>
        </section>
      </div>`;
  }

  #estadoLista({ lista, turnoNombre }) {
    if (!lista.registrada) return etiqueta({ texto: `Falta tomar (${turnoNombre.toLowerCase()})`, tono: 'alerta' });
    const { falta, atraso } = lista.conteo;
    const novedades = [falta ? plural(falta, 'falta') : null, atraso ? plural(atraso, 'atraso') : null].filter(Boolean).join(' y ');
    return etiqueta({ texto: `Tomada: ${novedades || 'vinieron todos'}`, tono: 'exito' });
  }

  async #alHacerClic(e) {
    const btn = e.target.closest('[data-accion="abrir"]');
    if (!btn) return;
    const a = this.p.ausentes.find((x) => x.estudiante.id === btn.dataset.id);
    const r = await dialogoAbrirSeguimiento({ cu: this.cu, contexto: this.contexto, estudiante: a.estudiante, alertasActuales: a.alertas });
    if (r && typeof r === 'object') {
      notificar('Seguimiento abierto.', 'exito');
      await this.contexto.recargar();
      this.navegar(`#/seguimiento/${r.id}`);
    }
  }
}

const RESULTADO_TONO = { retorno: 'exito', justificado: 'exito', traslado: 'neutro', abandono: 'peligro' };

/** Bandeja de seguimiento: alertas sin atender, casos abiertos y cerrados. */
export class PaginaSeguimiento {
  constructor({ cu, contexto, navegar }) { this.cu = cu; this.contexto = contexto; this.navegar = navegar; }

  async montar(raiz, { consulta }) {
    this.raiz = raiz;
    this.vista = consulta.ver ?? 'sin-atender';
    raiz.addEventListener('click', (e) => this.#alHacerClic(e));
    await this.cargar();
  }

  async cargar() {
    const s = await this.cu.listarSeguimiento.ejecutar();
    this.s = s;
    document.title = 'Seguimiento · Asistencia escolar';
    const r = this.contexto.unidad.reglas;
    const pestañas = [['sin-atender', 'Por atender', s.sinAtender.length], ['abiertos', 'En seguimiento', s.enSeguimiento.length], ['cerrados', 'Cerrados', s.cerrados.length]];
    const enlace = (v) => `#/seguimiento?ver=${v}`;

    this.raiz.innerHTML = html`
      ${cabecera({
        titulo: 'Seguimiento',
        meta: `Estudiantes que están dejando de venir: ${r.faltasSeguidas} faltas seguidas, ${r.faltasMes} faltas${r.atrasosMes ? ` o ${r.atrasosMes} atrasos` : ''} en 30 días, o menos de ${r.asistenciaMinima} % en el trimestre.`,
      })}
      <nav class="filtros" aria-label="Estado">
        ${pestañas.map(([v, texto, n]) => html`<a class="filtro ${this.vista === v ? 'filtro--activo' : ''}" href="${enlace(v)}" ${this.vista === v ? 'aria-current="true"' : ''}>${texto} <span>${n}</span></a>`)}
      </nav>
      <section>${this.#casos()}</section>`;
  }

  #casos() {
    const { s } = this;
    if (this.vista === 'abiertos') {
      return s.enSeguimiento.length === 0 ? vacio('No hay casos abiertos.') : html`<ul class="renglones">${s.enSeguimiento.map((c) => html`<li class="renglon">
        ${placa(c.paralelo)}
        <div class="renglon__datos"><a class="renglon__nombre" href="#/seguimiento/${c.id}">${c.estudiante.nombre}</a><span>${c.motivo}</span>
          ${c.ultimaAccion ? html`<span class="texto-tenue">Último contacto: ${s.tiposAccion[c.ultimaAccion.tipo].toLowerCase()}, ${diaMes(c.ultimaAccion.fecha)}</span>` : etiqueta({ texto: 'Todavía sin contacto', tono: 'alerta' })}</div>
        <div class="renglon__acciones">${boton({ texto: 'Abrir caso', href: `#/seguimiento/${c.id}` })}</div>
      </li>`)}</ul>`;
    }
    if (this.vista === 'cerrados') {
      return s.cerrados.length === 0 ? vacio('Todavía no se cerró ningún caso.') : html`<ul class="renglones">${s.cerrados.map((c) => html`<li class="renglon">
        ${placa(c.paralelo)}
        <div class="renglon__datos"><a class="renglon__nombre" href="#/seguimiento/${c.id}">${c.estudiante.nombre}</a><span>${c.motivo}</span>
          ${etiqueta({ texto: `${s.resultados[c.cierre.resultado]}, ${diaMes(c.cierre.fecha)}`, tono: RESULTADO_TONO[c.cierre.resultado] })}</div>
        <div class="renglon__acciones">${boton({ texto: 'Ver caso', href: `#/seguimiento/${c.id}`, variante: 'fantasma' })}</div>
      </li>`)}</ul>`;
    }
    return s.sinAtender.length === 0 ? vacio('No hay nadie por atender.') : html`<ul class="renglones">${s.sinAtender.map((a) => html`<li class="renglon">
      ${placa(a.paralelo)}
      <div class="renglon__datos"><a class="renglon__nombre" href="#/estudiante/${a.estudiante.id}">${a.estudiante.nombre}</a>${alertas(a.alertas, 3)}<span>${familiar(a.estudiante.tutor)}</span></div>
      <div class="renglon__acciones">${llamar(a.estudiante.tutor)}${boton({ texto: 'Abrir seguimiento', accion: 'abrir', variante: 'primario', datos: { id: a.estudiante.id } })}</div>
    </li>`)}</ul>`;
  }

  async #alHacerClic(e) {
    const btn = e.target.closest('[data-accion="abrir"]');
    if (!btn) return;
    const a = this.s.sinAtender.find((x) => x.estudiante.id === btn.dataset.id);
    const r = await dialogoAbrirSeguimiento({ cu: this.cu, contexto: this.contexto, estudiante: a.estudiante, alertasActuales: a.alertas });
    if (r && typeof r === 'object') {
      notificar('Seguimiento abierto. Registra el primer contacto con la familia.', 'exito');
      await this.contexto.recargar();
      this.navegar(`#/seguimiento/${r.id}`);
    }
  }
}

/** Un caso de seguimiento: contactos con la familia y cierre. */
export class PaginaCaso {
  constructor({ cu, contexto }) { this.cu = cu; this.contexto = contexto; }

  async montar(raiz, { id }) {
    this.raiz = raiz;
    this.id = id;
    raiz.addEventListener('click', (e) => this.#alHacerClic(e));
    await this.cargar();
  }

  async cargar() {
    const c = await this.cu.obtenerSeguimiento.ejecutar({ id: this.id });
    this.c = c;
    const e = c.estudiante;
    this.contexto.migas([{ texto: 'Seguimiento', href: `#/seguimiento?ver=${c.abierto ? 'abiertos' : 'cerrados'}` }, { texto: e.nombre }]);
    document.title = `Seguimiento ${e.nombre} · Asistencia escolar`;
    const puedeEditar = c.abierto && this.contexto.rol !== 'maestro';

    this.raiz.innerHTML = html`
      ${cabecera({
        antes: placa(c.paralelo, true),
        titulo: e.nombre,
        meta: `Caso abierto el ${fechaLarga(c.abiertoEn)}. ${c.paralelo.maestro.nombre}.`,
        acciones: html`${boton({ texto: 'Ficha del estudiante', icono: 'persona', href: `#/estudiante/${e.id}` })}
          ${puedeEditar ? html`${boton({ texto: 'Cerrar caso', accion: 'cerrar' })}${boton({ texto: 'Registrar contacto', icono: 'telefono', accion: 'accion', variante: 'primario' })}` : ''}`,
      })}
      ${c.abierto ? '' : html`<p class="aviso">${iconos.check}<span><strong>Caso cerrado el ${fechaLarga(c.cierre.fecha)}:</strong> ${c.resultados[c.cierre.resultado]}${c.cierre.nota ? `. ${c.cierre.nota}` : ''}</span></p>`}
      <div class="columnas columnas--caso">
        <section class="panel" aria-labelledby="titulo-acciones">
          <h2 id="titulo-acciones" class="titulo-seccion">Contactos con la familia</h2>
          <p class="motivo"><strong>Motivo:</strong> ${c.motivo}</p>
          ${c.acciones.length === 0 ? vacio('Todavía no se registró ningún contacto.', puedeEditar ? boton({ texto: 'Registrar contacto', icono: 'telefono', accion: 'accion', variante: 'primario' }) : null) : html`
          <ol class="linea-tiempo">${c.acciones.toReversed().map((a) => html`<li>
            <span class="linea-tiempo__fecha">${diaMes(a.fecha)}</span>
            <div><strong>${c.tiposAccion[a.tipo]}</strong><p>${a.detalle}</p><small class="texto-tenue">${a.actor}</small></div>
          </li>`)}</ol>`}
        </section>
        <section class="panel" aria-labelledby="titulo-familia">
          <h2 id="titulo-familia" class="titulo-seccion">Familia</h2>
          <dl class="ficha">
            <dt>Contacto</dt><dd>${contacto(e.tutor)}</dd>
            <dt>Alertas hoy</dt><dd>${alertas(c.alertas, 4) || 'Ninguna'}</dd>
            ${c.resumenTrimestre ? html`<dt>${c.trimestre.nombre}</dt><dd>${pct(c.resumenTrimestre.porcentaje)} · ${plural(c.resumenTrimestre.falta, 'falta')}, ${plural(c.resumenTrimestre.atraso, 'atraso')}</dd>` : ''}
          </dl>
          <h3 class="titulo-seccion titulo-seccion--chico">Últimos días de clases</h3>
          <p class="tira" aria-label="Asistencia de los últimos días">${c.ultimosDias.map((d) => html`<span class="marca marca--${LETRAS[d.estado].toLowerCase()}" title="${formatearFecha(d.fecha)}: ${ETIQUETAS_ESTADO[d.estado]}">${LETRAS[d.estado]}</span>`)}</p>
        </section>
      </div>`;
  }

  async #alHacerClic(e) {
    const accion = e.target.closest('[data-accion]')?.dataset.accion;
    if (!accion) return;
    const { c } = this;
    const actor = this.contexto.actor;
    let r;
    if (accion === 'accion') {
      r = await abrirDialogo({
        titulo: 'Registrar contacto con la familia',
        cuerpo: campos([
          { name: 'tipo', label: 'Tipo', type: 'select', required: true, options: Object.entries(c.tiposAccion).map(([value, label]) => ({ value, label })), value: 'llamada' },
          { name: 'fecha', label: 'Fecha', type: 'date', required: true, value: c.hoy, max: c.hoy, min: c.abiertoEn },
          { name: 'detalle', label: 'Qué se habló o acordó', required: true, minlength: 5, maxlength: 300, placeholder: 'Ej.: La madre explicó que estuvo enfermo; traerá certificado el lunes.' },
        ]),
        acciones: [{ texto: 'Cancelar', valor: 'cancelar' }, { texto: 'Guardar contacto', valor: 'enviar', variante: 'primario' }],
        alEnviar: (fd) => this.cu.registrarAccion.ejecutar({ seguimientoId: c.id, tipo: fd.get('tipo'), fecha: fd.get('fecha'), detalle: fd.get('detalle'), actor }),
      });
      if (r && typeof r === 'object') notificar('Contacto registrado.', 'exito');
    } else if (accion === 'cerrar') {
      r = await abrirDialogo({
        titulo: 'Cerrar caso de seguimiento',
        cuerpo: html`<p class="texto-tenue">Si el resultado es traslado o abandono, el estudiante se retira del paralelo desde esa fecha.</p>${campos([
          { name: 'resultado', label: 'Resultado', type: 'select', required: true, placeholder: 'Selecciona…', options: Object.entries(c.resultados).map(([value, label]) => ({ value, label })) },
          { name: 'fecha', label: 'Fecha', type: 'date', required: true, value: c.hoy, max: c.hoy, min: c.abiertoEn },
          { name: 'nota', label: 'Nota (opcional)', maxlength: 200 },
        ])}`,
        acciones: [{ texto: 'Cancelar', valor: 'cancelar' }, { texto: 'Cerrar caso', valor: 'enviar', variante: 'primario' }],
        alEnviar: (fd) => this.cu.cerrarSeguimiento.ejecutar({ seguimientoId: c.id, resultado: fd.get('resultado'), fecha: fd.get('fecha'), nota: fd.get('nota'), actor }),
      });
      if (r && typeof r === 'object') notificar(r.retirado ? 'Caso cerrado y estudiante retirado del paralelo.' : 'Caso cerrado.', 'exito');
    }
    if (r && typeof r === 'object') {
      await this.contexto.recargar();
      await this.cargar();
    }
  }
}

/** Licencias que pidió la familia: vigentes, próximas y recientes. */
export class PaginaLicencias {
  constructor({ cu, contexto }) { this.cu = cu; this.contexto = contexto; }

  async montar(raiz) {
    this.raiz = raiz;
    raiz.addEventListener('click', (e) => this.#alHacerClic(e));
    await this.cargar();
  }

  async cargar() {
    const l = await this.cu.listarLicencias.ejecutar();
    this.l = l;
    document.title = 'Licencias · Asistencia escolar';
    const seccion = (id, titulo, filas, textoVacio) => html`<section class="seccion" aria-labelledby="${id}"><h2 id="${id}">${titulo}</h2>
      ${filas.length === 0 ? vacio(textoVacio) : html`<ul class="renglones">${filas.map((x) => html`<li class="renglon">
        ${placa(x.paralelo)}
        <div class="renglon__datos"><a class="renglon__nombre" href="#/estudiante/${x.estudiante.id}">${x.estudiante.nombre}</a>
          <span>${x.motivo}</span><span class="texto-tenue">Pidió ${x.solicitante}</span></div>
        <strong class="renglon__acciones">${x.desde === x.hasta ? diaMes(x.desde) : `${diaMes(x.desde)} al ${diaMes(x.hasta)}`}</strong>
      </li>`)}</ul>`}</section>`;

    this.raiz.innerHTML = html`
      ${cabecera({
        titulo: 'Licencias',
        meta: 'Cuando la familia avisa una ausencia, regístrala aquí: esos días no cuentan como falta.',
        acciones: boton({ texto: 'Registrar licencia', icono: 'mas', accion: 'nueva', variante: 'primario' }),
      })}
      ${seccion('t-vigentes', 'Vigentes hoy', l.vigentes, 'Nadie tiene licencia hoy.')}
      ${l.proximas.length ? seccion('t-proximas', 'Próximas', l.proximas, '') : ''}
      ${l.pasadas.length ? seccion('t-pasadas', 'Anteriores', l.pasadas.slice(0, 15), '') : ''}`;
  }

  async #alHacerClic(e) {
    if (!e.target.closest('[data-accion="nueva"]')) return;
    const { l } = this;
    const grupos = new Map();
    l.estudiantes.forEach((x) => grupos.set(x.paralelo.nombreCompleto, [...(grupos.get(x.paralelo.nombreCompleto) ?? []), x.estudiante]));
    const r = await abrirDialogo({
      titulo: 'Registrar licencia',
      cuerpo: html`<div class="formulario">
        <label class="campo"><span>Estudiante<abbr title="obligatorio" aria-hidden="true"> *</abbr></span>
          <select name="estudianteId" required><option value="">Selecciona…</option>
            ${[...grupos].map(([paralelo, lista]) => html`<optgroup label="${paralelo}">${lista.map((x) => html`<option value="${x.id}">${x.nombre}</option>`)}</optgroup>`)}
          </select><small class="campo__error" data-error-de="estudianteId"></small></label>
        </div>
        ${campos([
          { name: 'desde', label: 'Desde', type: 'date', required: true, value: l.hoy },
          { name: 'hasta', label: 'Hasta', type: 'date', required: true, value: l.hoy, ayuda: 'Máximo 30 días.' },
          { name: 'motivo', label: 'Motivo', required: true, minlength: 3, maxlength: 80, placeholder: 'Ej.: Cita médica con certificado' },
          { name: 'solicitante', label: 'Quién la solicita', required: true, minlength: 3, maxlength: 80, placeholder: 'Ej.: Madre: Rosa Flores' },
        ])}`,
      acciones: [{ texto: 'Cancelar', valor: 'cancelar' }, { texto: 'Registrar licencia', valor: 'enviar', variante: 'primario' }],
      alAbrir: (dlg) => {
        const sel = dlg.querySelector('[name="estudianteId"]');
        sel.addEventListener('change', () => {
          const x = l.estudiantes.find((y) => y.estudiante.id === sel.value)?.estudiante;
          const sol = dlg.querySelector('[name="solicitante"]');
          if (x && !sol.value) sol.value = `${x.tutor.parentesco}: ${x.tutor.nombre}`;
        });
      },
      alEnviar: (fd) => this.cu.registrarLicencia.ejecutar({
        estudianteId: fd.get('estudianteId'), desde: fd.get('desde'), hasta: fd.get('hasta'), motivo: fd.get('motivo'), solicitante: fd.get('solicitante'), actor: this.contexto.actor,
      }),
    });
    if (r && typeof r === 'object') {
      notificar(r.listasActualizadas ? `Licencia registrada; se corrigieron ${plural(r.listasActualizadas, 'lista')} ya tomadas.` : 'Licencia registrada.', 'exito');
      await this.cargar();
    }
  }
}
