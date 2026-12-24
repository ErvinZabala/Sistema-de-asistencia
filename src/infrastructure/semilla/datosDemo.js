/**
 * Datos de demostración: una unidad educativa FICTICIA de Santa Cruz.
 * Los nombres se generan combinando listas comunes y los teléfonos son
 * inventados; cualquier coincidencia es casual.
 * Las fechas de la gestión se calculan a partir del año de "hoy" en el sembrador.
 */
export const UNIDAD = {
  id: 'ue',
  nombre: 'Unidad Educativa Villa Esperanza (demo)',
  codigoSie: '80900000',
  distrito: 'Distrito Educativo Santa Cruz 3',
  director: 'Lic. Gladys Rocha Paz',
  regente: 'Prof. Marcelo Antelo Suárez',
  reglas: { faltasSeguidas: 3, faltasMes: 5, atrasosMes: 6, asistenciaMinima: 85 },
};

export const MAESTROS = [
  { id: 'm-flores', nombres: 'Carmen Rosa', apellidos: 'Flores Vaca', especialidad: 'Maestra de inicial', telefono: '70010021' },
  { id: 'm-mamani', nombres: 'Lidia', apellidos: 'Mamani Choque', especialidad: 'Maestra de primaria', telefono: '70010022' },
  { id: 'm-justiniano', nombres: 'Wilma', apellidos: 'Justiniano Rojas', especialidad: 'Maestra de primaria', telefono: '70010023' },
  { id: 'm-gutierrez', nombres: 'Ramiro', apellidos: 'Gutiérrez Peña', especialidad: 'Maestro de primaria', telefono: '70010024' },
  { id: 'm-quispe', nombres: 'Fernando', apellidos: 'Quispe Arteaga', especialidad: 'Matemática', telefono: '70010025' },
  { id: 'm-roca', nombres: 'Silvia', apellidos: 'Roca Aguilera', especialidad: 'Comunicación y Lenguajes', telefono: '70010026' },
  { id: 'm-vargas', nombres: 'Hugo', apellidos: 'Vargas Montaño', especialidad: 'Ciencias Sociales', telefono: '70010027' },
  { id: 'm-cuellar', nombres: 'Patricia', apellidos: 'Cuéllar Soliz', especialidad: 'Educación Física y Deportes', telefono: '70010028' },
];

/** Paralelos de la gestión: inicial y primaria por la mañana, secundaria por la tarde. */
export const PARALELOS = [
  { id: 'ini2a', nivel: 'inicial', grado: 2, letra: 'A', turno: 'manana', maestroId: 'm-flores', aula: 'Aula 1', cantidad: 18 },
  { id: 'pri1a', nivel: 'primaria', grado: 1, letra: 'A', turno: 'manana', maestroId: 'm-mamani', aula: 'Aula 4', cantidad: 22 },
  { id: 'pri3a', nivel: 'primaria', grado: 3, letra: 'A', turno: 'manana', maestroId: 'm-justiniano', aula: 'Aula 6', cantidad: 24 },
  { id: 'pri6a', nivel: 'primaria', grado: 6, letra: 'A', turno: 'manana', maestroId: 'm-gutierrez', aula: 'Aula 9', cantidad: 25 },
  { id: 'sec1a', nivel: 'secundaria', grado: 1, letra: 'A', turno: 'tarde', maestroId: 'm-quispe', aula: 'Aula 4', cantidad: 26 },
  { id: 'sec4a', nivel: 'secundaria', grado: 4, letra: 'A', turno: 'tarde', maestroId: 'm-roca', aula: 'Aula 7', cantidad: 25 },
  { id: 'sec6a', nivel: 'secundaria', grado: 6, letra: 'A', turno: 'tarde', maestroId: 'm-vargas', aula: 'Aula 9', cantidad: 23 },
];

export const NOMBRES_F = [
  'Valentina', 'Camila', 'Sofía', 'Isabella', 'Luciana', 'Mariana', 'Daniela', 'Fernanda', 'Gabriela', 'Jimena', 'Nicole', 'Paola',
  'Ana Belén', 'Micaela', 'Andrea', 'Wara', 'Abigail', 'Antonella', 'Ximena', 'Rocío', 'Alejandra', 'Naira', 'Belén', 'Zoe',
];

export const NOMBRES_M = [
  'Mateo', 'Santiago', 'Sebastián', 'Thiago', 'Matías', 'Joaquín', 'Diego', 'Gael', 'Adrián', 'Bruno', 'Daniel', 'Leonardo',
  'José Luis', 'Juan Pablo', 'Rodrigo', 'Mauricio', 'Alejandro', 'Emiliano', 'Kevin', 'Iván', 'Samuel', 'Andrés', 'Tupac', 'Fabricio',
];

export const ADULTOS_F = ['Rosa', 'María', 'Elena', 'Patricia', 'Sandra', 'Carmen', 'Julia', 'Silvia', 'Mónica', 'Verónica', 'Teresa', 'Norma'];
export const ADULTOS_M = ['Juan', 'Carlos', 'Luis', 'Jorge', 'Mario', 'Roberto', 'Víctor', 'Freddy', 'Edwin', 'Germán', 'Óscar', 'René'];

export const APELLIDOS = [
  'Aguilera', 'Antelo', 'Arteaga', 'Ávila', 'Céspedes', 'Chávez', 'Choque', 'Condori', 'Cuéllar', 'Durán', 'Flores', 'Gutiérrez',
  'Justiniano', 'Lino', 'Mamani', 'Melgar', 'Mercado', 'Montero', 'Moreno', 'Ortiz', 'Paz', 'Peña', 'Quispe', 'Ribera', 'Rivero',
  'Roca', 'Rojas', 'Saavedra', 'Salvatierra', 'Suárez', 'Terrazas', 'Vaca', 'Velasco', 'Zambrana', 'Zeballos', 'Ticona',
];

export const NOTAS_LICENCIA = ['Cita médica', 'Malestar, avisó la madre', 'Viaje familiar', 'Trámite de documentos', 'Duelo familiar'];
export const NOTAS_ATRASO = ['', '', '', 'Llegó 08:20', 'Transporte', ''];

/** Domingo de Pascua (algoritmo de Meeus/Jones/Butcher). */
export function pascua(anio) {
  const a = anio % 19; const b = Math.floor(anio / 100); const c = anio % 100;
  const d = Math.floor(b / 4); const e = b % 4; const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3); const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4); const k = c % 4; const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return `${anio}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}
