/**
 * Post-build step: lets the emitted declarations compile without `@types/express`.
 *
 * Only the 0.x middlewares name Express types. With the types installed the
 * directive changes nothing; without them those types read as `any` instead of
 * failing the build of a Fastify or Hono application.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const EXPRESS_IMPORT = /^import .* from 'express';$/gm;
let guarded = 0;

for (const name of readdirSync(dist).filter(file => /\.d\.m?ts$/.test(file))) {
    const source = readFileSync(dist + name, 'utf8');
    const result = source.replace(EXPRESS_IMPORT, line => {
        guarded++;
        return `// @ts-ignore\n${line}`;
    });
    if (result !== source) writeFileSync(dist + name, result);
}

if (guarded === 0) throw new Error('No Express type import found in the declarations');
