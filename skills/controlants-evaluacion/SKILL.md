---
name: controlants-evaluacion
description: Reglas con las que se evalúa y acepta cualquier cambio del frontend de ControlAnts. Léela antes de programar un paquete y antes de evaluarlo (funcional o UX/UI).
---

# Evaluación de cambios — ControlAnts (frontend)

Complementa la skill general de dirección por agentes: allí está el método (plan, programadores,
evaluadores); aquí, lo propio de esta app. El backend tiene su gemela en
`back_controlAnts2.0/skills/controlants-evaluacion/SKILL.md`.

## Qué recibe un evaluador

El plan del paquete, sus criterios de aceptación y el diff (`git diff` sobre `main`). No se fía del
resumen del programador. Devuelve, por criterio, **cumple / no cumple / no comprobable** con evidencia
(archivo y línea, o salida de una comprobación), y al final **ACEPTAR** o **RECHAZAR**.
Un evaluador no modifica archivos.

## Comprobaciones obligatorias

El entorno de trabajo no tiene `node_modules` del proyecto ni red; se usa lo instalado en `/opt/npm-tools`.

| Qué | Cómo |
| --- | --- |
| Cada archivo tocado compila | `/opt/npm-tools/node_modules/.bin/esbuild <archivo> --loader:.jsx=jsx --format=esm > /dev/null` |
| Pruebas de reglas puras | `node --test tests/*.test.js` (todas en verde; lo nuevo con lógica trae prueba) |
| La app monta | `ESBUILD=/opt/npm-tools/node_modules/esbuild NODE_PATH=/opt/npm-tools/node_modules node tools/preview/build.mjs` |
| Nada colgando | `grep` de cada import, función o constante eliminada: sin usos huérfanos |

Si una comprobación no puede ejecutarse, se dice; no se da por pasada.

## Invariantes funcionales

- El cliente `api` (`src/services/api`) devuelve **el cuerpo ya desenvuelto**: nunca `response.data`
  ni `const { data } = await api.get(...)`. Ya rompió producción una vez.
- La app se usa en producción con datos reales de la familia: ningún cambio borra ni reescribe datos
  existentes sin que el usuario lo pida en pantalla.
- Fechas → mes: solo a través del periodo (`BudgetMonthProvider`, `utils/period.js`). No se calcula
  el mes con `date.slice(0, 7)` salvo como último recurso ya existente.
- Dinero en céntimos enteros al sumar; se muestra con `Intl.NumberFormat("es-ES", EUR)`.
- No se rompe ninguna ruta existente: lo que sale del menú sigue siendo accesible por URL y desde algún enlace.
- La lógica con reglas (ordenar, agrupar, decidir) va en funciones puras con prueba en `tests/`,
  no enterrada en el JSX.
- Un paquete solo toca sus archivos. Cambios fuera de alcance → rechazo.

## Criterios de UX/UI

Usuarios: dos adultos, casi siempre en el móvil, con prisa. Diseño de referencia: estilo Apple,
según `skills/controlants-design/SKILL.md` (léela).

1. **Una pantalla, una pregunta.** Lo primero que se ve responde a lo que el usuario viene a saber
   (¿cómo vamos?, ¿qué falta?), con una cifra o frase principal.
2. **Sin repetición.** Ningún destino o dato aparece dos veces en la misma pantalla.
3. **Sin instrucciones.** Se entiende qué hacer sin leer ayuda; los botones dicen la acción.
4. **Español llano.** Sin jerga técnica, nombres de usuario, identificadores ni textos en inglés.
   Nombres de persona, no de cuenta.
5. **Lo secundario, plegado** (`<details>` o enlace), no eliminado.
6. **Móvil primero** (≈390 px): objetivos táctiles ≥ 44 px, sin desplazamiento horizontal, nada
   tapado por la barra inferior.
7. **Estados**: vacío, cargando y error tienen texto propio y útil.
8. **Un solo diseño**: clases y variables del sistema `.hui`; nada de colores fijos; correcto en
   tema claro y oscuro (`data-tone`).
9. **Accesible**: `aria-label` en botones de icono, foco visible, contraste suficiente.
10. **No sobrecargar**: si el cambio añade elementos, ¿quita o pliega otros? Más ruido que antes → rechazo.

Gravedad: **grave** (confunde, tapa o rompe una tarea habitual → rechazo), **media** (se corrige
antes de aceptar si es barato), **leve** (se anota).

Para ver la pantalla: `tools/preview` genera la app con datos de prueba y `tools/preview/shot.py`
hace capturas si hay navegador disponible; si no, se evalúa sobre el código y se dice.

## Límites

- Prohibido borrar la base de datos o datos de la familia, por ningún motivo.
- Ningún agente escribe ni pide credenciales.
- Los agentes no hacen commit ni despliegan: eso lo hace la dirección tras aceptar.

## Lecciones de la primera tanda

- **Las reglas de estado se prueban con datos reales de la familia.** Una regla de ritmo que parecía razonable decía «Vais justos» los diez primeros días de cada mes, porque los pagos fijos salen al principio. Antes de aceptar una regla, pásale el caso real y los días 1, 3, 6, 10 y último del periodo.
- **Toda función pura que procese datos guardados tolera vacío, `null`/`None` y símbolos raros.** Se prueba con listas vacías, campos ausentes, nombres con mayúsculas o signos e importes con céntimos.
- **Los evaluadores comparan frases y comportamientos contra `HEAD`** para detectar regresiones: un toque de más en una acción habitual, un dato que desaparece o un texto que cambia de tono también son regresiones.
