# StudentRank: cómo construir con este sistema

StudentRank publica retos que cada grupo resuelve una vez; cada reto tiene su ranking y nota. Solo hay dos roles (Profesor y Grupo), solo tema claro, y la interfaz está en español.

## Montaje
- No hace falta ningún provider. Los componentes salen de `window.StudentRank` y los estilos de `components/bundle.css` (Tailwind 4 compilado; trae las fuentes Radio Canada Big y Red Hat Display).
- El cuerpo ya usa `bg-surface`, `text-on-surface`, `font-body` y `text-body-lg`.

## Estilo: clases de Tailwind con los tokens del sistema
Usa estas clases, no colores ni tamaños sueltos. El CSS está precompilado: una clase que no esté en `bundle.css` no hace nada.

| Familia | Nombres |
|---|---|
| Color (`bg-`, `text-`, `border-`) | `primary`, `secondary`, `tertiary`, `error`, sus `on-*` y `*-container`; `surface`, `surface-container-lowest`, `surface-container-low`, `surface-container`, `surface-container-high`, `on-surface`, `on-surface-variant`, `outline`, `outline-variant` |
| Texto | `text-display-lg`, `text-headline-lg`, `text-headline-md`, `text-title-lg`, `text-body-lg`, `text-body-md`, `text-label-lg`, `text-label-sm` |
| Fuente | `font-headline` (títulos), `font-body` |
| Radio | `rounded-sm`, `rounded`, `rounded-md`, `rounded-lg`, `rounded-xl`, `rounded-full` |
| Maquetación | `flex`, `flex-col`, `flex-wrap`, `items-center`, `justify-between`, `grid`, `grid-cols-1..3` (también `sm:` y `lg:`), `gap-`/`p-`/`m-` con 1, 2, 3, 4, 6, 8, 12, `max-w-md`…`max-w-6xl`, `mx-auto` |

Texto secundario: `text-body-md text-on-surface-variant`. Superficies con borde: usa `Tarjeta` antes que un `div` propio.

## Componentes
- `Boton`: `variante` primario | secundario | texto | peligro; `cargando`; `como="a"` para enlaces.
- `Campo`: etiqueta + control + ayuda/error; `como="textarea"` o `"select"`.
- `EtiquetaEstado`: `estado` BORRADOR → PROGRAMADO → ABIERTO → CERRADO → CALIFICADO → RANKING_PUBLICADO.
- `Tabla` (`columnas`, `filas`), `Tarjeta` (`titulo`, `acciones`), `Modal` (`abierto`, `titulo`, `onCerrar`, `acciones`).
- `AvisoAccion`: aviso flotante `mensaje` o `error`; se desvanece a los 5 s.
- `LogoAnimado`: isotipo; dale un ancho (`className="w-16"`).
- `AcercaProyecto`: botón con la información del equipo; `variante` verde (sobre fondo verde) | clara.

Detalle de cada uno en `components/<Nombre>/README.md` y `components/index.d.ts`; valores en `tokens.json` y `tokens.css`.

## Reglas del dominio
- Los grupos nunca ven nombres de participantes en los rankings.
- El ranking no se muestra a los grupos hasta que el profesor lo publica.
- La nota va con dos decimales.

## Ejemplo
```jsx
const { Tarjeta, Boton, EtiquetaEstado } = window.StudentRank

<div className="mx-auto max-w-2xl p-4">
  <Tarjeta titulo="Reto 3" acciones={<EtiquetaEstado estado="ABIERTO" />}>
    <p className="text-body-md text-on-surface-variant">Duración máxima: 45 minutos</p>
    <Boton className="mt-4">Iniciar reto</Boton>
  </Tarjeta>
</div>
```
