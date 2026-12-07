import { html } from '../util/html.js';
import { iconos } from '../util/iconos.js';
import { ESTADO_PLANILLA, etiquetaPlanilla, etiquetaSituacion, fechaHora, formatearFecha, nombreMes, pct, resumenHorario } from '../util/formato.js';
import { boton, cabecera, firmas, franja } from '../util/ui.js';
import { mensajeDeError } from '../util/errores.js';
import { abrirDialogo, campos } from '../componentes/dialogo.js';
import { notificar } from '../componentes/notificaciones.js';

const DIAS = { 1: 'lu', 2: 'ma', 3: 'mi', 4: 'ju', 5: 'vi', 6: 'sá', 7: 'do' };
const diaSemana = (iso) => DIAS[new Date(`${iso}T00:00:00Z`).getUTCDay() || 7];
const PASOS = [['borrador', 'Borrador'], ['enviada', 'Enviada'], ['validada', 'Validada']];
const ACCIONES_EVENTO = { enviada: 'Enviada', validada: 'Validada', observada: 'Observada', reabierta: 'Reabierta' };

/** Planilla mensual oficial de un curso (pantalla central del producto). */
export class PaginaPlanilla {
  constructor({ cu, contexto, navegar }) { this.cu = cu; this.contexto = contexto; this.navegar = navegar; }

  async montar(raiz, { id, consulta }) {
    this.raiz = raiz;
    this.cursoId = id;
    this.p = await this.cu.obtenerPlanilla.ejecutar({ cursoId: id, mes: consulta.mes ?? null });
    this.render();
    raiz.addEventListener('click', (e) => this.#alHacerClic(e));
    raiz.addEventListener('change', (e) => {
      if (e.target.id === 'mes') this.navegar(`#/planilla/${this.cursoId}?mes=${e.target.value}`);
    });
  }

  render() {
    const { p } = this;
    const c = p.curso;
    const rol = this.contexto.rol;
    const esSuDocente = rol === 'docente' && this.contexto.docenteId === c.docente.id;
    this.contexto.migas(rol === 'docente'
      ? [{ texto: 'Mis cursos', href: '#/mis-cursos' }, { texto: `${c.sigla} · ${c.grupo}` }, { texto: 'Planilla' }]
      : [{ texto: 'Planillas', href: `#/planillas?mes=${p.mes}` }, { texto: `${c.sigla} · ${c.grupo}` }, { texto: nombreMes(p.mes) }]);
    document.title = `Planilla ${c.sigla} ${c.grupo} ${p.mes} · Registro de Asistencia`;
    const estado = p.planilla.estado;
    const umbral = p.politica.umbralExamen;

    const acciones = html`
      <label class="campo campo--en-linea"><span class="visualmente-oculto">Mes</span>
        <select id="mes">${p.meses.map((m) => html`<option value="${m}" ${m === p.mes ? 'selected' : ''}>${nombreMes(m)}</option>`)}</select></label>
      ${boton({ texto: 'Excel', icono: 'descargar', accion: 'excel' })}
      ${boton({ texto: 'Imprimir', icono: 'impresora', accion: 'imprimir' })}
      ${esSuDocente && p.planilla.puedeEnviar ? boton({ texto: 'Enviar a coordinación', icono: 'flecha', accion: 'enviar', variante: 'primario' }) : ''}
      ${rol === 'coordinacion' && p.planilla.puedeValidar ? html`${boton({ texto: 'Observar', accion: 'observar' })}${boton({ texto: 'Validar planilla', icono: 'check', accion: 'validar', variante: 'primario' })}` : ''}
      ${rol === 'coordinacion' && p.planilla.puedeReabrir ? boton({ texto: 'Reabrir', icono: 'lapiz', accion: 'reabrir' }) : ''}`;

    const indicePaso = { borrador: 0, observada: 0, enviada: 1, validada: 2 }[estado];
    const ultimo = p.planilla.eventos.at(-1);

    this.raiz.innerHTML = html`
      ${cabecera({
        titulo: `Planilla de asistencia · ${nombreMes(p.mes)}`,
        meta: `${c.sigla} ${c.materia} · Grupo ${c.grupo} · ${c.docente.nombre} · ${resumenHorario(c.horario)}${c.aula ? ` · ${c.aula.nombre}` : ''}`,
        acciones,
      })}

      <section class="estado-planilla no-imprimir" aria-label="Estado de la planilla">
        <ol class="pasos">${PASOS.map(([clave, texto], i) => html`<li class="paso ${i < indicePaso || estado === 'validada' ? 'paso--hecho' : ''} ${i === indicePaso && estado !== 'validada' ? 'paso--actual' : ''}">${texto}</li>`)}</ol>
        <span>${etiquetaPlanilla(estado)}</span>
        <span class="texto-tenue texto-chico">${ultimo ? `${ACCIONES_EVENTO[ultimo.tipo]} por ${ultimo.actor} · ${fechaHora(ultimo.momento)}` : 'Aún no se envió a coordinación'}</span>
      </section>
      ${estado === 'observada' && ultimo?.nota ? html`<p class="aviso aviso--alerta no-imprimir">${iconos.alerta}<span><strong>Observación de coordinación:</strong> ${ultimo.nota}</span></p>` : ''}
      ${p.resumen.clasesSinRegistrar ? html`<p class="aviso no-imprimir">${iconos.reloj}<span>Hay ${p.resumen.clasesSinRegistrar} clase(s) del mes sin registrar. La planilla no se puede enviar hasta completarlas.</span></p>` : ''}

      ${franja([
        { valor: `${p.resumen.clasesRegistradas}/${p.resumen.clasesProgramadas}`, etiqueta: 'Clases registradas' },
        { valor: p.resumen.inscritos, etiqueta: 'Inscritos' },
        { valor: pct(p.resumen.porcentajeGrupo), etiqueta: 'Asistencia del grupo en el mes' },
        { valor: p.resumen.requierenExcepcion, etiqueta: 'Requieren excepción', tono: p.resumen.requierenExcepcion ? 'alerta' : null },
        { valor: p.resumen.inhabilitados, etiqueta: `Inhabilitados (< ${umbral} %)`, tono: p.resumen.inhabilitados ? 'peligro' : null },
      ])}

      <section class="hoja" aria-labelledby="titulo-hoja">
        <header class="hoja__encabezado">
          <div>
            <h2 id="titulo-hoja">${p.universidad.nombre} · ${c.facultad}</h2>
            <p class="texto-tenue">${c.carrera} · Semestre ${c.semestre} · ${c.periodo.nombre} · Planilla de ${nombreMes(p.mes).toLowerCase()}</p>
          </div>
          <dl class="hoja__datos">
            <dt>Materia</dt><dd>${c.sigla} ${c.materia} · Grupo ${c.grupo}</dd>
            <dt>Docente</dt><dd>${c.docente.nombre}</dd>
          </dl>
        </header>
        <div class="tabla-scroll">
          <table class="tabla tabla--planilla">
            <thead><tr>
              <th scope="col" class="fijo fijo-1">N.º</th><th scope="col" class="fijo fijo-2 izq">Código</th><th scope="col" class="fijo fijo-3 izq">Apellidos y nombres</th>
              ${p.columnas.map((col) => html`<th scope="col" class="${col.tipo === 'practica' ? 'col-practica' : ''} ${col.futura ? 'col-futura' : ''}" title="${formatearFecha(col.fecha)} ${col.inicio}${col.tipo === 'practica' ? ' (práctica)' : ''}">${Number(col.fecha.slice(8))}<small>${diaSemana(col.fecha)}</small></th>`)}
              <th scope="col" class="col-total">P</th><th scope="col">T</th><th scope="col">A</th><th scope="col">L</th>
              <th scope="col">% mes</th><th scope="col">% acum.</th><th scope="col" class="izq">Situación</th>
            </tr></thead>
            <tbody>${p.filas.map((f, i) => html`<tr class="${f.retirado ? 'fila--retirada' : ''}">
              <td class="fijo fijo-1">${i + 1}</td>
              <td class="fijo fijo-2 izq codigo">${f.estudiante.codigo}</td>
              <th scope="row" class="fijo fijo-3 izq"><a href="#/estudiante/${f.estudiante.id}">${f.nombre}</a></th>
              ${f.marcas.map((m) => html`<td>${m && m !== '—' ? html`<span class="marca marca--${m.toLowerCase()}">${m}</span>` : html`<span class="texto-tenue">${m || '·'}</span>`}</td>`)}
              <td class="col-total">${f.conteoMes.presente}</td><td>${f.conteoMes.tardanza}</td><td>${f.conteoMes.ausente}</td><td>${f.conteoMes.licencia}</td>
              <td>${pct(f.porcentajeMes)}</td>
              <td class="pct ${f.porcentajeAcumulado !== null && f.porcentajeAcumulado < umbral ? 'texto-peligro' : ''}">${pct(f.porcentajeAcumulado)}</td>
              <td class="izq">${etiquetaSituacion(f.situacion)}</td>
            </tr>`)}</tbody>
          </table>
        </div>
        <div class="leyenda">
          <span><span class="marca marca--p">P</span>Presente</span>
          <span><span class="marca marca--t">T</span>Tardanza</span>
          <span><span class="marca marca--a">A</span>Ausente</span>
          <span><span class="marca marca--l">L</span>Licencia (no se computa)</span>
          <span><span class="muestra-practica"></span>Clase práctica</span>
          <span>Habilitado con ${umbral} % o más${p.politica.umbralExcepcion ? ` · excepción desde ${p.politica.umbralExcepcion} %` : ''}${p.politica.tardanzasPorFalta ? ` · ${p.politica.tardanzasPorFalta} tardanzas = 1 falta` : ''}</span>
        </div>
        ${firmas({
          personas: [{ nombre: c.docente.nombre, cargo: 'Docente' }, { nombre: p.universidad.coordinacion, cargo: 'Coordinación académica' }],
          emitidoEl: formatearFecha(p.hoy, { day: 'numeric', month: 'long', year: 'numeric' }),
          codigo: p.codigoVerificacion,
          valido: estado === 'validada',
          sello: estado === 'validada' ? {
            texto: 'Validada',
            detalle: formatearFecha((p.planilla.eventos.findLast((e) => e.tipo === 'validada')?.momento ?? p.hoy).slice(0, 10), { day: 'numeric', month: 'short', year: 'numeric' }),
          } : null,
        })}
      </section>

      ${p.planilla.eventos.length ? html`
        <section class="panel no-imprimir" aria-labelledby="titulo-historial">
          <h2 id="titulo-historial" class="titulo-seccion">Historial de la planilla</h2>
          <ol class="historial">${p.planilla.eventos.toReversed().map((e) => html`<li>
            ${etiquetaPlanilla({ enviada: 'enviada', validada: 'validada', observada: 'observada', reabierta: 'observada' }[e.tipo])}
            <span><strong>${ACCIONES_EVENTO[e.tipo]}</strong> por ${e.actor}${e.nota ? html` — “${e.nota}”` : ''}</span>
            <span class="texto-tenue texto-chico">${fechaHora(e.momento)}</span></li>`)}</ol>
        </section>` : ''}`;
  }

  async #alHacerClic(e) {
    const accion = e.target.closest('[data-accion]')?.dataset.accion;
    if (!accion) return;
    const { p } = this;
    const actor = this.contexto.actor;
    try {
      if (accion === 'imprimir') { window.print(); return; }
      if (accion === 'excel') {
        const r = await this.cu.exportarReporte.ejecutar({ reporte: 'planilla', cursoId: this.cursoId, mes: p.mes });
        notificar(`Se descargó ${r.nombreArchivo}.`, 'exito');
        return;
      }
      if (accion === 'enviar') {
        await this.cu.enviarPlanilla.ejecutar({ cursoId: this.cursoId, mes: p.mes, actor });
        notificar('Planilla enviada a coordinación. Ya no se puede modificar la asistencia del mes.', 'exito');
      } else if (accion === 'validar') {
        await this.cu.resolverPlanilla.ejecutar({ cursoId: this.cursoId, mes: p.mes, accion: 'validar', actor });
        notificar('Planilla validada: ya es un documento oficial.', 'exito');
      } else if (accion === 'observar' || accion === 'reabrir') {
        const ok = await abrirDialogo({
          titulo: accion === 'observar' ? 'Observar planilla' : 'Reabrir planilla validada',
          cuerpo: html`<p class="texto-tenue">${accion === 'observar'
            ? 'La planilla vuelve al docente para que corrija la asistencia y la envíe de nuevo.'
            : 'Corrección excepcional: la planilla deja de ser oficial hasta que se valide otra vez.'}</p>
            ${campos([{ name: 'motivo', label: 'Motivo', required: true, minlength: 10, maxlength: 200, placeholder: 'Ej.: Revisar la clase del día 14' }])}`,
          acciones: [{ texto: 'Cancelar', valor: 'cancelar' }, { texto: accion === 'observar' ? 'Devolver al docente' : 'Reabrir', valor: 'enviar', variante: 'primario' }],
          alEnviar: (fd) => this.cu.resolverPlanilla.ejecutar({ cursoId: this.cursoId, mes: p.mes, accion, actor, motivo: fd.get('motivo') }),
        });
        if (!ok || typeof ok !== 'object') return;
        notificar(accion === 'observar' ? 'Planilla devuelta al docente con la observación.' : 'Planilla reabierta.', 'info');
      } else return;
      await this.contexto.recargar();
      this.p = await this.cu.obtenerPlanilla.ejecutar({ cursoId: this.cursoId, mes: p.mes });
      this.render();
    } catch (error) {
      notificar(mensajeDeError(error), 'error');
    }
  }
}

export { ESTADO_PLANILLA };
