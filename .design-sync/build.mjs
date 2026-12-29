// Genera lo que el conversor de design-sync necesita y la app no publica:
// frontend/dist/ds-entry.js (componentes con nombre) y frontend/dist/ds.css (Tailwind compilado).
// Uso, desde la raíz del repo: node .design-sync/build.mjs
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const { build } = createRequire(new URL('../.ds-sync/package.json', import.meta.url))('esbuild')

const COMPONENTES = [
  'AcercaProyecto', 'AvisoAccion', 'Boton', 'Campo', 'EtiquetaEstado',
  'LogoAnimado', 'Modal', 'Tabla', 'Tarjeta',
]

mkdirSync('frontend/dist', { recursive: true })

await build({
  stdin: {
    contents: COMPONENTES.map((n) => `export { default as ${n} } from './src/components/${n}.jsx'`).join('\n'),
    resolveDir: 'frontend',
  },
  outfile: 'frontend/dist/ds-entry.js',
  bundle: true,
  format: 'esm',
  jsx: 'automatic',
  alias: { '@': './frontend/src' },
  loader: { '.webp': 'dataurl' },
  external: ['react', 'react-dom', 'react/jsx-runtime'],
})

// `static` emite todas las variables del tema, aunque ningún componente las use.
const tema = readFileSync('frontend/src/index.css', 'utf8')
  .replace("@import 'tailwindcss';", "@import 'tailwindcss' source(none);")
  .replace('@theme {', '@theme static {')

// Clases que quien diseñe puede usar aunque la app aún no las use.
const colores = [...tema.matchAll(/--color-([a-z-]+):/g)].map((m) => m[1]).join(',')
const textos = [...new Set([...tema.matchAll(/--text-([a-z]+-[a-z]+):/g)].map((m) => m[1]))].join(',')

writeFileSync('frontend/dist/ds-input.css', `${tema}
@source "../src";
@source "../../.design-sync/previews";
@source inline("{bg,text,border}-{${colores}}");
@source inline("text-{${textos}}");
@source inline("font-{headline,body,semibold,bold}");
@source inline("rounded{,-sm,-md,-lg,-xl,-full}");
@source inline("{flex,grid,block,hidden,flex-col,flex-wrap,items-center,items-start,justify-between,justify-center,justify-end,mx-auto,w-full,border}");
@source inline("{,sm:,lg:}grid-cols-{1,2,3}");
@source inline("{gap,p,px,py,m,mt,mb}-{1,2,3,4,6,8,12}");
@source inline("max-w-{sm,md,lg,xl,2xl,4xl,6xl}");
`)

execFileSync(process.execPath, [
  '.ds-sync/node_modules/@tailwindcss/cli/dist/index.mjs',
  '-i', 'frontend/dist/ds-input.css', '-o', 'frontend/dist/ds.css',
], { stdio: 'inherit' })

// Las mismas fuentes que carga frontend/index.html.
const fuentes = readFileSync('frontend/index.html', 'utf8')
  .match(/https:\/\/fonts\.googleapis\.com\/css2[^"]+/)[0]
writeFileSync('frontend/dist/ds.css',
  `@import url("${fuentes}");\n${readFileSync('frontend/dist/ds.css', 'utf8')}`)
