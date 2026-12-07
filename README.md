# Registro de Asistencia Universitaria

> Sistema web para que una universidad lleve **planillas de asistencia oficiales**: el docente registra cada clase, envía la planilla del mes, coordinación la **valida** y la planilla queda bloqueada como documento oficial, con firmas y código de verificación. Con esos datos sale la lista de **habilitados para el examen final**.
>
> Está hecho en JavaScript puro con **Arquitectura Cebolla (Onion Architecture)** e inyección de dependencias, sin dependencias ni paso de compilación, y tiene **93 pruebas automatizadas**.

![JavaScript](https://img.shields.io/badge/JavaScript-ES2023-f7df1e?logo=javascript&logoColor=black)
![Arquitectura](https://img.shields.io/badge/arquitectura-cebolla-6366f1)
![Pruebas](https://img.shields.io/badge/pruebas-93%20pasando-16a34a)
![Cobertura](https://img.shields.io/badge/cobertura%20de%20l%C3%ADneas-99%25-16a34a)
![Dependencias](https://img.shields.io/badge/dependencias-0-informational)

![Planilla mensual validada](docs/capturas/planilla-laptop.webp)

---

## ¿Qué problema resuelve?

En las universidades bolivianas el porcentaje de asistencia **decide si un estudiante puede dar el examen final**: lo habitual es exigir el 80 %, y entre el 70 % y el 80 % se puede habilitar por excepción con justificativos. Cuando ese control se lleva en papel o en planillas sueltas, nadie sabe cuál es la versión válida, los errores se descubren tarde y la lista de habilitados se arma a mano.

Esta aplicación convierte el registro diario de los docentes en **documentos oficiales confiables**:

1. **El docente** registra la asistencia de cada clase en segundos: todos empiezan como *Presente* y solo marca las excepciones (*Tardanza*, *Ausente* o *Licencia* con motivo).
2. **A fin de mes envía la planilla** a coordinación. Desde ese momento ya no puede modificar las clases del mes.
3. **Coordinación la revisa** y la **valida** (queda bloqueada y es oficial) o la **observa** (vuelve al docente con un motivo para corregirla).
4. **Con las planillas sale la lista de habilitados** para el examen final, y coordinación aprueba o rechaza las solicitudes de excepción.

Cada documento emitido lleva encabezado institucional, fecha de emisión, líneas de firma y un **código de verificación**, y se puede imprimir en A4 o exportar a Excel.

> El análisis de por qué el proyecto se enfoca en universidades (y no en colegios) está en [`docs/decision-ambito.md`](docs/decision-ambito.md), y el diseño de la v4 en [`docs/propuesta-v4.md`](docs/propuesta-v4.md).

## Funcionalidades por rol

En la demo no hay inicio de sesión: el selector **"Ver como"** de la barra lateral cambia entre los tres roles.

| Rol | Pantallas | Qué hace |
|---|---|---|
| **Docente** | Clases de hoy · Mis cursos · Registro de asistencia · Planilla | Ve sus clases del día según el horario, registra la asistencia con contadores en vivo, búsqueda y "Todos presentes", y envía la planilla del mes. |
| **Coordinación** | Planillas · Planilla · Habilitados para examen · Excepciones · Consolidado | Bandeja de planillas por estado (por validar, observada, borrador, validada), validación u observación con motivo, lista de habilitados, solicitudes de excepción y consolidado por carrera y curso. |
| **Administración** | Cursos y horarios · Estudiantes · Docentes · Estructura académica · Reglamento | Padrón de estudiantes y docentes, inscripciones, horarios sin choques, carreras, materias, aulas y periodos, y la política de asistencia de la universidad. |

### Documentos oficiales

| Documento | Contenido | Formato |
|---|---|---|
| **Planilla mensual por curso** | Estudiantes × fechas de clase con P/T/A/L, totales, % del mes, % acumulado y situación | Pantalla, impresión A4 horizontal y Excel |
| **Habilitados para el examen final** | Habilitado, habilitado por excepción, requiere excepción o inhabilitado, según el reglamento | Impresión y Excel |
| **Consolidado** | Asistencia por carrera y por curso, y planillas por validar o pendientes | Pantalla y Excel |
| **Constancia del estudiante** | Asistencia del estudiante en todas sus materias del periodo | Impresión |

### Reglas de negocio (viven en el dominio)

- **Reglamento configurable:** umbral para el examen (80 % en la demo), umbral de excepción (70 %), umbral opcional para clases prácticas, si la tardanza cuenta como asistencia y cuántas tardanzas equivalen a una falta. Las licencias justificadas **no se computan**.
- **Circuito de la planilla:** borrador → enviada → validada, o enviada → observada → enviada de nuevo. Una planilla enviada o validada **bloquea** las clases del mes. Observar o reabrir exige un motivo de al menos 10 caracteres.
- **Calendario de clases:** las clases del mes salen del horario del curso y se recortan al periodo académico. No se registra asistencia de fechas futuras ni fuera del periodo.
- **Horarios sin choques:** un aula no tiene dos clases a la vez, un docente tampoco, y se detectan los choques de horario del estudiante al inscribirlo.
- **Cupos:** los inscritos no superan el cupo del curso. Retirar a un estudiante conserva su historial.
- **Código de verificación:** se calcula a partir del contenido del documento, así que cambia si cambian los datos.

---

## Arquitectura

El proyecto sigue la **Arquitectura Cebolla**: el dominio está en el centro y **todas las dependencias apuntan hacia adentro**. Las capas externas dependen de interfaces (puertos) definidas en las capas internas, y una **raíz de composición** (`src/contenedor.js`) conecta las implementaciones concretas mediante **inyección de dependencias por constructor**.

```mermaid
flowchart TB
  subgraph P["Presentación: src/presentation"]
    direction TB
    subgraph I["Infraestructura: src/infrastructure"]
      direction TB
      subgraph A["Aplicación: src/application"]
        direction TB
        subgraph D["Dominio: src/domain"]
          D1["Entidades: Institucion · Curso · Docente · Estudiante · Inscripcion · SesionAsistencia · Planilla · SolicitudExcepcion<br/>Valores: PoliticaAsistencia · BloqueHorario · EstadoAsistencia · Fecha · Texto<br/>Servicios: EstadisticasAsistencia · DetectorChoques · CalendarioClases · CodigoVerificacion<br/>Puertos: 8 repositorios"]
        end
        A1["30 casos de uso: GuardarAsistencia · EnviarPlanilla · ResolverPlanilla · ReporteHabilitados · …<br/>Puertos: Reloj · GeneradorId · ServicioDescarga · Preferencias"]
      end
      I1["Repositorios sobre localStorage · AlmacenamientoJson · PreferenciasLocales<br/>RelojSistema · DescargaNavegador · SembradorDemo"]
    end
    P1["Páginas por rol (docencia, coordinación, administración, planilla) · Enrutador por hash · Diálogos y notificaciones"]
  end
```

### Modelo del dominio

```mermaid
erDiagram
  INSTITUCION ||--|| POLITICA_ASISTENCIA : "reglamento"
  INSTITUCION ||--o{ ESTUDIANTE : "padrón"
  INSTITUCION ||--o{ DOCENTE : "plantel"
  INSTITUCION ||--o{ CURSO : "oferta del periodo"
  CURSO }o--|| DOCENTE : "dicta"
  CURSO ||--o{ BLOQUE_HORARIO : "horario"
  ESTUDIANTE ||--o{ INSCRIPCION : ""
  CURSO ||--o{ INSCRIPCION : ""
  CURSO ||--o{ SESION_ASISTENCIA : "clase (curso + fecha + bloque)"
  SESION_ASISTENCIA ||--o{ REGISTRO : "estado por inscripción"
  CURSO ||--o{ PLANILLA : "una por mes"
  PLANILLA ||--o{ EVENTO : "enviada / observada / validada / reabierta"
  ESTUDIANTE ||--o{ SOLICITUD_EXCEPCION : "pide habilitación"
  CURSO ||--o{ SOLICITUD_EXCEPCION : "en la materia"
```

| Capa | Responsabilidad | Puede depender de |
|---|---|---|
| **Dominio** | Entidades que se validan solas, valores, reglas de negocio, servicios puros (estadísticas, choques, calendario, código de verificación) e **interfaces de repositorio**. No conoce el navegador. | — |
| **Aplicación** | **Casos de uso** que orquestan el dominio y devuelven datos planos para la interfaz. Define puertos para reloj, ids, descargas y preferencias. | Dominio |
| **Infraestructura** | Implementa los puertos: persistencia en `localStorage` (con manejo de cuota llena y datos corruptos), reloj real, descargas y la universidad de demostración. | Aplicación, Dominio |
| **Presentación** | Páginas por rol, enrutador por hash, diálogos nativos y notificaciones. Solo recibe casos de uso ya construidos. | Aplicación, Dominio |

**La regla de dependencias se verifica automáticamente** con una prueba de arquitectura ([`tests/arquitectura.test.js`](tests/arquitectura.test.js)): si el dominio importa algo de infraestructura, o si el dominio o la aplicación usan `window`, `document` o `localStorage`, la prueba falla.

**Por qué importa:** cambiar `localStorage` por una API REST (por ejemplo Express + PostgreSQL) solo requiere escribir repositorios nuevos que implementen los mismos puertos y tocar `contenedor.js`. Ni el dominio, ni los casos de uso, ni la interfaz cambian, y las pruebas siguen pasando.

### Flujo de "Validar planilla"

```mermaid
sequenceDiagram
  actor Coordinacion as Coordinación
  participant UI as Página Planilla (Presentación)
  participant CU as ResolverPlanilla (Aplicación)
  participant P as Planilla (Dominio)
  participant R as PlanillaRepositorio (puerto)
  Coordinacion->>UI: Validar planilla
  UI->>CU: ejecutar({ cursoId, mes, accion: "validar", actor })
  CU->>R: obtener planilla del curso y mes
  CU->>P: validar(actor, momento)
  P-->>CU: estado "validada" + evento registrado
  CU->>R: guardar
  CU-->>UI: ok
  UI-->>Coordinacion: sello "Validada", firmas y código de verificación
```

### Estructura de carpetas

```
proyecto-02/
├── index.html                  # Punto de entrada (SPA)
├── styles/app.css              # Sistema de diseño (tokens, responsive, modo oscuro, impresión A4)
├── src/
│   ├── main.js · contenedor.js # Arranque y raíz de composición (DI)
│   ├── domain/
│   │   ├── entidades/          # Institucion, Curso, Docente, Estudiante, Inscripcion, SesionAsistencia, Planilla, SolicitudExcepcion
│   │   ├── valores/            # PoliticaAsistencia, BloqueHorario, EstadoAsistencia, Fecha, Texto
│   │   ├── servicios/          # EstadisticasAsistencia, DetectorChoques, CalendarioClases, CodigoVerificacion
│   │   ├── repositorios/       # Puertos (interfaces)
│   │   └── errores.js
│   ├── application/
│   │   ├── casos-de-uso/       # docencia, planillas, excepciones, reportes, administración
│   │   ├── consultas/          # Resumen en vivo del registro
│   │   └── puertos/            # Reloj, GeneradorId, ServicioDescarga, Preferencias
│   ├── infrastructure/
│   │   ├── persistencia/       # Repositorios sobre Web Storage
│   │   ├── servicios/          # Reloj real, ids, descarga, preferencias
│   │   └── semilla/            # Universidad de demostración (ficticia)
│   └── presentation/
│       ├── paginas/            # docencia, coordinación, administración, planilla
│       ├── componentes/        # Diálogos, notificaciones, gestor de horario
│       ├── util/               # Plantillas seguras (anti-XSS), formato, iconos
│       └── enrutador.js
├── tests/                      # node:test: dominio, aplicación, infraestructura, arquitectura
├── scripts/                    # Servidor local y generador de capturas (sin dependencias)
└── docs/                       # Propuestas, análisis de ámbito y capturas
```

---

## Cómo levantarlo

Requisitos: **Node.js 20 o superior**, solo para el servidor local y las pruebas. La app no tiene dependencias ni paso de compilación.

```bash
npm start              # http://localhost:5173 (si está ocupado, usa el siguiente puerto libre)
npm test               # 93 pruebas
npm run test:cobertura
```

> Se necesita un servidor porque la app usa **módulos ES**, que los navegadores no cargan desde `file://`.

La primera vez se carga la **Universidad Horizonte (demo)**, ficticia:

| | Detalle |
|---|---|
| Estructura | 2 carreras (Ingeniería de Sistemas e Ingeniería Comercial) en 2 facultades, 11 materias con sigla y 5 aulas |
| Personas | 6 docentes y 56 estudiantes en 4 cohortes |
| Cursos | 8 grupos del semestre vigente, con horario semanal y clases prácticas |
| Reglamento | Habilitado con 80 %, excepción desde 70 %, la tardanza cuenta como asistencia y 3 tardanzas = 1 falta |
| Trabajo pendiente | Planillas en todos los estados (por validar, observada, borrador y validada) y solicitudes de excepción, para que cada rol tenga algo que hacer |

El historial se genera de forma determinista **solo en los días que marca el horario** de cada curso. Se puede restablecer con "Restablecer demo" en la barra lateral.

### Pruebas

Se usa el *test runner* nativo de Node (`node:test`), sin librerías. Los casos de uso se prueban con **dobles de prueba** (repositorios en memoria, reloj fijo y descarga espía), sin navegador.

| Suite | Qué cubre |
|---|---|
| `tests/domain` | Entidades (planilla y sus transiciones, sesiones, inscripciones, excepciones), valores (reglamento, bloques, fechas, textos) y servicios (estadísticas, choques, calendario, código de verificación). |
| `tests/application` | Casos de uso de administración, docencia, planillas, excepciones y reportes: caminos felices, errores y que no se persista nada ante un error. |
| `tests/infrastructure` | Persistencia de ida y vuelta, datos corruptos, semilla determinista y la app de punta a punta sin navegador. |
| `tests/arquitectura.test.js` | La regla de dependencias de la arquitectura cebolla. |

```
ℹ tests 93 · pass 93 · fail 0
all files | line 99.07 % | funcs 96.89 %   (dominio, aplicación y persistencia)
```

---

## Diseño

La interfaz toma como referencia el **libro de registro de asistencia en papel** que reemplaza:

- **Papel y tinta:** fondo verde grisáceo de libro contable, renglones finos, tinta azul de bolígrafo como único acento y rojo para las faltas. El color de estado se reserva para la asistencia (P/T/A/L) y la situación del estudiante.
- **Una sola tipografía:** [Public Sans](https://fonts.google.com/specimen/Public+Sans), sobria como un formulario oficial, con una escala fija de tamaños y cifras de ancho fijo para que las columnas queden alineadas.
- **La planilla como registro:** columnas por día, una línea más marcada cada 5 estudiantes y doble margen rojo después de los nombres. La ausencia se ve de inmediato y la presencia queda discreta.
- **El sello "Validada":** el único adorno del sistema. Marca a simple vista qué planilla ya es oficial.
- **Impresión real:** la planilla y la lista de habilitados entran en una hoja A4 horizontal, con las firmas y el sello en la misma página.
- **Calidad:** responsive, modo oscuro automático, foco visible, objetivos táctiles de 44 px, `prefers-reduced-motion` respetado, `<dialog>` nativo y protección anti-XSS en las plantillas.

El diseño se trabajó con las skills de diseño instaladas en el proyecto: `frontend-design`, `better-typography` y `web-design-guidelines`, además de [Impeccable](https://github.com/pbakaus/impeccable), las de [Emil Kowalski](https://github.com/emilkowalski/skills) y [Modern Web Guidance](https://developer.chrome.com/docs/modern-web-guidance).

### Capturas para el portafolio

```bash
npm start                # en una terminal
npm run capturas         # en otra: WebP 1440×900 (laptop) y 390×844 (celular)
```

Con `TEMA=dark` se generan en modo oscuro.

---

## Capturas

| Bandeja de planillas (coordinación) | Registro de asistencia (docente) |
|---|---|
| ![Planillas](docs/capturas/planillas-laptop.webp) | ![Registro](docs/capturas/registro-laptop.webp) |

| Habilitados para el examen final | Consolidado |
|---|---|
| ![Habilitados](docs/capturas/habilitados-laptop.webp) | ![Consolidado](docs/capturas/consolidado-laptop.webp) |

| Cursos y horarios (administración) | Ficha del estudiante |
|---|---|
| ![Cursos](docs/capturas/cursos-laptop.webp) | ![Estudiante](docs/capturas/estudiante-laptop.webp) |

### Celular

| Clases de hoy | Registro | Planilla | Habilitados |
|---|---|---|---|
| ![](docs/capturas/hoy-celular.webp) | ![](docs/capturas/registro-celular.webp) | ![](docs/capturas/planilla-celular.webp) | ![](docs/capturas/habilitados-celular.webp) |

---

## Evolución del proyecto

| Versión | Qué tenía |
|---|---|
| **v1 (práctica de Taller Web)** | 3 páginas HTML casi idénticas, Web Components, `localStorage` y una asistencia sin fecha que se sobrescribía cada día. |
| **v2** | Arquitectura cebolla, sesiones por fecha, tardanza, licencias obligatorias, reportes y CSV, 96 pruebas. |
| **v3** | Multi-institución (colegio y universidad), estructura académica, aulas, horarios con detección de choques y política configurable, 138 pruebas. |
| **v4 (actual)** | Enfoque universitario y reportes oficiales: estudiantes y docentes como entidades propias, inscripciones, roles, circuito de validación de planillas, habilitados para examen, excepciones, consolidado, impresión A4 y código de verificación. 93 pruebas. |

| Antes (v1) | Ahora (v4) |
|---|---|
| ![Antes](docs/capturas/antes/antes-curso-laptop.webp) | ![Ahora](docs/capturas/registro-laptop.webp) |

## Tecnologías y decisiones

- **JavaScript (ES2023) sin frameworks ni dependencias:** módulos ES, campos privados (`#`), `async/await` y métodos de array inmutables (`toSorted()`, `toReversed()`, `findLast()`).
- **`<dialog>` nativo** para los modales, **CSS Grid** para la estructura y `color-mix()`, `@starting-style` y `prefers-color-scheme` en el sistema de diseño.
- **`@media print`** con `@page` A4 para que los documentos oficiales se impriman tal como se ven.
- **Repositorios asíncronos** aunque `localStorage` sea síncrono, para que la migración a una API no cambie ninguna firma.
- **Errores tipados** (`ErrorValidacion` con `campo`, `ErrorReglaNegocio`, `ErrorNoEncontrado`, `ErrorPersistencia`) que la interfaz muestra junto al campo o como notificación.
- **Excel sin librerías:** los reportes se exportan a CSV con separador `;`, que Excel en español abre directamente.
- **`node:test`** para pruebas y cobertura, y un script propio con Chrome DevTools Protocol para generar las capturas.

## Próximos pasos

- **Backend:** Express y PostgreSQL implementando los mismos puertos, con inicio de sesión real por rol.
- **Verificación pública:** una página donde cualquiera ingrese el código de verificación y compruebe que el documento es auténtico.
- **Pruebas de punta a punta** con Playwright sobre los flujos de cada rol.
- **Portal del estudiante:** consulta de su propia asistencia y aviso al acercarse al umbral.

## Autor

**Ervin Enrique Zabala Soliz**: estudiante de Ingeniería de Sistemas y QA Tester.
