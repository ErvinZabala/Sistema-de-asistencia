/**
 * Datos de demostración: una universidad y un colegio FICTICIOS.
 * Las fechas de los periodos se calculan relativas a "hoy" en el sembrador.
 * `perfil` solo lo usa el sembrador para simular un historial realista.
 */
const L = 1; const MA = 2; const MI = 3; const J = 4; const V = 5; const S = 6;
const semana = (inicio, fin, aulaId, dias = [L, MA, MI, J, V]) => dias.map((dia) => ({ dia, inicio, fin, aulaId }));

export const INSTITUCIONES_DEMO = [
  {
    id: 'uni-horizonte',
    nombre: 'Universidad Horizonte (demo)',
    tipo: 'universidad',
    politica: { umbralRiesgo: 80, tardanzaCuentaComoAsistencia: true, tardanzasPorFalta: 3 },
    programas: [
      { id: 'sis', nombre: 'Ingeniería de Sistemas', unidadAcademica: 'Facultad de Ciencias y Tecnología', etapas: 10 },
      { id: 'adm', nombre: 'Administración de Empresas', unidadAcademica: 'Facultad de Ciencias Económicas', etapas: 9 },
    ],
    asignaturas: [
      { id: 'inf-210', programaId: 'sis', etapa: 3, nombre: 'Programación Orientada a Objetos', sigla: 'INF-210' },
      { id: 'inf-225', programaId: 'sis', etapa: 4, nombre: 'Taller Web', sigla: 'INF-225' },
      { id: 'inf-310', programaId: 'sis', etapa: 5, nombre: 'Base de Datos I', sigla: 'INF-310' },
      { id: 'inf-110', programaId: 'sis', etapa: 1, nombre: 'Introducción a la Programación', sigla: 'INF-110' },
      { id: 'adm-101', programaId: 'adm', etapa: 1, nombre: 'Introducción a la Administración', sigla: 'ADM-101' },
    ],
    periodos: [
      { id: 'sem-1', nombre: 'Semestre 1', desdeSemanas: -40, hastaSemanas: -21 },
      { id: 'sem-2', nombre: 'Semestre 2', desdeSemanas: -16, hastaSemanas: 3 },
    ],
    aulas: [
      { id: 'lab-3', nombre: 'Laboratorio 3', capacidad: 30, ubicacion: 'Bloque C, planta baja' },
      { id: 'aula-236', nombre: 'Aula 236', capacidad: 45, ubicacion: 'Bloque B, piso 2' },
      { id: 'aula-110', nombre: 'Aula 110', capacidad: 60, ubicacion: 'Bloque A, piso 1' },
    ],
    cursos: [
      {
        id: 'poo', asignaturaId: 'inf-210', programaId: 'sis', etapa: 3, periodoId: 'sem-2', paralelo: 'SA',
        nombre: 'Programación Orientada a Objetos', docente: 'Lic. Juan Vargas', imagen: 'img/3820290_4cfe.jpg',
        aulaId: 'lab-3', cupo: 30,
        horario: [...semana('08:00', '09:30', 'lab-3', [L, MI])],
        estudiantes: [
          { id: 'poo-01', nombre: 'Edgar Zambrana', edad: 20, avatar: 'img/hombre-joven (1).png' },
          { id: 'poo-02', nombre: 'Yuliana Ávila', edad: 24, avatar: 'img/mujer.png' },
          { id: 'poo-03', nombre: 'José Chavez', edad: 19, avatar: 'img/chico (2).png', perfil: 'riesgo' },
          { id: 'poo-04', nombre: 'Lucia Hinojosa', edad: 22, avatar: 'img/mujer (1).png' },
          { id: 'poo-05', nombre: 'Pedro Gomez', edad: 20, avatar: 'img/hombre (2).png' },
          { id: 'poo-06', nombre: 'Emanuel Vaca', edad: 21, avatar: 'img/mujeres (3).png' },
          { id: 'poo-07', nombre: 'Lider Ortiz', edad: 20, avatar: 'img/hombre (1).png', perfil: 'riesgo' },
          { id: 'poo-08', nombre: 'Nathaly Veizaga', edad: 18, avatar: 'img/mujeres.png' },
          { id: 'poo-09', nombre: 'Sebastian Hurtado', edad: 24, avatar: 'img/nino (1).png' },
          { id: 'poo-10', nombre: 'Yisel Ferrufino', edad: 18, avatar: 'img/nina (2).png' },
        ],
      },
      {
        id: 'taller-web', asignaturaId: 'inf-225', programaId: 'sis', etapa: 4, periodoId: 'sem-2', paralelo: 'SB',
        nombre: 'Taller Web', docente: 'Lic. María Suárez', imagen: 'img/Material-Design-HTML5-Templates.png',
        aulaId: 'lab-3', cupo: 30,
        horario: [...semana('18:15', '19:45', 'lab-3', [MA, J])],
        estudiantes: [
          { id: 'tw-01', nombre: 'Ervin Zabala', edad: 18, avatar: 'img/hombre.png', perfil: 'ejemplar' },
          { id: 'tw-02', nombre: 'Danna García', edad: 19, avatar: 'img/nina (3).png' },
          { id: 'tw-03', nombre: 'Nestor Torrico', edad: 18, avatar: 'img/hombre-joven (2).png' },
          { id: 'tw-04', nombre: 'Ana Rivera', edad: 21, avatar: 'img/mujer (2).png' },
          { id: 'tw-05', nombre: 'Jimmy Vacadiez', edad: 21, avatar: 'img/hombre-joven (1).png', perfil: 'riesgo' },
          { id: 'tw-06', nombre: 'Luciana Espinoza', edad: 19, avatar: 'img/mujer-joven (1).png' },
          { id: 'tw-07', nombre: 'Diego Rojas', edad: 23, avatar: 'img/avatar-de-hombre.png' },
          { id: 'tw-08', nombre: 'Claudia Cueto', edad: 19, avatar: 'img/estudiante (1).png' },
        ],
      },
      {
        id: 'base-de-datos', asignaturaId: 'inf-310', programaId: 'sis', etapa: 5, periodoId: 'sem-2', paralelo: 'SA',
        nombre: 'Base de Datos I', docente: 'Lic. Carlos Rojas', imagen: 'img/1414462359.jpg',
        aulaId: 'aula-236', cupo: 45,
        horario: [{ dia: V, inicio: '10:00', fin: '11:30', aulaId: 'aula-236' }, { dia: S, inicio: '08:00', fin: '09:30', aulaId: 'aula-236' }],
        estudiantes: [
          { id: 'bd-01', nombre: 'Jorge Montaño', edad: 21, avatar: 'img/estudiante.png' },
          { id: 'bd-02', nombre: 'Maria Rodriguez', edad: 22, avatar: 'img/mujer-joven.png' },
          { id: 'bd-03', nombre: 'Juan Roca', edad: 23, avatar: 'img/nino.png' },
          { id: 'bd-04', nombre: 'Nayeli Villa', edad: 18, avatar: 'img/nina.png', perfil: 'riesgo' },
          { id: 'bd-05', nombre: 'Luis Canaviri', edad: 18, avatar: 'img/patinador.png' },
          { id: 'bd-06', nombre: 'Melany Gutierrez', edad: 20, avatar: 'img/nina (4).png' },
          { id: 'bd-07', nombre: 'Lucas Suarez', edad: 23, avatar: 'img/hombre-joven.png' },
          { id: 'bd-08', nombre: 'Soledad Ortizo', edad: 25, avatar: 'img/nina (3).png' },
          { id: 'bd-09', nombre: 'Pablo Silva', edad: 20, avatar: 'img/estudiante.png' },
          { id: 'bd-10', nombre: 'Michel Rios', edad: 21, avatar: 'img/nina (2).png' },
          { id: 'bd-11', nombre: 'Edson Castellón', edad: 24, avatar: 'img/chico (1).png' },
          { id: 'bd-12', nombre: 'Cielo Lopez', edad: 18, avatar: 'img/nina (1).png' },
        ],
      },
    ],
  },
  {
    id: 'ue-arcoiris',
    nombre: 'Unidad Educativa Arcoíris (demo)',
    tipo: 'colegio',
    politica: { umbralRiesgo: 85, tardanzaCuentaComoAsistencia: true, tardanzasPorFalta: 3 },
    programas: [
      { id: 'ini', nombre: 'Inicial', etapas: 2 },
      { id: 'pri', nombre: 'Primaria', etapas: 6 },
      { id: 'sec', nombre: 'Secundaria', etapas: 6 },
    ],
    asignaturas: [
      { id: 'mat-p5', programaId: 'pri', etapa: 5, nombre: 'Matemática' },
      { id: 'cso-p5', programaId: 'pri', etapa: 5, nombre: 'Ciencias Sociales' },
      { id: 'mat-s3', programaId: 'sec', etapa: 3, nombre: 'Matemática' },
      { id: 'com-s3', programaId: 'sec', etapa: 3, nombre: 'Comunicación y Lenguajes' },
      { id: 'bio-s3', programaId: 'sec', etapa: 3, nombre: 'Biología – Geografía' },
      { id: 'fis-s6', programaId: 'sec', etapa: 6, nombre: 'Física – Química' },
    ],
    periodos: [{ id: 'gestion', nombre: 'Gestión', desdeSemanas: -42, hastaSemanas: 2 }],
    aulas: [
      { id: 'a-5a', nombre: 'Aula 5A', capacidad: 32, ubicacion: 'Pabellón primaria' },
      { id: 'a-3b', nombre: 'Aula 3B', capacidad: 35, ubicacion: 'Pabellón secundaria, piso 1' },
      { id: 'a-6a', nombre: 'Aula 6A', capacidad: 35, ubicacion: 'Pabellón secundaria, piso 2' },
      { id: 'a-lab', nombre: 'Laboratorio de Ciencias', capacidad: 24, ubicacion: 'Pabellón secundaria' },
    ],
    cursos: [
      {
        id: 'pri-5a', programaId: 'pri', etapa: 5, periodoId: 'gestion', paralelo: 'A',
        nombre: '5.º de Primaria "A"', docente: 'Prof. Rosa Méndez', aulaId: 'a-5a', cupo: 32,
        horario: semana('08:00', '12:30', 'a-5a'),
        estudiantes: [
          { id: 'p5-01', nombre: 'Mateo Justiniano', edad: 10, avatar: 'img/nino.png' },
          { id: 'p5-02', nombre: 'Valentina Suárez', edad: 10, avatar: 'img/nina.png' },
          { id: 'p5-03', nombre: 'Thiago Ribera', edad: 11, avatar: 'img/chico.png' },
          { id: 'p5-04', nombre: 'Camila Áñez', edad: 10, avatar: 'img/nina (1).png' },
          { id: 'p5-05', nombre: 'Santiago Vaca', edad: 11, avatar: 'img/nino (1).png' },
          { id: 'p5-06', nombre: 'Isabella Rojas', edad: 10, avatar: 'img/nina (2).png' },
          { id: 'p5-07', nombre: 'Benjamín Peña', edad: 11, avatar: 'img/chico (1).png' },
          { id: 'p5-08', nombre: 'Luciana Mercado', edad: 10, avatar: 'img/chica.png' },
          { id: 'p5-09', nombre: 'Joaquín Saucedo', edad: 11, avatar: 'img/chico (2).png', perfil: 'riesgo' },
          { id: 'p5-10', nombre: 'Antonella Durán', edad: 10, avatar: 'img/nina (4).png' },
        ],
      },
      {
        id: 'sec-3b', programaId: 'sec', etapa: 3, periodoId: 'gestion', paralelo: 'B',
        nombre: '3.º de Secundaria "B"', docente: 'Prof. Jorge Salvatierra', aulaId: 'a-3b', cupo: 35,
        horario: semana('13:30', '18:00', 'a-3b'),
        estudiantes: [
          { id: 's3-01', nombre: 'Diego Céspedes', edad: 15, avatar: 'img/adolescente.png' },
          { id: 's3-02', nombre: 'Fernanda Paz', edad: 14, avatar: 'img/mujeres (1).png' },
          { id: 's3-03', nombre: 'Gabriel Montero', edad: 15, avatar: 'img/patinador.png', perfil: 'riesgo' },
          { id: 's3-04', nombre: 'Daniela Roca', edad: 14, avatar: 'img/futbolista-femenina.png' },
          { id: 's3-05', nombre: 'Sebastián Arteaga', edad: 15, avatar: 'img/hombre-joven.png' },
          { id: 's3-06', nombre: 'Mariana Zeballos', edad: 14, avatar: 'img/mujeres (2).png' },
          { id: 's3-07', nombre: 'Alejandro Lino', edad: 15, avatar: 'img/estudiante.png' },
          { id: 's3-08', nombre: 'Paula Vargas', edad: 14, avatar: 'img/mujer-joven.png' },
          { id: 's3-09', nombre: 'Rodrigo Chávez', edad: 16, avatar: 'img/hombre-joven (2).png', perfil: 'riesgo' },
          { id: 's3-10', nombre: 'Sofía Terrazas', edad: 15, avatar: 'img/mujeres (4).png' },
        ],
      },
      {
        id: 'sec-6a', programaId: 'sec', etapa: 6, periodoId: 'gestion', paralelo: 'A',
        nombre: '6.º de Secundaria "A"', docente: 'Prof. Ana Lucía Cuéllar', aulaId: 'a-6a', cupo: 35,
        horario: semana('08:00', '12:30', 'a-6a'),
        estudiantes: [
          { id: 's6-01', nombre: 'Andrés Melgar', edad: 17, avatar: 'img/hombre (1).png' },
          { id: 's6-02', nombre: 'Natalia Gutiérrez', edad: 17, avatar: 'img/mujeres (5).png' },
          { id: 's6-03', nombre: 'Emilio Antelo', edad: 18, avatar: 'img/avatar-de-hombre.png' },
          { id: 's6-04', nombre: 'Carla Velasco', edad: 17, avatar: 'img/mujer-joven (1).png' },
          { id: 's6-05', nombre: 'Bruno Salazar', edad: 17, avatar: 'img/hombre-joven (1).png', perfil: 'ejemplar' },
          { id: 's6-06', nombre: 'Jimena Rivero', edad: 18, avatar: 'img/estudiante (1).png' },
          { id: 's6-07', nombre: 'Adrián Flores', edad: 17, avatar: 'img/hombre.png' },
          { id: 's6-08', nombre: 'Renata Moreno', edad: 17, avatar: 'img/mujer (2).png' },
        ],
      },
    ],
  },
];

/** Avatares disponibles al inscribir un estudiante nuevo. */
export const AVATARES = [
  'img/chico.png', 'img/chica.png', 'img/adolescente.png', 'img/futbolista-femenina.png',
  'img/hombre-joven.png', 'img/mujer-joven.png', 'img/mujeres (1).png', 'img/mujeres (2).png',
  'img/nino.png', 'img/nina.png', 'img/hombre (1).png', 'img/mujeres (5).png',
];

export const JUSTIFICACIONES_DEMO = [
  'Cita médica con certificado',
  'Representación deportiva',
  'Trámite familiar autorizado',
  'Viaje familiar con permiso',
];
