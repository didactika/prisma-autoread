import { execFileSync } from 'child_process';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import path from 'path';

const ROOT = path.resolve(__dirname, '../../');

const CONSUMER = `
import { createAutoRead, type FastifyLike } from '@didactika/prisma-autoread';

declare const fastify: FastifyLike;
createAutoRead({ model: 'User', findByFilter: async () => [] }).applyToFastify(fastify);
`;

const TSCONFIG = {
    compilerOptions: {
        strict: true, skipLibCheck: false, noEmit: true,
        target: 'es2022', module: 'nodenext', types: ['node'],
    },
    files: ['index.ts'],
};

describe('[E2E] emitted declarations', () => {
    let project: string;

    beforeAll(() => {
        project = mkdtempSync(path.join(tmpdir(), 'autoread-types-'));
        const library = 'node_modules/@didactika/prisma-autoread';
        for (const [from, to] of [
            ['dist', `${library}/dist`],
            ['package.json', `${library}/package.json`],
            ['node_modules/@types/node', 'node_modules/@types/node'],
            ['node_modules/undici-types', 'node_modules/undici-types'],
        ]) {
            cpSync(path.join(ROOT, from), path.join(project, to), { recursive: true });
        }
        writeFileSync(path.join(project, 'index.ts'), CONSUMER);
        writeFileSync(path.join(project, 'tsconfig.json'), JSON.stringify(TSCONFIG));
    });

    afterAll(() => rmSync(project, { recursive: true, force: true }));

    it('compile for a consumer without Express or its types', () => {
        const compile = () => execFileSync(
            process.execPath,
            [require.resolve('typescript/bin/tsc'), '-p', project],
            { encoding: 'utf8', stdio: 'pipe' },
        );

        expect(compile).not.toThrow();
    }, 60_000);
});
