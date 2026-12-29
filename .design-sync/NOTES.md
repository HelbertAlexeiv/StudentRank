# Notas de design-sync

## Cómo compilar (orden obligatorio)
- En un clon nuevo: `npm ci` en `frontend/`; copiar los scripts del skill a `.ds-sync/` e instalar allí
  `esbuild ts-morph @types/react playwright @tailwindcss/cli@4.3.5 tailwindcss@4.3.5 react@18 react-dom@18 lucide-react`
  y `npx playwright install chromium`.
- `node .design-sync/build.mjs` antes de cada driver run (genera `frontend/dist/ds-entry.js` y `ds.css`;
  `npm run build` borra `dist/`).
- Driver: `--node-modules .ds-sync/node_modules --entry frontend/dist/ds-entry.js`.

## Decisiones
- `--node-modules` apunta a `.ds-sync/` para usar React 18: la página del artefacto ya lo trae. Con el React 19
  del frontend se publica una copia de 1,2 MB sin necesidad. Si un componente usa algo exclusivo de React 19, revisar esto.
- La app no es una librería: la lista de componentes se fija en `componentSrcMap` y en `build.mjs`
  (hay que añadir en ambos, y también en `dtsPropsFor`). Los props se escriben a mano porque no hay `.d.ts`.
- `PantallaPendiente` se excluye (marcador temporal). `AcercaProyecto` se incluye por decisión del usuario,
  con nombres y enlaces del equipo y del cliente.
- Las vistas previas de `AvisoAccion` y `LogoAnimado` desactivan la animación para que la captura sea estable.
- Las fuentes se cargan de Google Fonts (`[FONT_REMOTE]` es esperado); el enlace se lee de `frontend/index.html`.

## Riesgos al volver a sincronizar
- `dtsPropsFor` y `conventions.md` no se actualizan solos si cambian los componentes o el tema.
- El CSS está precompilado: las clases de maquetación disponibles salen del `@source inline` de `build.mjs`.
- `Modal` abierto solo se verificó estático; `AcercaProyecto` solo cerrado (su ventana no se capturó).
