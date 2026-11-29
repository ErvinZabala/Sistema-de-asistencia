import { ErrorValidacion } from '../errores.js';

export const TipoInstitucion = Object.freeze({ COLEGIO: 'colegio', UNIVERSIDAD: 'universidad' });

/**
 * Plantillas por tipo de institución: el mismo núcleo de dominio con
 * distinto vocabulario (lenguaje ubicuo) y algunas reglas propias.
 */
const PLANTILLAS = {
  [TipoInstitucion.COLEGIO]: Object.freeze({
    tipo: TipoInstitucion.COLEGIO,
    nombreTipo: 'Unidad educativa',
    requiereAsignatura: false, // el paralelo registra asistencia por jornada
    edadMinima: 3,
    edadMaxima: 20,
    etapasMaximas: 6,
    etiquetas: Object.freeze({
      unidadAcademica: null,
      programa: 'Nivel', programas: 'Niveles',
      etapa: 'Año de escolaridad',
      asignatura: 'Área', asignaturas: 'Áreas',
      curso: 'Paralelo', cursos: 'Paralelos',
      periodo: 'Gestión', periodos: 'Gestiones',
      docente: 'Profesor(a)',
    }),
    nombreEtapa: (n, programa) => `${n}.º de ${programa}`,
    nombreCurso: ({ etapaNombre, paralelo }) => `${etapaNombre} "${paralelo}"`,
  }),
  [TipoInstitucion.UNIVERSIDAD]: Object.freeze({
    tipo: TipoInstitucion.UNIVERSIDAD,
    nombreTipo: 'Universidad',
    requiereAsignatura: true, // cada grupo corresponde a una materia
    edadMinima: 15,
    edadMaxima: 99,
    etapasMaximas: 12,
    etiquetas: Object.freeze({
      unidadAcademica: 'Facultad',
      programa: 'Carrera', programas: 'Carreras',
      etapa: 'Semestre',
      asignatura: 'Materia', asignaturas: 'Materias',
      curso: 'Grupo', cursos: 'Grupos',
      periodo: 'Periodo académico', periodos: 'Periodos académicos',
      docente: 'Docente',
    }),
    nombreEtapa: (n) => `Semestre ${n}`,
    nombreCurso: ({ asignaturaNombre }) => asignaturaNombre,
  }),
};

export function plantillaDe(tipo) {
  const plantilla = PLANTILLAS[tipo];
  if (!plantilla) {
    throw new ErrorValidacion('El tipo de institución debe ser "colegio" o "universidad".', 'tipo');
  }
  return plantilla;
}

/** Regla por tipo: rango de edad válido para inscribir estudiantes. */
export function validarEdadParaInstitucion(edad, tipo) {
  const p = plantillaDe(tipo);
  if (edad < p.edadMinima || edad > p.edadMaxima) {
    throw new ErrorValidacion(
      `En una ${p.nombreTipo.toLowerCase()} la edad debe estar entre ${p.edadMinima} y ${p.edadMaxima} años.`,
      'edad',
    );
  }
  return edad;
}
