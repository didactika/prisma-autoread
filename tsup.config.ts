import { defineConfig } from 'tsup'

export default defineConfig({
  entry: ['src/index.ts', 'src/nest.ts'],
  format: ['cjs', 'esm'],
  dts: true,
  splitting: false,
  sourcemap: false,
  clean: true,
  treeshake: true,
  target: 'es2022',
  tsconfig: 'tsconfig.json',
  // Bundled into both published formats. The dependency ships its own CJS and ESM
  // entry points, so module resolution does not require this.
  noExternal: ['http-response-client'],
})
