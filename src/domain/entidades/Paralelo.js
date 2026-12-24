import { ErrorValidacion } from '../errores.js';
import { NIVELES, TURNOS, nivel, nombreGrado } from '../valores/Nivel.js';
import { entero, texto } from '../valores/Texto.js';

/**
 * Entidad Paralelo: un curso de un nivel y grado (p. ej. 3.° de Primaria «A»),
 * con su turno y la maestra o maestro responsable de pasar lista
 * (maestra de grado en inicial y primaria, asesor o asesora en secundaria).
 */
export class Paralelo {
  constructor({ id, nivel: claveNivel, grado, letra, turno = 'manana', maestroId = null, aula = null }) {
    if (!id) throw new ErrorValidacion('El paralelo necesita un identificador.', 'id');
    const n = nivel(claveNivel);
    const l = String(letra ?? '').trim().toUpperCase();
    if (!/^[A-F]$/.test(l)) throw new ErrorValidacion('El paralelo es una letra de la A a la F.', 'letra');
    if (!TURNOS[turno]) throw new ErrorValidacion('El turno debe ser mañana o tarde.', 'turno');
    this.id = id;
    this.nivel = n.clave;
    this.grado = entero(grado, 'grado', n.clave === 'inicial' ? 'La sección' : 'El año de escolaridad', 1, n.grados);
    this.letra = l;
    this.turno = turno;
    this.maestroId = maestroId || null;
    this.aula = texto(aula, 'aula', 'El aula', { min: 2, max: 30, requerido: false });
  }

  /** "3.° A" o "2.ª sección A". */
  get nombre() { return `${nombreGrado(this.nivel, this.grado)} ${this.letra}`; }

  /** "3.° A de Primaria". */
  get nombreCompleto() { return `${this.nombre} de ${NIVELES[this.nivel].corto}`; }

  /** Orden oficial: nivel, grado y letra. */
  get orden() { return NIVELES[this.nivel].orden * 100 + this.grado * 10 + this.letra.charCodeAt(0) - 64; }

  asignarMaestro(maestroId) {
    if (!maestroId) throw new ErrorValidacion('Selecciona a la maestra o maestro.', 'maestroId');
    this.maestroId = maestroId;
  }
}
