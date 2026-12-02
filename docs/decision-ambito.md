# Decisión: ¿colegio, universidad o ambos?

> Contexto: la propuesta v4 pone en el centro los **reportes oficiales de asistencia**, con roles, para usar en computadora. Este documento revisa si esa idea responde a lo que realmente exigen las unidades educativas y las universidades en Bolivia, y si conviene mantener ambos ámbitos.

## 1. Lo que dice la normativa y la práctica

### Unidades educativas (RM 0001/2026, Normas Generales para la Gestión Educativa 2026)

| Hallazgo | Fuente | Consecuencia para el producto |
|---|---|---|
| El **Cuaderno Pedagógico** es *"de uso obligatorio y el único instrumento para el maestro"*; incluye los **cuadros de asistencia** y los **centralizadores trimestrales**. | RM 0001/2026, Art. 6 | El registro oficial de asistencia **ya tiene un instrumento definido por el Ministerio**. Un sistema externo que emita "planillas oficiales" competiría con un documento obligatorio. |
| Los datos oficiales de los estudiantes (RUDE, inscripción y libreta electrónica) se manejan en el **SIE** del Ministerio. | RM 0001/2026, Art. 12 y 17 | La fuente oficial es el SIE. Lo nuestro sería, a lo sumo, un complemento. |
| La dirección debe facilitar el ingreso y **evitar retener a los estudiantes por llegar tarde**. | RM 0001/2026, Art. 44 | Las tardanzas no se usan como sanción; el enfoque es la permanencia. |
| **Prohibido el uso de celulares en el aula por estudiantes y maestros.** | RM 0001/2026, Art. 45 | Descarta que el maestro pase lista en el teléfono durante la clase. |
| Licencias por representación estudiantil y medidas para garantizar la permanencia de estudiantes vulnerables. | RM 0001/2026, Art. 41–42 | El valor está en **prevenir el abandono**, no en sancionar por inasistencias. |
| No se encontró un **porcentaje mínimo de asistencia** que defina la promoción. | RM 0001/2026 (revisada completa) | No existe un reporte de "habilitados" con consecuencia formal. |

### Universidades

| Hallazgo | Fuente | Consecuencia para el producto |
|---|---|---|
| **UPSA:** quien falta a más del 20 % de las clases pierde el examen final. Excepcionalmente puede rendirlo con un **70 %** y ausencias justificadas, si lo solicita dentro del semestre. | [UPSA — Asistencias y licencias](https://www.upsa.edu.bo/es/asistencias-y-licencias) | Regla oficial con consecuencia directa: un reporte de **habilitados para examen** tiene valor real. |
| **UPDS, USIP, Universidad Nacional Ecológica:** 80 % para acceder a la evaluación final; quien no lo cumple queda inhabilitado. | [UPDS](https://www.upds.edu.bo/wp-content/uploads/2020/10/Reglamento_Estudiantil_UPDS-2020.pdf) · [USIP](https://usip.edu.bo/wp-content/uploads/2024/06/Reglamento-Estudiantil-USIP.pdf) · [UNE](https://www.uecologica.edu.bo/pdf/REGLAMENTOESTUDIANTILUNE.pdf) | El 80 % es el estándar del sistema privado boliviano. |
| **Unifranz, UPAL:** 80 % en teoría y un porcentaje mayor en práctica (100 % o 90 %). | [Unifranz](https://unifranz.edu.bo/wp-content/uploads/2018/05/REGLAMENTO-ESTUDIANTIL.pdf) · [UPAL](https://upal.edu.bo/wp-content/uploads/2024/08/DIES-RGL-006-Reglamento-Estudiantil-Version-2.pdf) | La política debe admitir **umbrales distintos por tipo de clase** (teoría o práctica). |
| **UAGRM:** el control de asistencia está regulado en la gaceta universitaria; hay materias que exigen 70 %. No se encontró un porcentaje general. | [Gaceta UAGRM](https://files.uagrm.edu.bo/gaceta/2022/08/6/111/297.pdf) | Las públicas varían por facultad o materia, así que el umbral debe ser configurable. |

## 2. Comparación

| Criterio | Unidad educativa | Universidad |
|---|---|---|
| ¿El "reporte oficial" tiene un uso real? | **Débil.** El instrumento oficial es el Cuaderno Pedagógico y el SIE. | **Fuerte.** La asistencia decide la habilitación al examen final. |
| ¿Hay una regla clara que el sistema pueda aplicar? | No hay un umbral de promoción. | Sí: 80 %, excepción del 70 % con justificativos y umbrales por teoría o práctica. |
| ¿Encaja el circuito docente → coordinación → validación? | Parcial. | Sí: el docente reporta y la dirección de carrera o el registro académico consolida. |
| ¿Encaja "en computadora, sin celular en el aula"? | Sí; además el Art. 45 lo impone. | Sí. |
| Valor que realmente buscaría la institución | Avisar a los padres y prevenir el abandono. | Habilitados, planillas por materia y consolidado por carrera. |
| Datos sensibles | Menores de edad: protección reforzada (Ley 548). | Mayores de edad. |
| Complejidad del modelo | Paralelo por jornada, trimestres, tutor o padre. | Materia, grupo, docente, horario, inscripción por materia y semestre. |
| Tu ventaja como autor | Menor. | **Alta:** eres estudiante universitario y conoces el proceso desde adentro. |

## 3. Recomendación

**Enfocar la v4 en universidades** (con la política configurable que admita las reglas de privadas y públicas) y **retirar el modo colegio de la interfaz y de la demo**.

Por qué:
1. **La idea central (reportes oficiales con validación) solo tiene peso real en la universidad.** Ahí el porcentaje habilita o inhabilita para el examen final. En el colegio el registro oficial ya es el Cuaderno Pedagógico y el SIE, así que la app sería un duplicado.
2. **Manejar los dos a la vez diluye el producto:** dos vocabularios, dos formatos de reporte (centralizador trimestral frente a planilla por materia), dos conjuntos de reglas y el doble de pruebas y pantallas, todo para un portafolio que debe explicarse en 30 segundos.
3. **Un producto con foco se vende mejor.** "Sistema de control de asistencia universitaria que define quién queda habilitado para el examen final" es más claro y creíble que "sirve para todo".
4. **La arquitectura cebolla deja la puerta abierta.** Se conservan `PlantillaInstitucion` y `PoliticaAsistencia` como punto de extensión, así que un "modo colegio" puede volver después como un módulo propio (enfocado en los padres y en el abandono) sin reescribir el núcleo.

### Si en cambio eliges colegio
El concepto tendría que cambiar: **no** reportes oficiales, sino **comunicación con los padres y alerta temprana de abandono** (aviso al tutor ante faltas seguidas, seguimiento de casos y apoyo a la permanencia, en línea con el Art. 41). El maestro registraría desde la computadora de dirección o al salir del aula, nunca con el celular en clase.

## 4. Ajustes a la propuesta v4 si se elige universidad

- Vocabulario único: facultad, carrera, semestre, materia, grupo, docente y periodo académico.
- **Política por institución:** umbral para el examen (80 %); **excepción con justificativos** (70 %, por solicitud); umbral distinto para **práctica o laboratorio**; tardanzas que equivalen a una falta.
- **Solicitud de excepción:** el estudiante con entre 70 % y 80 % y justificativos queda "habilitado por excepción" si coordinación la aprueba. Es un estado más del reporte.
- **Reportes:** planilla por materia (mensual y del periodo), **habilitados e inhabilitados para examen final** por materia, consolidado por carrera y docente, y constancia de asistencia del estudiante.
- Roles: **docente**, **dirección de carrera o coordinación** (valida y aprueba excepciones) y **registro académico o administración** (padrón, oferta, horarios).
