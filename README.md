# Gestor de Asistencias Académicas

> Plataforma web **multi-institución** para **colegios y universidades**: registra la estructura académica (niveles o carreras, materias, periodos, aulas y paralelos o grupos), arma **horarios sin choques** y toma la **asistencia por clase**. Además **detecta a tiempo a los estudiantes en riesgo** según la política de cada institución y **exporta reportes** a Excel.
>
> Está hecha en JavaScript puro con **Arquitectura Cebolla (Onion Architecture)** e inyección de dependencias, tiene **138 pruebas automatizadas** y sigue las buenas prácticas de [Modern Web Guidance](https://developer.chrome.com/docs/modern-web-guidance).

![JavaScript](https://img.shields.io/badge/JavaScript-ES2023-f7df1e?logo=javascript&logoColor=black)
![Web Components](https://img.shields.io/badge/Web%20Components-nativos-29abe2)
![Arquitectura](https://img.shields.io/badge/arquitectura-cebolla-6366f1)
![Pruebas](https://img.shields.io/badge/pruebas-138%20pasando-16a34a)
![Cobertura](https://img.shields.io/badge/cobertura%20dominio%2Faplicaci%C3%B3n-99%25-16a34a)
![Modern Web Guidance](https://img.shields.io/badge/legacy--scan-0%20hallazgos-16a34a)
![Dependencias](https://img.shields.io/badge/dependencias-0-informational)

![Panel de la universidad](docs/capturas/inicio-laptop.webp)

---

## ¿Qué problema resuelve?

En Bolivia, la escuela (Ley 070: Inicial, Primaria de 1.º a 6.º y Secundaria de 1.º a 6.º) y la universidad (facultades, carreras, semestres y materias) se organizan de forma distinta. Las **reglas de asistencia también cambian**: cada universidad, e incluso cada facultad, fija su propio porcentaje mínimo, y el Ministerio actualiza cada gestión las normas escolares. Llevar ese control en papel o en planillas sueltas hace que el docente o el director se enteren tarde.

Esta aplicación:

- Usa **un mismo núcleo para los dos mundos**, con plantillas que cambian el vocabulario y las reglas: *Nivel / Año de escolaridad / Paralelo / Gestión* en un colegio, y *Facultad / Carrera / Semestre / Materia / Grupo / Periodo académico* en una universidad.
- Arma el **horario semanal** con aulas y **evita choques** de aula y de docente.
- Permite pasar lista en segundos: todos inician como *Presente* y solo se marcan las excepciones. Además abre el último día que tuvo clase según el horario.
- Calcula la asistencia acumulada con la **política de cada institución** (umbral de riesgo, si la tardanza cuenta como asistencia y cuántas tardanzas equivalen a una falta) y **marca a quienes están en riesgo**.
- Exporta el reporte a **CSV listo para Excel**.

## Funcionalidades

| Área | Detalle |
|---|---|
| **Multi-institución** | Selector de institución activa, alta de colegios o universidades desde una plantilla y datos de cada una totalmente separados. |
| **Estructura académica** | ABM de niveles o carreras (con facultad), áreas o materias (con sigla validada), periodos (gestión o semestre), aulas (capacidad y ubicación) y paralelos o grupos (docente, aula, cupo). No deja eliminar nada que esté en uso. |
| **Horarios** | Grilla semanal por días y horas, con filtros por aula y por docente, vista de agenda en el celular y clases simultáneas lado a lado. Al agregar un bloque se validan **choques de aula y de docente** y la **capacidad del aula**. |
| **Panel** | Indicadores de la institución, **clases de hoy** (pendientes o registradas), tarjetas por paralelo o grupo y alertas de riesgo ordenadas por criticidad. |
| **Tomar asistencia** | Fecha limitada al periodo, aviso si ese día no hay clase según el horario, 4 estados (*Presente, Tardanza, Ausente, Licencia*), contadores en vivo, búsqueda, filtros y "Todos presentes". |
| **Licencias** | Requieren un motivo (mínimo 5 caracteres). Si falta, se resalta la tarjeta y no se guarda nada. |
| **Guardar / editar** | Al guardar, la sesión queda bloqueada y se muestra un resumen. Se puede reabrir para corregirla. |
| **Estudiantes** | Inscripción con validación de nombre, duplicados, **cupo** y **edad según el tipo de institución** (3–20 en colegio, 15–99 en universidad). La baja conserva el historial. |
| **Reporte** | Gráfico por clase con línea de umbral, tabla por estudiante (P/T/A/L, %, situación), filtro "solo en riesgo", historial y exportación a CSV. |
| **Configuración** | Política de asistencia por institución, con recálculo inmediato de todas las estadísticas. |
| **Calidad de UI** | Responsive, modo oscuro automático, accesible (ARIA, foco visible, `aria-live`, `<dialog>` nativo), aviso de cambios sin guardar y protección anti-XSS. |

### Reglas de negocio (viven en el dominio)

- **Política configurable**: el umbral de riesgo va de 50 a 100 %, la tardanza puede contar o no como asistencia y se puede definir que "N tardanzas = 1 falta". Las licencias justificadas **nunca** penalizan.
- **Estructura coherente**: la materia pertenece a la carrera y al semestre del grupo. En una universidad cada grupo **requiere** una materia; en un colegio el paralelo registra la asistencia por jornada.
- **Cupo y aulas**: el cupo no puede superar la capacidad del aula, los inscritos no pueden superar el cupo y no se asigna un aula más chica que el curso.
- **Horarios**: un aula no tiene dos clases a la vez, un docente tampoco y los bloques de un mismo curso no se superponen. Las clases van de lunes a sábado entre 06:00 y 23:00 y duran al menos 15 minutos.
- **Fechas**: no se registra asistencia de fechas futuras, inexistentes (ej. 30 de febrero) ni **fuera del periodo académico**.
- Una asistencia **guardada no se modifica** sin reabrirla, y solo cuentan las sesiones guardadas.

---

## Arquitectura

El proyecto sigue la **Arquitectura Cebolla**: el dominio está en el centro y **todas las dependencias apuntan hacia adentro**. Las capas externas dependen de interfaces (puertos) definidas en las capas internas, y una **raíz de composición** (`src/contenedor.js`) conecta las implementaciones concretas mediante **inyección de dependencias por constructor**.

```mermaid
flowchart TB
  subgraph P["🖥️ Presentación — src/presentation"]
    direction TB
    subgraph I["🔌 Infraestructura — src/infrastructure"]
      direction TB
      subgraph A["⚙️ Aplicación — src/application"]
        direction TB
        subgraph D["💎 Dominio — src/domain"]
          D1["Aggregates: Institucion · Curso · SesionAsistencia<br/>Value objects: PoliticaAsistencia · BloqueHorario · PlantillaInstitucion · EstadoAsistencia · Fecha<br/>Servicios: EstadisticasAsistencia · DetectorChoques<br/>Puertos: InstitucionRepositorio · CursoRepositorio · SesionRepositorio"]
        end
        A1["19 casos de uso: CrearCurso · AgregarBloqueHorario · GuardarAsistencia · ObtenerHorario · …<br/>Puertos: Reloj · GeneradorId · ServicioDescarga · Preferencias"]
      end
      I1["LocalStorage*Repositorio · AlmacenamientoJson · PreferenciasLocales<br/>RelojSistema · DescargaNavegador · SembradorDemo"]
    end
    P1["Web Components · Páginas (Panel, Curso, Reporte, Horario, Estructura, Configuración) · Enrutador"]
  end
```

### Modelo del dominio

```mermaid
erDiagram
  INSTITUCION ||--|| POLITICA_ASISTENCIA : define
  INSTITUCION ||--o{ PROGRAMA : "niveles / carreras"
  PROGRAMA ||--o{ ASIGNATURA : "áreas / materias por etapa"
  INSTITUCION ||--o{ PERIODO : "gestión / semestre"
  INSTITUCION ||--o{ AULA : tiene
  INSTITUCION ||--o{ CURSO : "paralelos / grupos"
  CURSO }o--|| PERIODO : "se dicta en"
  CURSO }o--o| ASIGNATURA : "materia (universidad)"
  CURSO ||--o{ BLOQUE_HORARIO : "horario semanal"
  BLOQUE_HORARIO }o--o| AULA : usa
  CURSO ||--o{ ESTUDIANTE : inscribe
  CURSO ||--o{ SESION_ASISTENCIA : registra
  SESION_ASISTENCIA ||--o{ REGISTRO : "estado por estudiante"
```

| Capa | Responsabilidad | Puede depender de |
|---|---|---|
| **Dominio** | Aggregates que se validan solos, value objects, reglas de negocio, servicios puros (estadísticas y choques) e **interfaces de repositorio**. No conoce el navegador. | — |
| **Aplicación** | **Casos de uso** que orquestan el dominio y devuelven DTOs planos. Define puertos para reloj, ids, descargas y preferencias. | Dominio |
| **Infraestructura** | Implementa los puertos: persistencia en `localStorage` (manejo de cuota llena y datos corruptos), reloj real, descargas y datos de demostración deterministas. | Aplicación, Dominio |
| **Presentación** | Web Components nativos, páginas (controladores), enrutador por hash, diálogos y notificaciones. Solo recibe casos de uso ya construidos. | Aplicación, Dominio |

**La regla de dependencias se verifica automáticamente** con una prueba de arquitectura ([`tests/arquitectura.test.js`](tests/arquitectura.test.js)): si el dominio importa algo de infraestructura, o si el dominio o la aplicación usan `window`, `document` o `localStorage`, la prueba falla.

### ¿Por qué importa?

- **Colegio y universidad comparten el mismo código.** Lo que cambia (vocabulario, edades, si el grupo requiere materia) está encapsulado en `PlantillaInstitucion`, y lo que cada institución decide (umbral, tardanzas) en `PoliticaAsistencia`.
- **Cambiar `localStorage` por una API REST** (por ejemplo Express + PostgreSQL) solo requiere escribir repositorios nuevos que implementen los mismos puertos y tocar `contenedor.js`. Ni el dominio, ni los casos de uso, ni la UI cambian, y las pruebas siguen pasando.

### Flujo de "Agregar un bloque al horario"

```mermaid
sequenceDiagram
  actor Coordinador
  participant UI as Gestor de horario (Presentación)
  participant CU as AgregarBloqueHorario (Aplicación)
  participant B as BloqueHorario (Dominio)
  participant DC as DetectorChoques (Dominio)
  participant R as CursoRepositorio (puerto)
  Coordinador->>UI: Martes 08:30–10:00, Laboratorio 3
  UI->>CU: ejecutar({ cursoId, dia, inicio, fin, aulaId })
  CU->>B: new BloqueHorario(...) valida formato y duración
  CU->>R: cursos del mismo periodo
  CU->>DC: detectarChoques(bloque, docente, cursos)
  DC-->>CU: [ { tipo: "aula", curso: "POO" } ]
  CU-->>UI: ErrorReglaNegocio "Laboratorio 3 ya está ocupada…"
  UI-->>Coordinador: muestra el choque sin cerrar el diálogo
```

### Estructura de carpetas

```
proyecto-02/
├── index.html                  # Punto de entrada (SPA)
├── styles/app.css              # Sistema de diseño (tokens, responsive, modo oscuro)
├── src/
│   ├── main.js · contenedor.js # Arranque y raíz de composición (DI)
│   ├── domain/
│   │   ├── entidades/          # Institucion, Curso, Estudiante, SesionAsistencia
│   │   ├── valores/            # PoliticaAsistencia, PlantillaInstitucion, BloqueHorario, EstadoAsistencia, Fecha
│   │   ├── servicios/          # EstadisticasAsistencia, DetectorChoques (funciones puras)
│   │   ├── repositorios/       # Puertos (interfaces)
│   │   └── errores.js
│   ├── application/
│   │   ├── casos-de-uso/       # Asistencia, reportes, instituciones, estructura, cursos y horarios
│   │   ├── consultas/          # Resumen en vivo (reutiliza la política del dominio)
│   │   └── puertos/            # Reloj, GeneradorId, ServicioDescarga, Preferencias
│   ├── infrastructure/
│   │   ├── persistencia/       # Repositorios sobre Web Storage
│   │   ├── servicios/          # Reloj real, ids, descarga, preferencias
│   │   └── semilla/            # Universidad y colegio de demostración (ficticios)
│   └── presentation/
│       ├── componentes/        # <curso-card>, <estudiante-asistencia>, <app-toast>, diálogos, gestor de horario
│       ├── paginas/            # Panel, Curso, Reporte, Horario, Estructura, Configuración
│       ├── util/               # Plantillas seguras (anti-XSS), formato, iconos
│       └── enrutador.js
├── tests/                      # node:test — dominio, aplicación, infraestructura, arquitectura
├── scripts/                    # Servidor local y generador de capturas (sin dependencias)
└── docs/                       # Capturas y propuesta multi-institución
```

---

## Cómo levantarlo

Requisitos: **Node.js 20 o superior** (22+ para usar Modern Web Guidance), solo para el servidor local y las pruebas. La app no tiene dependencias ni paso de compilación.

```bash
npm start              # http://localhost:5173 (si está ocupado, usa el siguiente puerto libre)
npm test               # 138 pruebas
npm run test:cobertura
```

> Se necesita un servidor porque la app usa **módulos ES**, que los navegadores no cargan desde `file://`.

La primera vez se cargan **dos instituciones ficticias de demostración**, que se pueden cambiar desde el selector de la barra superior:

| | Universidad Horizonte (demo) | Unidad Educativa Arcoíris (demo) |
|---|---|---|
| Estructura | 2 carreras, 5 materias con sigla, 2 semestres, 3 aulas | Inicial, Primaria y Secundaria, 6 áreas, gestión anual, 4 aulas |
| Cursos | 3 grupos (POO, Taller Web, Base de Datos I) con horario de 2 días por semana | 3 paralelos (5.º Primaria "A", 3.º y 6.º Secundaria) por jornada |
| Política | Riesgo bajo 80 %, 3 tardanzas = 1 falta | Riesgo bajo 85 %, 3 tardanzas = 1 falta |

El historial de asistencia (6 semanas) se genera de forma determinista **solo en los días que marca el horario** de cada curso. Se puede restablecer desde el pie de página.

### Pruebas

Se usa el *test runner* nativo de Node (`node:test`), sin librerías. Los casos de uso se prueban con **dobles de prueba** (repositorios en memoria, reloj fijo, descarga espía), sin navegador.

| Suite | Qué cubre |
|---|---|
| `tests/domain` | Entidades, política de asistencia (tardanzas y licencias), plantillas, bloques y choques de horario, institución (estructura, periodos, aulas), sesiones y estadísticas. |
| `tests/application` | Los 19 casos de uso: caminos felices, errores y que no se persista nada ante un error, incluidos duplicados, cupos, choques y fechas fuera del periodo. |
| `tests/infrastructure` | Persistencia de ida y vuelta, datos corruptos, cuota llena, semilla determinista y la app de punta a punta sin navegador. |
| `tests/arquitectura.test.js` | La regla de dependencias de la arquitectura cebolla. |

```
ℹ tests 138 · pass 138 · fail 0
all files | line 99.4 % | funcs 98.7 %   (dominio, aplicación y persistencia)
```

### Buenas prácticas web (Modern Web Guidance)

Este proyecto tiene instalada la skill [Modern Web Guidance](https://developer.chrome.com/docs/modern-web-guidance) (Chrome, Edge, Firefox y MDN), que guía el uso de APIs modernas de la plataforma web. Ejemplos de lo que se aplicó:

- `<dialog closedby="any">` para cerrar los modales al tocar fuera (con respaldo para Safari) y `overscroll-behavior` para que la página no se desplace detrás del modal.
- Validación nativa de formularios con `:user-invalid`, `aria-invalid` y `aria-describedby`, de modo que los errores se anuncian solo después de la interacción.
- `toSorted()`, `toReversed()` y `Map.groupBy()` en lugar de copias manuales de arrays.

```bash
npx modern-web-guidance@latest legacy-scan .   # → 0 findings
```

### Diseño y movimiento (Impeccable, Emil Kowalski y Taste Skill)

La interfaz se auditó con tres skills de diseño instaladas en el proyecto: [Impeccable](https://github.com/pbakaus/impeccable) en modo *Operate* (interfaz de producto), las skills de [Emil Kowalski](https://github.com/emilkowalski/skills) (`emil-design-eng`, `mobile-native`, `improve-animations`, `review-animations`) y [Taste Skill](https://github.com/Leonxlnx/taste-skill). Cambios principales:

| Antes | Después | Por qué |
| --- | --- | --- |
| Sobretítulo en mayúsculas encima de cada `h1` | El dato pasa a la línea de contexto bajo el título | Impeccable prohíbe el *eyebrow* sobre un encabezado: el título se sostiene solo |
| 4 tarjetas de KPI con ícono y anillo de progreso | Una franja de indicadores con divisores; el % toma color según el umbral | Evita la plantilla "tarjetas iguales con ícono" y el anillo que repetía el número |
| Barra de color a un costado (estudiante, bloques de horario) | Borde completo teñido por estado | La barra lateral en una caja redondeada es un recurso genérico |
| Borde + sombra en paneles y tarjetas | Solo borde; la sombra queda para diálogo y notificaciones | Elevación declarada una sola vez |
| Íconos con caracteres ✓ ✕ ◷ ✉ | Íconos SVG del mismo trazo | Glifos Unicode no son un sistema de íconos |
| Fundido de 250 ms en cada cambio de página | Sin animación | Acción frecuente: el producto carga directo a la tarea |
| `translateY(1px)` al presionar | `scale(0.97)` en 160 ms con `cubic-bezier(0.23, 1, 0.32, 1)` | Respuesta al presionar que se siente inmediata |
| Diálogo con `@keyframes` | Transición con `@starting-style`: entra en 200 ms y sale en 140 ms | Interrumpible y con salida más rápida que la entrada |
| Toast que entra desde abajo y sale hacia un costado | Entra y sale por el mismo lado (400 ms); el tiempo se pausa con la pestaña oculta o el mouse encima | Coherencia espacial y principios de Sonner |
| Barras y anillos animando su ancho | Datos sin animación | Los datos funcionales no se animan; `width` dispara layout |
| `:hover` en todos los dispositivos | `@media (hover: hover) and (pointer: fine)` | En pantallas táctiles el hover queda "pegado" tras tocar |
| Controles de 32–40 px en celular | Mínimo 44 px con `pointer: coarse` | Tamaño táctil recomendado |
| Movimiento reducido = todo a 0 ms | Se quitan los desplazamientos y se mantienen los fundidos | Reducir no es eliminar |
| Selección, cursor y scrollbar por defecto | `::selection`, `caret-color`, `accent-color`, `scrollbar-color` y `tabular-nums` con la paleta | Las superficies del navegador también son diseño |
| Un solo `theme-color`, sin zona segura | `theme-color` por tema, `viewport-fit=cover` y `env(safe-area-inset-bottom)` en la barra fija | Se siente nativo en el celular |

### Capturas para el portafolio

```bash
npm start                # en una terminal
npm run capturas         # en otra: WebP 1440×900 (laptop) y 390×844 (celular) de ambas instituciones
```

---

## Capturas

### Universidad

| Horario semanal (sin choques) | Tomar asistencia |
|---|---|
| ![Horario](docs/capturas/horario-laptop.webp) | ![Curso](docs/capturas/curso-laptop.webp) |

| Estructura académica | Reporte del curso |
|---|---|
| ![Estructura](docs/capturas/estructura-laptop.webp) | ![Reporte](docs/capturas/reporte-laptop.webp) |

### Colegio

| Panel del colegio | Horario con paralelos simultáneos | Política de asistencia |
|---|---|---|
| ![Colegio](docs/capturas/colegio-inicio-laptop.webp) | ![Horario colegio](docs/capturas/colegio-horario-laptop.webp) | ![Configuración](docs/capturas/configuracion-laptop.webp) |

### Celular

| Panel | Asistencia | Horario (agenda) | Estructura |
|---|---|---|---|
| ![](docs/capturas/inicio-celular.webp) | ![](docs/capturas/curso-celular.webp) | ![](docs/capturas/horario-celular.webp) | ![](docs/capturas/estructura-celular.webp) |

---

## Evolución del proyecto

| Versión | Qué tenía |
|---|---|
| **v1 (práctica de Taller Web)** | 3 páginas HTML casi idénticas, Web Components, `localStorage` y una asistencia sin fecha que se sobrescribía cada día. |
| **v2** | Arquitectura cebolla, sesiones por fecha, tardanza, licencias obligatorias, reportes y CSV, 96 pruebas. |
| **v3 (actual)** | Multi-institución (colegio y universidad), estructura académica, aulas, horarios con detección de choques, política configurable, Modern Web Guidance y 138 pruebas. |

| Antes (v1) | Ahora |
|---|---|
| ![Antes](docs/capturas/antes/antes-curso-laptop.webp) | ![Ahora](docs/capturas/curso-laptop.webp) |

## Tecnologías y decisiones

- **JavaScript (ES2023) sin frameworks ni dependencias**: módulos ES, campos privados (`#`), `async/await` y métodos de array inmutables.
- **Web Components** nativos para las tarjetas y notificaciones; se comunican por `CustomEvent`.
- **`<dialog>` nativo** con `closedby` para los modales, **CSS Grid** para la grilla de horario y `:has()`, `color-mix()` y `prefers-color-scheme` en el sistema de diseño.
- **Repositorios asíncronos** aunque `localStorage` sea síncrono, para que la migración a una API no cambie ninguna firma.
- **Errores tipados** (`ErrorValidacion` con `campo`, `ErrorReglaNegocio`, `ErrorNoEncontrado`, `ErrorPersistencia`) que la UI muestra junto al campo o como notificación.
- **`node:test`** para pruebas y cobertura, y un script propio con Chrome DevTools Protocol para generar las capturas.

## Próximos pasos

La propuesta completa está en [`docs/propuesta-multi-institucion.md`](docs/propuesta-multi-institucion.md).

- **Fase 3:** backend con Express y PostgreSQL implementando los mismos puertos, autenticación y roles (administrador, coordinador, docente, estudiante, tutor).
- **Fase 4:** portal de estudiantes y tutores, avisos por correo al entrar en riesgo, asistencia con código QR, importación desde Excel y calendario de feriados.

## Autor

**Ervin Enrique Zabala Soliz** — Estudiante de Ingeniería de Sistemas · QA Tester.
