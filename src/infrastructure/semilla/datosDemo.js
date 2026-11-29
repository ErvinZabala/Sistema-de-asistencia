/**
 * Datos de demostración (los mismos cursos y estudiantes del proyecto original).
 * `perfil` solo lo usa el sembrador para simular un historial realista.
 */
export const CURSOS_DEMO = [
  {
    id: 'poo',
    nombre: 'Programación Orientada a Objetos',
    docente: 'Lic. Juan',
    imagen: 'img/3820290_4cfe.jpg',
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
    id: 'taller-web',
    nombre: 'Taller Web',
    docente: 'Lic. María',
    imagen: 'img/Material-Design-HTML5-Templates.png',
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
    id: 'base-de-datos',
    nombre: 'Base de Datos',
    docente: 'Lic. Carlos',
    imagen: 'img/1414462359.jpg',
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
];

/** Avatares disponibles al inscribir un estudiante nuevo. */
export const AVATARES = [
  'img/chico.png', 'img/chica.png', 'img/adolescente.png', 'img/futbolista-femenina.png',
  'img/hombre-joven.png', 'img/mujer-joven.png', 'img/mujeres (1).png', 'img/mujeres (2).png',
  'img/mujeres (4).png', 'img/mujeres (5).png', 'img/hombre (1).png', 'img/nina.png',
];

export const JUSTIFICACIONES_DEMO = [
  'Cita médica con certificado',
  'Representación deportiva universitaria',
  'Trámite académico en secretaría',
  'Viaje familiar autorizado',
];
