# Gestor de Asistencias Académicas

> Aplicación web para que un docente **registre la asistencia de sus clases por fecha**, **detecte a tiempo a los estudiantes en riesgo** de reprobar por faltas y **exporte reportes** a Excel. Construida en JavaScript puro con **Arquitectura Cebolla (Onion Architecture)**, inyección de dependencias y **96 pruebas automatizadas**.

![JavaScript](https://img.shields.io/badge/JavaScript-ES2022-f7df1e?logo=javascript&logoColor=black)
![Web Components](https://img.shields.io/badge/Web%20Components-nativos-29abe2)
![Arquitectura](https://img.shields.io/badge/arquitectura-cebolla-6366f1)
![Pruebas](https://img.shields.io/badge/pruebas-96%20pasando-16a34a)
![Cobertura](https://img.shields.io/badge/cobertura%20dominio%2Faplicaci%C3%B3n-99%25-16a34a)
![Dependencias](https://img.shields.io/badge/dependencias-0-informational)

![Panel principal](docs/capturas/inicio-laptop.webp)

---

## ¿Qué problema resuelve?

En muchas materias universitarias el estudiante **pierde el derecho a examen si su asistencia baja del 80 %**. Llevar ese control en papel o en una planilla suelta hace que el docente se entere tarde. Esta aplicación:

- Permite pasar lista en segundos: todos inician como *Presente* y solo se marcan las excepciones.
- Calcula la asistencia acumulada de cada estudiante y **lo marca "en riesgo"** apenas baja del umbral.
- Muestra en un panel qué estudiantes necesitan atención, en todos los cursos a la vez.
- Exporta el reporte del curso a **CSV listo para Excel** (con tildes y separador `;`).

## Funcionalidades

| Área | Detalle |
|---|---|
| **Panel** | KPIs globales (cursos, estudiantes, asistencia promedio, estudiantes en riesgo), tarjetas por curso y lista de alertas ordenada por criticidad. |
| **Tomar asistencia** | Selector de fecha (hoy o días pasados), 4 estados: *Presente, Tardanza, Ausente, Licencia*; contadores en vivo; búsqueda y filtros por estado; botón "Todos presentes". |
| **Licencias** | Requieren un motivo (mín. 5 caracteres). Si falta, se resalta la tarjeta y no se guarda nada. |
| **Guardar / Editar** | Al guardar, la sesión queda bloqueada (solo lectura) y se muestra un resumen. Puede reabrirse para corregir. |
| **Estudiantes** | Inscribir (con validación de nombre, edad y duplicados) y dar de baja (su historial se conserva). |
| **Reporte** | Gráfico de asistencia por clase con línea de umbral, tabla por estudiante (P/T/A/L, %, situación), filtro "solo en riesgo", historial de clases y exportación CSV. |
| **Calidad de UI** | Responsive (laptop y celular), modo oscuro automático, accesible (roles ARIA, foco visible, `aria-live`, diálogos nativos), aviso de *cambios sin guardar* y protección contra XSS. |

### Reglas de negocio (viven en el dominio)

- La **tardanza cuenta como asistencia**; la **licencia justificada no penaliza** (no entra en el cálculo).
- Un estudiante está **en riesgo** si su asistencia acumulada es **menor al 80 %**.
- No se registra asistencia de **fechas futuras** ni de fechas inexistentes (ej. 30 de febrero).
- Una asistencia **guardada no se puede modificar** sin reabrirla explícitamente.
- No puede haber dos estudiantes con el mismo nombre en un curso (sin importar tildes o mayúsculas); capacidad máxima de 40.
- Solo cuentan las sesiones guardadas; los borradores no afectan las estadísticas.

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
          D1["Entidades: Curso · Estudiante · SesionAsistencia<br/>Value objects: EstadoAsistencia · Fecha<br/>Servicio: EstadisticasAsistencia<br/>Puertos: CursoRepositorio · SesionRepositorio"]
        end
        A1["Casos de uso: GuardarAsistencia · GenerarReporteCurso · ExportarReporteCsv · …<br/>Puertos: Reloj · GeneradorId · ServicioDescarga"]
      end
      I1["LocalStorage*Repositorio · AlmacenamientoJson<br/>RelojSistema · DescargaNavegador · SembradorDemo"]
    end
    P1["Web Components · Páginas · Enrutador"]
  end
```

| Capa | Responsabilidad | Puede depender de |
|---|---|---|
| **Dominio** | Entidades que se validan solas, reglas de negocio, value objects, servicio de estadísticas e **interfaces de repositorio**. No conoce el navegador. | — |
| **Aplicación** | **Casos de uso** que orquestan el dominio y devuelven DTOs planos. Define puertos para reloj, ids y descargas. | Dominio |
| **Infraestructura** | Implementa los puertos: persistencia en `localStorage` (con manejo de cuota llena y datos corruptos), reloj real, descarga de archivos, datos de demostración. | Aplicación, Dominio |
| **Presentación** | Web Components nativos, páginas (controladores), enrutador por hash, diálogos y notificaciones. Solo recibe casos de uso ya construidos. | Aplicación, Dominio |

**La regla de dependencias se verifica automáticamente** con una prueba de arquitectura ([`tests/arquitectura.test.js`](tests/arquitectura.test.js)): si el dominio importa algo de infraestructura, o si el dominio/aplicación usan `window`, `document` o `localStorage`, la prueba falla.

### ¿Por qué importa?

Cambiar `localStorage` por una **API REST con MongoDB** solo requiere escribir dos clases nuevas (`ApiCursoRepositorio`, `ApiSesionRepositorio`) que implementen los mismos puertos y cambiar 2 líneas en `contenedor.js`. **Ni el dominio, ni los casos de uso, ni la UI cambian** — y las pruebas siguen pasando.

### Flujo de "Guardar asistencia"

```mermaid
sequenceDiagram
  actor Docente
  participant UI as PaginaCurso (Presentación)
  participant CU as GuardarAsistencia (Aplicación)
  participant S as SesionAsistencia (Dominio)
  participant R as SesionRepositorio (puerto)
  participant LS as LocalStorageSesionRepositorio (Infra)
  Docente->>UI: Clic en "Guardar asistencia"
  UI->>CU: ejecutar({ cursoId, fecha, registros })
  CU->>S: marcar(...) por cada estudiante
  CU->>S: cerrar(ahora)
  S-->>CU: ErrorValidacion si hay licencias sin motivo
  CU->>R: guardar(sesion)
  R->>LS: (implementación inyectada)
  CU-->>UI: resumen (DTO)
  UI-->>Docente: Modal de resumen + notificación
```

### Estructura de carpetas

```
proyecto-02/
├── index.html                  # Punto de entrada (un solo HTML, SPA)
├── styles/app.css              # Sistema de diseño (tokens, responsive, modo oscuro)
├── src/
│   ├── main.js                 # Arranque
│   ├── contenedor.js           # Raíz de composición (inyección de dependencias)
│   ├── domain/
│   │   ├── entidades/          # Curso, Estudiante, SesionAsistencia
│   │   ├── valores/            # EstadoAsistencia, Fecha
│   │   ├── servicios/          # EstadisticasAsistencia (funciones puras)
│   │   ├── repositorios/       # Puertos (interfaces)
│   │   └── errores.js          # ErrorValidacion, ErrorReglaNegocio, ErrorNoEncontrado
│   ├── application/
│   │   ├── casos-de-uso/       # 8 casos de uso
│   │   ├── consultas/          # Resumen en vivo (reutiliza reglas del dominio)
│   │   └── puertos/            # Reloj, GeneradorId, ServicioDescarga
│   ├── infrastructure/
│   │   ├── persistencia/       # Repositorios sobre Web Storage
│   │   ├── servicios/          # Reloj real, ids, descarga en navegador
│   │   └── semilla/            # Datos de demostración deterministas
│   └── presentation/
│       ├── componentes/        # <curso-card>, <estudiante-asistencia>, <app-toast>, diálogos
│       ├── paginas/            # Panel, Curso, Reporte
│       ├── util/               # Plantillas seguras (anti-XSS), formato, iconos
│       └── enrutador.js
├── tests/                      # node:test — dominio, aplicación, infraestructura, arquitectura
├── scripts/                    # Servidor local y generador de capturas (sin dependencias)
└── docs/capturas/
```

---

## Cómo levantarlo

Requisitos: **Node.js 20 o superior** (solo para el servidor local y las pruebas; la app no tiene dependencias ni paso de compilación).

```bash
npm start          # http://localhost:5173
npm test           # 96 pruebas
npm run test:cobertura
```

> Se necesita un servidor porque la app usa **módulos ES** (`import`/`export`), que los navegadores no cargan desde `file://`. También sirve cualquier servidor estático (por ejemplo, la extensión *Live Server* de VS Code o `npx serve`).

La primera vez se cargan **datos de demostración**: los 3 cursos y 30 estudiantes originales con 12 clases de historial generadas de forma determinista. Se pueden restablecer desde el pie de página.

### Pruebas

Se usa el *test runner* nativo de Node (`node:test`), sin librerías externas. Los casos de uso se prueban con **dobles de prueba** (repositorios en memoria, reloj fijo, descarga espía), sin navegador.

| Suite | Qué cubre |
|---|---|
| `tests/domain` | Validaciones de entidades, reglas de la sesión (cerrar, reabrir, licencias), cálculo de porcentajes y riesgo, fechas y bisiestos. |
| `tests/application` | Los 8 casos de uso: caminos felices, errores, que no se persista nada ante un error, orden de reportes y formato CSV. |
| `tests/infrastructure` | Persistencia ida y vuelta, datos corruptos, cuota llena, determinismo de la semilla y la app de punta a punta sin navegador. |
| `tests/arquitectura.test.js` | La regla de dependencias de la arquitectura cebolla. |

```
ℹ tests 96 · pass 96 · fail 0
all files | line 99.6 % | branch 96.4 %   (dominio, aplicación y persistencia)
```

### Capturas para el portafolio

```bash
npm start                # en una terminal
npm run capturas         # en otra: genera WebP 1440×900 (laptop) y 390×844 (celular)
```

---

## Antes y después

Este proyecto empezó como una práctica de Taller Web (3 páginas HTML casi idénticas con Web Components y `localStorage`). Se reestructuró por completo manteniendo su espíritu (JavaScript puro + Web Components):

| Antes | Después |
|---|---|
| ![Antes: inicio](docs/capturas/antes/antes-inicio-laptop.webp) | ![Después: panel](docs/capturas/inicio-laptop.webp) |
| ![Antes: lista](docs/capturas/antes/antes-curso-laptop.webp) | ![Después: tomar asistencia](docs/capturas/curso-laptop.webp) |

| Aspecto | Antes | Después |
|---|---|---|
| Estructura | 3 HTML duplicados, lógica mezclada con el DOM | SPA con 4 capas y raíz de composición |
| Datos | Asistencia sin fecha (se sobrescribía cada día); claves por nombre compartidas entre cursos | Sesiones por curso y fecha con historial |
| Estados | Presente / Ausente / Licencia | + Tardanza, con reglas de conteo |
| Validaciones | Ninguna (la licencia solo se guardaba al presionar Enter) | Entidades auto-validadas, mensajes por campo, licencias obligatorias |
| Análisis | Conteo del día en un modal | Porcentajes acumulados, alertas de riesgo, gráfico, reporte y CSV |
| Seguridad | Interpolación directa en `innerHTML` | Plantillas con escape automático (anti-XSS) |
| Pruebas | — | 96 pruebas + verificación de arquitectura |

### Celular

| Panel | Tomar asistencia | Reporte |
|---|---|---|
| ![Panel celular](docs/capturas/inicio-celular.webp) | ![Curso celular](docs/capturas/curso-celular.webp) | ![Reporte celular](docs/capturas/reporte-celular.webp) |

### Reporte del curso

![Reporte](docs/capturas/reporte-laptop.webp)

---

## Tecnologías y decisiones

- **JavaScript (ES2022) sin frameworks ni dependencias**: módulos ES, campos privados (`#`), `async/await`.
- **Web Components** nativos (`customElements`) para las tarjetas y notificaciones; se comunican con eventos (`CustomEvent`), no conocen los casos de uso.
- **`<dialog>` nativo** para modales (foco atrapado y `Esc` sin código extra).
- **CSS moderno**: variables (tokens de diseño), `grid`, `color-mix()`, `prefers-color-scheme`, `prefers-reduced-motion`.
- **Repositorios asíncronos** aunque `localStorage` sea síncrono: así la migración a una API no cambia ninguna firma.
- **Errores tipados** (`ErrorValidacion` con `campo`, `ErrorReglaNegocio`, `ErrorNoEncontrado`, `ErrorPersistencia`) que la UI traduce a mensajes junto al campo o como notificación.
- **`node:test`** para pruebas y cobertura, y un script propio con Chrome DevTools Protocol para generar las capturas.

## Próximos pasos

- Backend con **Express + MongoDB** implementando los mismos puertos de repositorio.
- Autenticación de docentes y cursos por usuario.
- Umbral de riesgo configurable por curso y notificaciones a estudiantes.
- Pruebas end-to-end con Playwright.

## Autor

**Ervin Enrique Zabala Soliz** — Estudiante de Ingeniería de Sistemas · QA Tester.
