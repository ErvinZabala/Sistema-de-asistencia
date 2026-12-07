/**
 * Datos de demostración: una universidad FICTICIA. Nombres de personas
 * generados combinando listas comunes; cualquier coincidencia es casual.
 * Las fechas del periodo se calculan relativas a "hoy" en el sembrador.
 */
const L = 1; const MA = 2; const MI = 3; const J = 4; const V = 5;
const b = (dia, inicio, fin, aulaId, tipo = 'teoria') => ({ dia, inicio, fin, aulaId, tipo });

export const UNIVERSIDAD = {
  id: 'uh',
  nombre: 'Universidad Horizonte (demo)',
  sigla: 'UH',
  coordinacion: 'Lic. Ana Pérez Salvatierra',
  politica: { umbralExamen: 80, umbralExcepcion: 70, umbralPractica: null, tardanzaCuentaComoAsistencia: true, tardanzasPorFalta: 3 },
  carreras: [
    { id: 'sis', nombre: 'Ingeniería de Sistemas', facultad: 'Facultad de Ciencias y Tecnología', semestres: 10 },
    { id: 'com', nombre: 'Ingeniería Comercial', facultad: 'Facultad de Ciencias Económicas', semestres: 9 },
  ],
  materias: [
    { id: 'inf110', carreraId: 'sis', semestre: 1, sigla: 'INF-110', nombre: 'Introducción a la Programación' },
    { id: 'mat101', carreraId: 'sis', semestre: 1, sigla: 'MAT-101', nombre: 'Cálculo I' },
    { id: 'inf120', carreraId: 'sis', semestre: 2, sigla: 'INF-120', nombre: 'Programación I' },
    { id: 'inf210', carreraId: 'sis', semestre: 3, sigla: 'INF-210', nombre: 'Programación Orientada a Objetos' },
    { id: 'inf220', carreraId: 'sis', semestre: 3, sigla: 'INF-220', nombre: 'Estructuras de Datos' },
    { id: 'inf225', carreraId: 'sis', semestre: 4, sigla: 'INF-225', nombre: 'Taller Web' },
    { id: 'inf310', carreraId: 'sis', semestre: 5, sigla: 'INF-310', nombre: 'Base de Datos I' },
    { id: 'inf320', carreraId: 'sis', semestre: 5, sigla: 'INF-320', nombre: 'Ingeniería de Software' },
    { id: 'com101', carreraId: 'com', semestre: 1, sigla: 'COM-101', nombre: 'Introducción a la Administración' },
    { id: 'com210', carreraId: 'com', semestre: 2, sigla: 'COM-210', nombre: 'Contabilidad General' },
    { id: 'com220', carreraId: 'com', semestre: 3, sigla: 'COM-220', nombre: 'Marketing' },
  ],
  aulas: [
    { id: 'lab3', nombre: 'Laboratorio 3', capacidad: 30, ubicacion: 'Bloque C, planta baja' },
    { id: 'lab4', nombre: 'Laboratorio 4', capacidad: 30, ubicacion: 'Bloque C, planta baja' },
    { id: 'a236', nombre: 'Aula 236', capacidad: 45, ubicacion: 'Bloque B, piso 2' },
    { id: 'a205', nombre: 'Aula 205', capacidad: 40, ubicacion: 'Bloque B, piso 2' },
    { id: 'a110', nombre: 'Aula 110', capacidad: 60, ubicacion: 'Bloque A, piso 1' },
  ],
};

export const DOCENTES = [
  { id: 'd-vargas', titulo: 'Lic.', nombres: 'Juan Carlos', apellidos: 'Vargas Rocha', correo: 'jvargas@horizonte.example' },
  { id: 'd-suarez', titulo: 'Ing.', nombres: 'María Fernanda', apellidos: 'Suárez Antelo', correo: 'msuarez@horizonte.example' },
  { id: 'd-rojas', titulo: 'Lic.', nombres: 'Carlos', apellidos: 'Rojas Méndez', correo: 'crojas@horizonte.example' },
  { id: 'd-gutierrez', titulo: 'MSc.', nombres: 'Patricia', apellidos: 'Gutiérrez Lino', correo: 'pgutierrez@horizonte.example' },
  { id: 'd-saucedo', titulo: 'Ing.', nombres: 'Roberto', apellidos: 'Saucedo Paz', correo: 'rsaucedo@horizonte.example' },
  { id: 'd-justiniano', titulo: 'Lic.', nombres: 'Elena', apellidos: 'Justiniano Cuéllar', correo: 'ejustiniano@horizonte.example' },
];

/** Cursos del periodo vigente. `cohorte` indica qué grupo de estudiantes se inscribe. */
export const CURSOS = [
  { id: 'inf210-sa', materiaId: 'inf210', grupo: 'SA', docenteId: 'd-vargas', aulaId: 'lab3', cupo: 30, cohortes: ['s3'],
    horario: [b(L, '08:00', '09:30', 'lab3'), b(MI, '08:00', '09:30', 'lab3'), b(V, '08:00', '09:30', 'lab3', 'practica')] },
  { id: 'inf220-sa', materiaId: 'inf220', grupo: 'SA', docenteId: 'd-gutierrez', aulaId: 'a205', cupo: 40, cohortes: ['s3'],
    horario: [b(MA, '08:00', '09:30', 'a205'), b(J, '08:00', '09:30', 'a205')] },
  { id: 'inf225-sb', materiaId: 'inf225', grupo: 'SB', docenteId: 'd-suarez', aulaId: 'lab4', cupo: 30, cohortes: ['s3', 's5'], limite: 26,
    horario: [b(MA, '18:15', '19:45', 'lab4'), b(J, '18:15', '19:45', 'lab4', 'practica')] },
  { id: 'inf310-sa', materiaId: 'inf310', grupo: 'SA', docenteId: 'd-rojas', aulaId: 'a236', cupo: 45, cohortes: ['s5'],
    horario: [b(L, '10:00', '11:30', 'a236'), b(MI, '10:00', '11:30', 'a236')] },
  { id: 'inf320-sa', materiaId: 'inf320', grupo: 'SA', docenteId: 'd-saucedo', aulaId: 'a236', cupo: 45, cohortes: ['s5'],
    horario: [b(MA, '10:00', '11:30', 'a236'), b(J, '10:00', '11:30', 'a236')] },
  { id: 'inf110-sa', materiaId: 'inf110', grupo: 'SA', docenteId: 'd-vargas', aulaId: 'lab4', cupo: 30, cohortes: ['s1'],
    horario: [b(L, '14:00', '15:30', 'lab4'), b(MI, '14:00', '15:30', 'lab4'), b(V, '14:00', '15:30', 'lab4', 'practica')] },
  { id: 'com210-sa', materiaId: 'com210', grupo: 'SA', docenteId: 'd-justiniano', aulaId: 'a110', cupo: 60, cohortes: ['c2'],
    horario: [b(L, '19:00', '20:30', 'a110'), b(MI, '19:00', '20:30', 'a110')] },
  { id: 'com220-sa', materiaId: 'com220', grupo: 'SA', docenteId: 'd-justiniano', aulaId: 'a110', cupo: 60, cohortes: ['c2'],
    horario: [b(MA, '19:00', '20:30', 'a110'), b(J, '19:00', '20:30', 'a110')] },
];

/** Cohortes de estudiantes: carrera, cantidad y prefijo de código. */
export const COHORTES = [
  { id: 's1', carreraId: 'sis', cantidad: 14, ingreso: 26 },
  { id: 's3', carreraId: 'sis', cantidad: 16, ingreso: 25 },
  { id: 's5', carreraId: 'sis', cantidad: 14, ingreso: 24 },
  { id: 'c2', carreraId: 'com', cantidad: 12, ingreso: 25 },
];

export const NOMBRES = [
  'Ana Lucía', 'Andrés', 'Bruno', 'Camila', 'Carla', 'Daniel', 'Daniela', 'Diego', 'Emilio', 'Fernanda', 'Gabriel', 'Isabel',
  'Jimena', 'Joaquín', 'Jorge', 'José Luis', 'Laura', 'Lucía', 'Luis Fernando', 'Mariana', 'Mateo', 'Natalia', 'Pablo', 'Paola',
  'Rodrigo', 'Santiago', 'Sebastián', 'Sofía', 'Valentina', 'Valeria', 'Ximena', 'Yuliana',
];

export const APELLIDOS = [
  'Áñez', 'Antelo', 'Arteaga', 'Ávila', 'Céspedes', 'Chávez', 'Cuéllar', 'Durán', 'Ferrufino', 'Flores', 'Gutiérrez', 'Hinojosa',
  'Justiniano', 'Lino', 'Melgar', 'Mercado', 'Montero', 'Moreno', 'Ortiz', 'Paz', 'Peña', 'Ribera', 'Rivero', 'Roca', 'Rojas',
  'Saavedra', 'Salvatierra', 'Saucedo', 'Suárez', 'Terrazas', 'Vaca', 'Velasco', 'Zambrana', 'Zeballos',
];

export const MOTIVOS_LICENCIA = [
  'Cita médica con certificado',
  'Representación deportiva universitaria',
  'Trámite académico en registro',
  'Duelo familiar (certificado)',
];
