# Asistencia escolar

**[Probar la demo en línea](https://asistencia-escolar-one.vercel.app)** (datos ficticios; los cambios se guardan solo en tu navegador).

> Registro y seguimiento de la asistencia para **unidades educativas de Bolivia**, de **inicial, primaria y secundaria**. La maestra o el maestro pasa lista a su paralelo cada día. Regencia ve quién faltó, recibe alertas cuando un estudiante deja de venir y anota cada contacto con la familia. Dirección revisa el **centralizador trimestral** por nivel y cierra el trimestre.
>
> Está hecho en JavaScript puro con **Arquitectura Cebolla (Onion Architecture)** e inyección de dependencias. No tiene dependencias ni paso de compilación, y lo cubren **102 pruebas automatizadas**.

![JavaScript](https://img.shields.io/badge/JavaScript-ES2023-f7df1e?logo=javascript&logoColor=black)
![Arquitectura](https://img.shields.io/badge/arquitectura-cebolla-6366f1)
![Pruebas](https://img.shields.io/badge/pruebas-102%20pasando-16a34a)
![Cobertura](https://img.shields.io/badge/cobertura%20de%20l%C3%ADneas-97%25-16a34a)
![Dependencias](https://img.shields.io/badge/dependencias-0-informational)

![Asistencia de hoy, vista de regencia](docs/capturas/hoy-laptop.webp)

---

## ¿Qué problema resuelve?

En una unidad educativa, la asistencia se anota en el **Cuaderno Pedagógico** de cada maestra o maestro, y el dato oficial del estudiante vive en el **SIE** del Ministerio. Lo que falta es saber **a tiempo** quién está dejando de venir. Cuando las faltas se descubren al cerrar el trimestre, el estudiante ya lleva semanas fuera y la familia nunca fue avisada.

La normativa vigente (RM 0001/2026, Normas Generales para la Gestión Educativa) marca el enfoque:

- **No hay un porcentaje mínimo de asistencia** para la promoción. Por eso la aplicación no "habilita" ni "reprueba": **avisa**.
- **No se retiene a quien llega tarde** (Art. 44). El atraso se registra y **cuenta como asistencia**.
- **Licencias y permanencia** (Art. 41–42). La licencia no cuenta como falta, y el objetivo es **prevenir el abandono**.
- **Sin celulares en el aula** (Art. 45). La lista se pasa en la computadora; el celular queda para regencia, que llama a la familia.

Por eso la aplicación no reemplaza al Cuaderno Pedagógico ni al SIE: **los complementa con el seguimiento**.

1. **La maestra o el maestro pasa lista** en segundos. Todos empiezan como *Presente* y solo se marcan las excepciones: **A**traso, **F**alta o **L**icencia con su motivo.
2. **Regencia ve el día completo**: qué paralelos ya pasaron lista, quién faltó y el teléfono de la familia para llamar.
3. **Las alertas aparecen solas** cuando se cumple alguna regla de la unidad: 3 faltas seguidas, 5 faltas en 30 días, 6 atrasos en 30 días o menos del 85 % en el trimestre.
4. **Regencia abre un caso de seguimiento** y anota cada contacto (llamada, citación, entrevista, visita, derivación). Lo cierra con un resultado: volvió, estaba justificado, se trasladó o abandonó.
5. **Dirección revisa el centralizador trimestral** de cada paralelo y **cierra el trimestre**. Desde ese momento las listas ya no se pueden modificar, y el documento lleva firmas y un **código de verificación**.

> Hasta la v4 el proyecto estaba pensado para universidades. Esa versión sigue en la rama [`v4-universidad`](../../tree/v4-universidad), y el análisis de ámbito está en [`docs/decision-ambito.md`](docs/decision-ambito.md).

## Funcionalidades por rol

En la demo no hay inicio de sesión: la primera pantalla pregunta **"¿Quién eres?"** y cada rol entra directo a su tarea. La maestra o el maestro elige además su curso. Con "Cambiar", arriba a la derecha, se vuelve a esa pantalla.

| Rol | Pantallas | Qué hace |
|---|---|---|
| **Maestra/o** | Pasar lista · Mi registro | Pasa lista a **su** paralelo: todos empiezan como presentes y solo se marca a quien faltó, llegó tarde o tiene licencia, con una nota por estudiante (hora de llegada, aviso de la familia). Ve las alertas de sus estudiantes y el cuadro mensual de asistencia, que puede imprimir o exportar a Excel. |
| **Regencia** | Hoy · Seguimiento · Licencias · Registro · Estudiantes | Ve quién faltó hoy, con un botón para llamar a su familia, y qué listas faltan. Trabaja las alertas sin atender y los casos abiertos y cerrados, y registra las licencias que pide la familia (corrigen las listas ya tomadas). |
| **Dirección** | Resumen · Trimestre · Estudiantes · Cursos · Ajustes | Ve el resumen por nivel. Revisa el centralizador de cada paralelo y cierra el trimestre. Además administra paralelos, maestros, estudiantes, trimestres, días sin clases y las reglas de seguimiento. |

### Documentos

| Documento | Contenido | Formato |
|---|---|---|
| **Registro mensual del paralelo** | Estudiantes × días de clases con P/A/F/L, totales y % del mes | Pantalla, impresión A4 horizontal y Excel |
| **Centralizador trimestral** | Días asistidos por mes, totales P/A/F/L, % del trimestre y observaciones (ingreso o retiro) | Pantalla, impresión A4 con firmas y código de verificación, y Excel |
| **Ficha del estudiante** | Datos, contacto de la familia, asistencia por trimestre, últimas faltas y su historial de seguimiento | Pantalla e impresión |

### Reglas de negocio (viven en el dominio)

- **Niveles de la Ley 070:** Inicial en Familia Comunitaria (1.ª y 2.ª sección), Primaria Comunitaria Vocacional (1.° a 6.°) y Secundaria Comunitaria Productiva (1.° a 6.°). Los paralelos van de la A a la F, en turno mañana o tarde.
- **Gestión escolar:** tres trimestres en orden y sin superponerse, más los días sin clases (feriados nacionales y de Santa Cruz, y el descanso pedagógico de invierno). Solo se pasa lista los días de clases, nunca de un día futuro.
- **Porcentaje de asistencia:** (presentes + atrasos) ÷ (presentes + atrasos + faltas). La licencia no se computa.
- **Faltas seguidas:** se cuentan hacia atrás desde la última lista. Una licencia no corta la racha ni la alarga.
- **Alertas:** las reglas se configuran por unidad educativa. Las faltas y atrasos acumulados se miden en una ventana móvil de 30 días, para que el aviso no se reinicie al empezar el mes.
- **Licencias:** siempre con motivo y quién la pide, de hasta 30 días y sin superponerse. Al registrarla se corrigen las listas ya tomadas en esas fechas.
- **Seguimiento:** un solo caso abierto por estudiante. Se cierra con un resultado y después de al menos un contacto con la familia. Cerrarlo por traslado o abandono retira al estudiante de las listas desde esa fecha, sin borrar su historial.
- **Cierre del trimestre:** solo cuando terminaron sus clases y no queda ninguna lista por tomar. Después de cerrarlo, sus listas, licencias y días sin clases quedan fijos.
- **Código de verificación:** se calcula a partir del contenido del centralizador, así que cambia si cambia cualquier marca.

---

## Arquitectura

El proyecto sigue la **Arquitectura Cebolla**: el dominio está en el centro y **todas las dependencias apuntan hacia adentro**. Las capas externas dependen de interfaces (puertos) definidas en las capas internas. Una **raíz de composición** (`src/contenedor.js`) conecta las implementaciones concretas mediante **inyección de dependencias por constructor**.

```mermaid
flowchart TB
  subgraph P["Presentación: src/presentation"]
    direction TB
    subgraph I["Infraestructura: src/infrastructure"]
      direction TB
      subgraph A["Aplicación: src/application"]
        direction TB
        subgraph D["Dominio: src/domain"]
          D1["Entidades: UnidadEducativa · Paralelo · Maestro · Estudiante · ListaDiaria · Licencia · Seguimiento<br/>Valores: Nivel · EstadoAsistencia · ReglasSeguimiento · Fecha · Texto<br/>Servicios: Asistencia (rachas, alertas, resúmenes) · CodigoVerificacion<br/>Puertos: 7 repositorios"]
        end
        A1["28 casos de uso: PanelDelDia · GuardarLista · ListarSeguimiento · RegistrarLicencia · Centralizador · CerrarTrimestre · …<br/>Puertos: Reloj · GeneradorId · ServicioDescarga · Preferencias"]
      end
      I1["Repositorios sobre localStorage · AlmacenamientoJson · PreferenciasLocales<br/>RelojSistema · DescargaNavegador · SembradorDemo · RelojDemo"]
    end
    P1["Páginas por rol (maestra/o, regencia, dirección) · Enrutador por hash · Diálogos y notificaciones"]
  end
```

### Modelo del dominio

```mermaid
erDiagram
  UNIDAD_EDUCATIVA ||--|{ TRIMESTRE : "gestión"
  UNIDAD_EDUCATIVA ||--o{ DIA_SIN_CLASES : "feriados y descansos"
  UNIDAD_EDUCATIVA ||--|| REGLAS_SEGUIMIENTO : "cuándo alertar"
  PARALELO }o--o| MAESTRO : "responsable de la lista"
  PARALELO ||--o{ ESTUDIANTE : "inscritos"
  PARALELO ||--o{ LISTA_DIARIA : "una por día de clases"
  LISTA_DIARIA ||--|{ MARCA : "P / A / F / L + nota"
  ESTUDIANTE ||--o{ LICENCIA : "pedida por la familia"
  ESTUDIANTE ||--o{ SEGUIMIENTO : "casos"
  SEGUIMIENTO ||--o{ ACCION : "contactos con la familia"
```

| Capa | Responsabilidad | Puede depender de |
|---|---|---|
| **Dominio** | Entidades que se validan solas, valores, reglas de negocio, servicios puros (rachas, alertas, porcentajes y código de verificación) e **interfaces de repositorio**. No conoce el navegador. | — |
| **Aplicación** | **Casos de uso** que orquestan el dominio y devuelven datos planos para la interfaz. Define los puertos de reloj, ids, descargas y preferencias. | Dominio |
| **Infraestructura** | Implementa los puertos: persistencia en `localStorage` (listas compactas, cuota llena y datos dañados), reloj real, descargas y la unidad educativa de demostración. | Aplicación, Dominio |
| **Presentación** | Páginas por rol, enrutador por hash, diálogos nativos y notificaciones. Solo recibe casos de uso ya construidos. | Aplicación, Dominio |

**La regla de dependencias se verifica automáticamente** con una prueba de arquitectura ([`tests/arquitectura.test.js`](tests/arquitectura.test.js)). La prueba falla si el dominio importa algo de infraestructura, o si el dominio o la aplicación usan `window`, `document` o `localStorage`.

**Por qué importa:** para pasar de `localStorage` a una API REST (por ejemplo Express + PostgreSQL) basta con escribir repositorios nuevos que implementen los mismos puertos y tocar `contenedor.js`. El dominio, los casos de uso y la interfaz no cambian, y las pruebas siguen pasando.

### Flujo de "Guardar lista"

```mermaid
sequenceDiagram
  actor Maestra as Maestra/o
  participant UI as Página Pasar lista (Presentación)
  participant CU as GuardarLista (Aplicación)
  participant U as UnidadEducativa (Dominio)
  participant L as ListaDiaria (Dominio)
  participant R as ListaRepositorio (puerto)
  Maestra->>UI: Guardar lista
  UI->>CU: ejecutar({ paraleloId, fecha, registros, actor })
  CU->>U: validarDiaDeRegistro(fecha, hoy)
  Note over U: día de clases, no futuro,<br/>trimestre abierto
  CU->>L: sincronizar inscritos y licencias, marcar, registrar
  Note over L: toda licencia con motivo
  CU->>R: guardar
  CU-->>UI: conteo P/A/F/L
  UI-->>Maestra: "Lista guardada: 1 falta, 1 atraso"
```

### Estructura de carpetas

```
proyecto-02/
├── index.html                  # Punto de entrada (SPA)
├── styles/app.css              # Sistema de diseño (tokens, celular, modo oscuro opcional, impresión A4)
├── src/
│   ├── main.js · contenedor.js # Arranque y raíz de composición (DI)
│   ├── domain/
│   │   ├── entidades/          # UnidadEducativa, Paralelo, Maestro, Estudiante, ListaDiaria, Licencia, Seguimiento
│   │   ├── valores/            # Nivel, EstadoAsistencia, ReglasSeguimiento, Fecha, Texto
│   │   ├── servicios/          # Asistencia, CodigoVerificacion
│   │   ├── repositorios/       # Puertos (interfaces)
│   │   └── errores.js
│   ├── application/
│   │   ├── casos-de-uso/       # asistencia, seguimiento, direccion, administracion
│   │   ├── comun.js            # Carga compartida y DTOs
│   │   └── puertos/            # Reloj, GeneradorId, ServicioDescarga, Preferencias
│   ├── infrastructure/
│   │   ├── persistencia/       # Repositorios sobre Web Storage
│   │   ├── servicios/          # Reloj real, ids, descarga, preferencias
│   │   └── semilla/            # Unidad educativa de demostración (ficticia)
│   └── presentation/
│       ├── paginas/            # inicio, maestro, regencia, direccion
│       ├── componentes/        # Diálogos y notificaciones
│       ├── util/               # Plantillas seguras (anti-XSS), formato, iconos
│       └── enrutador.js
├── tests/                      # node:test: dominio, aplicación, infraestructura, arquitectura
├── scripts/                    # Servidor local y generador de capturas (sin dependencias)
└── docs/                       # Análisis de ámbito, propuestas y capturas
```

---

## Cómo levantarlo

Requisitos: **Node.js 20 o superior**, solo para el servidor local y las pruebas. La app no tiene dependencias ni paso de compilación.

```bash
npm start              # http://localhost:5173 (si está ocupado, usa el siguiente puerto libre)
npm test               # 102 pruebas
npm run test:cobertura
```

> Hace falta un servidor porque la app usa **módulos ES**, que los navegadores no cargan desde `file://`.

La primera vez se carga la **Unidad Educativa Villa Esperanza (demo)**, que es ficticia:

| | Detalle |
|---|---|
| Paralelos | 7 paralelos: 2.ª sección A de inicial; 1.°, 3.° y 6.° A de primaria; 1.°, 4.° y 6.° A de secundaria, en turno mañana y tarde |
| Personas | 8 maestras y maestros, regencia, dirección y unos 160 estudiantes, cada uno con su RUDE y una persona de contacto |
| Gestión | Tres trimestres con los feriados del año y el descanso de invierno. Los trimestres ya terminados están cerrados |
| Casos preparados | Un estudiante con 4 faltas seguidas sin atender, un caso abierto con llamada y citación, otro cerrado por traslado, otro cerrado porque el estudiante volvió, una licencia médica vigente y un ingreso a mitad de gestión |
| Hoy | Algunos paralelos ya pasaron lista y otros no, para que cada rol tenga algo que hacer |

El historial se genera de forma determinista. La demo **siempre se sitúa en un día de clases**, para que se pueda pasar lista cualquier día del año: los fines de semana y feriados muestra el último día de clases, y en vacaciones, el lunes de la última semana. Cuando el día mostrado no es el real, el pie de página lo avisa. "Empezar de cero", también en el pie, restablece los datos.

### Pruebas

Se usa el *test runner* nativo de Node (`node:test`), sin librerías. Los casos de uso se prueban sobre la demo sembrada en un **almacenamiento en memoria**, con reloj fijo, ids secuenciales y descarga espía, sin navegador.

| Suite | Qué cubre |
|---|---|
| `tests/domain` | Entidades (unidad educativa y su calendario, paralelos, estudiantes, listas, licencias, seguimiento), valores (niveles, reglas, fechas, textos) y el servicio de asistencia (rachas, ventanas de 30 días, alertas y porcentajes). |
| `tests/application` | Pasar lista, panel del día, registro mensual, seguimiento, licencias, centralizador, cierre de trimestre, exportación a Excel y administración: caminos felices y errores. |
| `tests/infrastructure` | Persistencia de ida y vuelta, formato compacto de las listas, datos dañados y cuota llena, semilla determinista, la demo sembrada en cada mes del año y su reloj, que siempre cae en un día de clases. |
| `tests/arquitectura.test.js` | La regla de dependencias de la arquitectura cebolla. |

```
ℹ tests 102 · pass 102 · fail 0
all files | line 97.5 %   (dominio, aplicación y persistencia)
```

---

## Diseño

La interfaz está pensada para usarse sin explicación, entre clase y clase y desde el celular:

- **Una pregunta por pantalla:** "¿Quién eres?", "¿Cuál es tu curso?", quién faltó, a quién llamar. Cada pantalla tiene una acción principal y nada compite con ella.
- **La placa del aula:** cada curso se reconoce por una placa como la de su puerta, con el color de su nivel (inicial, primaria o secundaria). Es la misma en todas las pantallas.
- **Pizarra y tiza:** la página es blanca, la barra es verde pizarra y el amarillo tiza marca dónde estás. El ámbar, el rojo y el violeta se reservan para atraso, falta y licencia.
- **Palabras completas:** al pasar lista los botones dicen Presente, Atraso, Falta y Licencia. Las letras P, A, F y L quedan para el registro mensual y el centralizador, como en el cuaderno.
- **Listas en lugar de tablas:** solo hay tablas donde hay columnas que comparar. En el resto, una persona o un curso por fila, con su botón al lado.
- **Celular primero para lo diario:** el menú y "Guardar lista" quedan abajo, al alcance del pulgar, y los botones miden al menos 44 px.
- **Una sola tipografía:** [Public Sans](https://fonts.google.com/specimen/Public+Sans), con texto de 16 px y cifras de ancho fijo.
- **Impresión real:** el registro mensual y el centralizador salen en A4 horizontal, con las firmas y el sello "Cerrado".
- **Calidad:** claro por defecto con modo oscuro opcional (en el pie), manejo por teclado con las flechas al pasar lista, foco visible, `prefers-reduced-motion` respetado, `<dialog>` nativo y protección anti-XSS en las plantillas.

El diseño se trabajó con las skills de diseño instaladas en el proyecto (`frontend-design`, `better-typography` y `web-design-guidelines`), además de [Impeccable](https://github.com/pbakaus/impeccable), las de [Emil Kowalski](https://github.com/emilkowalski/skills) y [Modern Web Guidance](https://developer.chrome.com/docs/modern-web-guidance).

### Capturas para el portafolio

```bash
npm start                # en una terminal
npm run capturas         # en otra: WebP 1440×900 (laptop) y 390×844 (celular)
```

Con `TEMA=oscuro` se generan en modo oscuro.

---

## Capturas

| Entrada | Pasar lista (maestra) |
|---|---|
| ![Entrada](docs/capturas/inicio-laptop.webp) | ![Pasar lista](docs/capturas/lista-laptop.webp) |

| Seguimiento (regencia) | Ficha del estudiante |
|---|---|
| ![Seguimiento](docs/capturas/seguimiento-laptop.webp) | ![Ficha](docs/capturas/estudiante-laptop.webp) |

| Caso de seguimiento | Registro mensual |
|---|---|
| ![Caso](docs/capturas/caso-laptop.webp) | ![Registro](docs/capturas/registro-laptop.webp) |

| Resumen por nivel (dirección) | Centralizador trimestral |
|---|---|
| ![Resumen](docs/capturas/resumen-laptop.webp) | ![Centralizador](docs/capturas/centralizador-laptop.webp) |

### Celular

| Hoy | Caso | Ficha del estudiante | Pasar lista |
|---|---|---|---|
| ![](docs/capturas/hoy-celular.webp) | ![](docs/capturas/caso-celular.webp) | ![](docs/capturas/estudiante-celular.webp) | ![](docs/capturas/lista-celular.webp) |

---

## Evolución del proyecto

| Versión | Qué tenía |
|---|---|
| **v1 (práctica de Taller Web)** | 3 páginas HTML casi idénticas, Web Components, `localStorage` y una asistencia sin fecha que se sobrescribía cada día. |
| **v2** | Arquitectura cebolla, sesiones por fecha, tardanza, licencias obligatorias, reportes y CSV, 96 pruebas. |
| **v3** | Multi-institución (colegio y universidad), estructura académica, aulas, horarios con detección de choques y política configurable, 138 pruebas. |
| **v4** | Enfoque universitario: planillas mensuales con validación de coordinación, habilitados para examen y excepciones. Está en la rama `v4-universidad`. |
| **v5 (actual)** | Rehecha para unidades educativas: niveles de la Ley 070, paralelos, gestión por trimestres, lista diaria con P/A/F/L, alertas, seguimiento con la familia, licencias, centralizador trimestral y cierre del trimestre. 102 pruebas. |

| Antes (v1) | Ahora (v5) |
|---|---|
| ![Antes](docs/capturas/antes/antes-curso-laptop.webp) | ![Ahora](docs/capturas/lista-laptop.webp) |

## Tecnologías y decisiones

- **JavaScript (ES2023) sin frameworks ni dependencias:** módulos ES, campos privados (`#`), `async/await` y métodos de array inmutables (`toSorted()`, `at()`).
- **`<dialog>` nativo** para los modales, **CSS Grid** para la estructura, y `color-mix()`, `@starting-style` y `prefers-color-scheme` en el sistema de diseño.
- **`@media print`** con `@page` A4, para que los documentos se impriman tal como se ven.
- **Listas compactas:** cada lista diaria se guarda como una cadena de letras (`"PPAFP…"`) más las notas que existen. Una gestión completa de siete paralelos ocupa unos 700 KB, muy por debajo del límite del navegador.
- **Repositorios asíncronos** aunque `localStorage` sea síncrono, para que la migración a una API no cambie ninguna firma.
- **Errores tipados** (`ErrorValidacion` con `campo`, `ErrorReglaNegocio`, `ErrorNoEncontrado` y `ErrorPersistencia`), que la interfaz muestra junto al campo o como notificación.
- **Excel sin librerías:** los reportes se exportan a CSV con separador `;`, que Excel en español abre directamente.
- **`node:test`** para pruebas y cobertura, y un script propio con Chrome DevTools Protocol para generar las capturas.

## Próximos pasos

- **Backend:** Express y PostgreSQL implementando los mismos puertos, con inicio de sesión real por rol.
- **Aviso a la familia:** mensaje por WhatsApp desde el caso de seguimiento, con plantilla y registro automático del contacto.
- **Importar el padrón del SIE** para no cargar a los estudiantes a mano.
- **Verificación pública:** una página donde cualquiera ingrese el código de verificación y compruebe que el centralizador es auténtico.
- **Pruebas de punta a punta** con Playwright sobre los flujos de cada rol.

## Autor

**Ervin Enrique Zabala Soliz**: estudiante de Ingeniería de Sistemas y QA Tester.
