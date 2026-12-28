import path from 'path';
import ts from 'typescript';

const fixture = path.join(__dirname, 'fixtures', 'prisma-delegate.ts');

function typeCheck(strict: boolean): string[] {
    const program = ts.createProgram([fixture], {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.CommonJS,
        moduleResolution: ts.ModuleResolutionKind.Node10,
        lib: ['lib.es2022.d.ts'],
        esModuleInterop: true,
        skipLibCheck: true,
        noEmit: true,
        strict,
    });
    const source = program.getSourceFile(fixture);
    return ts
        .getPreEmitDiagnostics(program, source)
        .filter((diagnostic) => diagnostic.file === source)
        .map((diagnostic) => `TS${diagnostic.code}: ${ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n')}`);
}

describe('PrismaClient delegate types', () => {
    it.each([true, false])('is accepted by createAutoRead with strict %s', (strict) => {
        expect(typeCheck(strict)).toEqual([]);
    }, 60_000);
});
