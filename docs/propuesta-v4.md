# Propuesta v4: Registro y Reportes Oficiales de Asistencia

> Estado: **propuesta para aprobar** (no implementada). Reemplaza el concepto, el modelo de datos, la distribución y el aspecto de la v3.
> Respuestas del usuario: varios roles · valor central **reportes oficiales** · uso principal en **computadora** · estilo **sobrio institucional** · Playwright más adelante.

## 1. Diagnóstico de la v3 (por qué no convence)

| Área | Problema |
|---|---|
| **Concepto** | Mezcla al docente que pasa lista con quien arma la estructura, todo en la misma barra. No hay un "para qué" final: los datos se capturan, pero no terminan en un documento que la institución use. |
| **Modelo de datos** | El estudiante vive **dentro** de cada curso: si cursa 4 materias, existe 4 veces. No hay ficha de estudiante, ni asistencia total por estudiante, ni detección de choques al inscribirlo. El docente es solo un texto. La sesión se identifica por curso y fecha, así que no admite dos clases el mismo día. |
| **Distribución** | Menú superior con cuatro entradas y un selector. No refleja roles ni tareas, y los reportes están escondidos dentro de cada curso. |
| **Visual** | Imágenes de clipart en los cursos, avatares de caricatura, tarjetas grandes y colores vivos: se ve como una práctica, no como un sistema que usa una secretaría académica. |

## 2. Concepto (brief)

- **Para qué:** que la institución tenga **planillas y reportes de asistencia oficiales, confiables y listos para imprimir o firmar**, alimentados por el registro diario de los docentes.
- **Quiénes:**
  - **Docente:** registra la asistencia de sus clases y revisa sus planillas.
  - **Coordinación:** valida las planillas, emite los reportes y la lista de habilitados para examen.
  - **Administración:** padrón de estudiantes, docentes, estructura, horarios e inscripciones.
- **Prueba de valor (lo que ningún template tiene):** un circuito de **validación**. La planilla pasa de *borrador* a *enviada por el docente*, luego a *validada por coordinación* y queda bloqueada. Los reportes emitidos llevan fecha, responsable y un código de verificación.
- **Dispositivo:** computadora primero (tablas densas y vista de impresión). En el celular, solo el registro de asistencia del docente.

## 3. Reportes oficiales (el centro del producto)

| Reporte | Contenido | Formato |
|---|---|---|
| **Planilla mensual por curso** | Estudiantes × fechas de clase con P/T/A/L, totales, % y situación | Pantalla, impresión (A4 horizontal) y Excel |
| **Habilitados para examen** | Por curso: habilitado o inhabilitado según la política de la institución | Impresión y Excel |
| **Consolidado institucional** | % por curso, programa y periodo; cursos con planilla pendiente | Pantalla y Excel |
| **Constancia por estudiante** | Asistencia del estudiante en todos sus cursos del periodo | Impresión (A4 vertical) |

Todos llevan encabezado institucional, periodo, fecha de emisión, responsable, líneas de firma y un código de verificación.

## 4. Nuevo modelo de datos

```mermaid
erDiagram
  INSTITUCION ||--o{ ESTUDIANTE : "padrón"
  INSTITUCION ||--o{ DOCENTE : "plantel"
  INSTITUCION ||--o{ CURSO : "oferta del periodo"
  CURSO }o--|| DOCENTE : "dicta"
  CURSO ||--o{ BLOQUE_HORARIO : "horario"
  ESTUDIANTE ||--o{ INSCRIPCION : ""
  CURSO ||--o{ INSCRIPCION : ""
  CURSO ||--o{ CLASE : "clases dictadas (curso + fecha + bloque)"
  CLASE ||--o{ REGISTRO : "estado por inscripción"
  CURSO ||--o{ PLANILLA : "una por mes o periodo"
  PLANILLA ||--o{ EVENTO_VALIDACION : "enviada / validada / reabierta"
  INSTITUCION ||--o{ REPORTE_EMITIDO : "con código de verificación"
```

Cambios clave:
- **Estudiante** propio de la institución (código, apellidos, nombres, fecha de nacimiento, tutor) e **Inscripción** como relación con cada curso. Con esto hay ficha del estudiante, asistencia total y choques de horario del estudiante.
- **Docente** como entidad. Así funcionan "mis cursos", los choques de docente y la firma de la planilla.
- **Clase** identificada por curso, fecha y bloque del horario (admite dos clases el mismo día).
- **Planilla** con estados: borrador → enviada → validada (bloqueada) → reabierta (con motivo).
- **Reporte emitido** inmutable, con código de verificación.
- Se mantiene la estructura de la v3 (institución, programas, asignaturas, periodos, aulas, política) y la **arquitectura cebolla**.

## 5. Distribución

- **Barra lateral fija** con la institución y el periodo arriba y el menú agrupado por rol:
  - **Docente:** Mis clases de hoy · Mis cursos · Registrar asistencia
  - **Coordinación:** Planillas por validar · Reportes · Habilitados para examen
  - **Administración:** Estudiantes · Docentes · Cursos y horarios · Estructura · Configuración
- **Barra superior:** ruta de navegación, selector de periodo y acciones de la página (Exportar, Imprimir).
- **"Ver como"** (Docente / Coordinación / Administración) para recorrer la demo sin login.
- Cada reporte tiene una **vista de impresión** real (`@media print`, A4).

## 6. Dirección visual: sobrio institucional

- Neutros cálidos con **un acento azul petróleo**. El color de estado se reserva para la asistencia (P/T/A/L) y la situación.
- Tipografía del sistema, base de 14 px, escala compacta y números tabulares.
- Tablas densas y alineadas, bordes finos, radio de 6–8 px, **sin sombras ni degradados**.
- **Sin clipart ni avatares de caricatura:** iniciales sobrias. Los cursos se identifican por sigla y nombre.
- El movimiento se limita a la respuesta al presionar y a los diálogos (Emil), sin decoración.

## 7. Plan de implementación (tras aprobar)

1. **Dominio y aplicación v4:** estudiante, docente, inscripción, clase, planilla, reportes. Migrar la demo y reescribir las pruebas.
2. **Estructura de la app y sistema visual:** barra lateral, roles y tokens sobrios.
3. **Pantallas:** registrar asistencia, planilla mensual, validación, reportes (4) con impresión y Excel, padrón, ficha del estudiante, cursos y horarios.
4. **Cierre:** pruebas, README y capturas.

Maqueta de la pantalla central: [`propuesta-v4/maqueta.html`](propuesta-v4/maqueta.html).

> **Análisis de ámbito:** ver [`decision-ambito.md`](decision-ambito.md). La normativa indica que los reportes oficiales tienen peso real en la universidad (habilitación al examen final) y no en el colegio (donde el registro oficial es el Cuaderno Pedagógico y el SIE). Recomendación: enfocar la v4 en universidades.
