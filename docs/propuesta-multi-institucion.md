# Propuesta: Gestor de Asistencias para colegios y universidades

> Estado: **fases 1 y 2 implementadas** (estructura académica, aulas, horarios con choques y política configurable). Fases 3 y 4 pendientes (requieren backend).
> Objetivo: que la misma aplicación sirva para una **unidad educativa** (inicial, primaria, secundaria) y para una **universidad** (facultades, carreras, materias), permitiendo crear su estructura académica, sus aulas y sus horarios, y tomar asistencia sobre esa estructura.

## 1. ¿Es posible? Sí, y la arquitectura actual ayuda

Hoy el sistema tiene un modelo plano: `Curso → Estudiantes → Sesiones`. Para colegios y universidades hay que agregar **la estructura académica que está por encima del curso** y **los espacios y horarios** que lo rodean.

Como el proyecto ya usa Arquitectura Cebolla:

- Las nuevas reglas (jerarquías, cupos, choques de horario) se agregan en el **dominio** y se prueban sin navegador.
- Los casos de uso nuevos (crear carrera, abrir paralelo, asignar aula) son clases independientes en **aplicación**.
- Cuando haya backend, solo se cambian los repositorios en **infraestructura**. La UI y las reglas no cambian.

## 2. Lo que dice el dominio real

| Tema | Hallazgo | Consecuencia para el diseño |
|---|---|---|
| Estructura escolar en Bolivia (Ley 070) | Subsistema regular con **Inicial**, **Primaria** (1.º a 6.º) y **Secundaria** (1.º a 6.º). | El colegio se organiza por *nivel → año de escolaridad → paralelo* (ej. "3.º de Secundaria B"). |
| Normas de gestión escolar | El Ministerio publica cada año la RM "Normas Generales para la Gestión Educativa" (la vigente es la RM 0001/2026). | Las reglas cambian cada gestión, así que **no hay que dejarlas fijas en el código**. |
| Universidades | Cada universidad (incluso cada facultad) fija su propio mínimo de asistencia. No encontré una cifra oficial de la UAGRM. En otros países es común el 80 %. | El umbral del 80 % pasa a ser una **política configurable por institución**. |
| Modelos de sistemas académicos | La práctica común es una base compartida con un **id de institución en cada registro** (multi-tenant). La asistencia se registra por **sesión de clase** (un grupo en una fecha y hora), no solo por estudiante y materia. | Cada entidad pertenece a una `Institucion`. La `SesionAsistencia` actual ya tiene la forma correcta; solo falta vincularla a grupo, horario y aula. |

## 3. Modelo unificado (un solo núcleo, dos vocabularios)

La clave es **no hacer dos sistemas**, sino un núcleo genérico con una **plantilla** que cambia los nombres y algunas reglas según el tipo de institución.

| Concepto genérico (dominio) | Colegio | Universidad |
|---|---|---|
| `Institucion` | Unidad educativa | Universidad |
| `Sede` (opcional) | Turno o local | Campus |
| `UnidadAcademica` | — (no aplica) | Facultad |
| `Programa` | Nivel (Inicial, Primaria, Secundaria) | Carrera |
| `Etapa` | Año de escolaridad (1.º…6.º) | Semestre del plan de estudios |
| `Asignatura` | Área / materia | Materia (sigla, créditos, prerrequisitos) |
| `PeriodoAcademico` | Gestión 2026 (trimestres) | Semestre 1-2026 |
| `Grupo` | Paralelo (3.º B): los mismos estudiantes en todas las materias | Grupo de una materia (INF-110 "SA"): inscripción individual |
| `Aula` | Aula / laboratorio | Ambiente (edificio, piso, capacidad) |
| `BloqueHorario` | Lunes 08:00–08:40, Aula 12 | Martes 18:15–19:45, Aula 236-B |
| `Inscripcion` | Matrícula al paralelo | Inscripción a cada grupo de materia |
| `SesionAsistencia` (ya existe) | Clase o jornada del día | Clase de la materia |
| `PoliticaAsistencia` | Registro por jornada o por materia, aviso al tutor | Umbral para el derecho a examen, tardanzas que equivalen a una falta |

```mermaid
erDiagram
  INSTITUCION ||--o{ SEDE : tiene
  INSTITUCION ||--|| POLITICA_ASISTENCIA : define
  INSTITUCION ||--o{ UNIDAD_ACADEMICA : "organiza (facultades)"
  UNIDAD_ACADEMICA ||--o{ PROGRAMA : ofrece
  INSTITUCION ||--o{ PROGRAMA : "ofrece (niveles)"
  PROGRAMA ||--o{ ETAPA : "se divide en"
  ETAPA ||--o{ ASIGNATURA : contiene
  INSTITUCION ||--o{ PERIODO_ACADEMICO : abre
  SEDE ||--o{ AULA : tiene
  ASIGNATURA ||--o{ GRUPO : "se dicta como"
  PERIODO_ACADEMICO ||--o{ GRUPO : "en el periodo"
  GRUPO }o--|| PERSONA : "docente"
  GRUPO ||--o{ BLOQUE_HORARIO : "se reúne en"
  BLOQUE_HORARIO }o--|| AULA : "usa"
  GRUPO ||--o{ INSCRIPCION : tiene
  INSCRIPCION }o--|| PERSONA : "estudiante"
  GRUPO ||--o{ SESION_ASISTENCIA : registra
  SESION_ASISTENCIA ||--o{ REGISTRO : contiene
```

### Reglas de negocio nuevas (dominio)

- **Jerarquía consistente:** una asignatura pertenece a una etapa de un programa de la **misma** institución. Nunca se mezclan datos entre instituciones.
- **Cupo:** los inscritos en un grupo no pueden superar el cupo del grupo **ni la capacidad del aula**.
- **Choques de horario:** un aula no puede tener dos bloques que se crucen, y un docente tampoco. En universidad también se valida que un estudiante no tenga choques al inscribirse.
- **Política configurable:** umbral de riesgo, si la tardanza cuenta como asistencia, cuántas tardanzas equivalen a una falta y si las licencias necesitan respaldo.
- **Periodo cerrado:** no se registra asistencia fuera de las fechas del periodo ni en feriados (calendario académico).
- **Prerrequisitos (universidad, fase posterior):** no se inscribe en INF-120 sin haber aprobado INF-110.

## 4. Roles

| Rol | Puede |
|---|---|
| Administrador de la institución | Crear la estructura (niveles o carreras), periodos, aulas y políticas. |
| Director, coordinador o jefe de carrera | Abrir grupos o paralelos, asignar docentes y horarios, ver reportes de su ámbito. |
| Docente | Tomar asistencia de **sus** grupos y ver sus reportes. |
| Estudiante | Ver su propia asistencia y sus alertas. |
| Padre o tutor (colegio) | Ver la asistencia de su hijo o hija y recibir avisos. |

Los roles requieren **autenticación real**, y eso requiere **backend** (ver decisiones).

## 5. Plan por fases

| Fase | Qué se entrega | ¿Necesita backend? |
|---|---|---|
| **1. Estructura académica** | Plantillas Colegio y Universidad, CRUD de programas, etapas, asignaturas, periodos, grupos/paralelos y aulas, política configurable, selector de institución con 2 instituciones de demostración ficticias. La toma de asistencia actual pasa a funcionar sobre `Grupo`. | No (sigue en localStorage) |
| **2. Horarios e inscripciones** | Horario semanal por grupo con aula, detección de choques (aula, docente, estudiante), cupos e inscripción. La pantalla "Hoy" muestra las clases del día del docente según su horario. | No |
| **3. Backend y usuarios** | API REST (Express) con base de datos, autenticación y roles, multi-institución real. Los repositorios de la API implementan los mismos puertos. | Sí |
| **4. Valor extra** | Portal de estudiantes y tutores, avisos por correo cuando alguien entra en riesgo, asistencia con código QR, importación de estudiantes desde Excel, calendario académico y feriados. | Sí |

Las fases 1 y 2 ya hacen que el proyecto **se vea como un SaaS educativo** en el portafolio, sin cambiar la infraestructura. Las fases 3 y 4 lo convierten en un sistema full stack.

## 6. Decisiones que necesito de ti

1. **¿Por dónde empezamos?** Recomendación: fases 1 y 2 primero (alto impacto visual, sin cambiar la infraestructura).
2. **Base de datos para la fase 3:** MongoDB (ya lo usas en SCZ-GO) o PostgreSQL. Los datos de este dominio son muy relacionales (jerarquías, cupos, horarios), así que PostgreSQL encaja mejor y además suma una tecnología distinta al portafolio.
3. **Autenticación:** propia (JWT y contraseñas con hash) o un proveedor externo.
4. **Nombres de las instituciones de demostración:** deben ser ficticios (no usar el nombre ni el logo de una universidad o colegio real).

## Fuentes

- [Ley 070 "Avelino Siñani – Elizardo Pérez" (texto en SITEAL/UNESCO)](https://siteal.iiep.unesco.org/sites/default/files/sit_accion_files/ley_70-2010.pdf)
- [Normas Generales para la Gestión Educativa – Subsistema de Educación Regular (SITEAL)](https://siteal.iiep.unesco.org/bdnp/3462/normas-generales-gestion-educativa-subsistema-educacion-regular)
- [Resolución Ministerial 2024 – Normas de gestión (SITEAL)](https://siteal.iiep.unesco.org/sites/default/files/sit_accion_files/resolucion_2024.pdf)
- [Reglamento de Régimen Estudiantil – USFX](https://defensores.usfx.bo/Documentos/Reglamento-Regimen-Estudiantil.pdf)
- [Normativa para docentes – UCB Tarija](https://tja.ucb.edu.bo/wp-content/uploads/2019/08/Normativa-para-Docentes-Reglamento-y-Procedimientos.pdf)
- [Modelo multi-tenant con id de institución en claves compuestas (Nile)](https://www.thenile.dev/docs/getting-started/usecases/schoology.md)
- [Modelo de datos académico: College, Department, Room, Program, Course (CurricuLab)](https://curriculab.github.io/docs/architecture/data-model)
- [Guía de base de datos para gestión estudiantil (OpenEduCat)](https://openeducat.org/es/articles/student-management-system-database-guide/)
