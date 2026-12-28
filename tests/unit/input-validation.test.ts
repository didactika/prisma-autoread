import { setupPrismaMock } from '../helpers/mock-dmmf';

jest.mock('@prisma/client', () => setupPrismaMock());

import { QueryBuilder } from '../../src/core/query-builder';
import { SpecGuard } from '../../src/core/spec-guard';
import { InputGuard } from '../../src/core/input-guard';
import { FieldMask } from '../../src/core/mask';
import { DmmfRegistry, ModelMeta } from '../../src/core/dmmf/registry';
import type { BuildContext, RawSpec, ResolvedSecurity } from '../../src/types/query';

let user: ModelMeta;

beforeAll(() => {
    DmmfRegistry.clear();
    user = DmmfRegistry.model('user');
});

const open: ResolvedSecurity = { fields: '*', relations: '*', maxDepth: 12 };
const secret: ResolvedSecurity = { ...open, hidden: FieldMask.compile(['metadata.secret']) };

function ctx(security: ResolvedSecurity = open): BuildContext {
    return {
        defaults: { limit: 10, maxLimit: 100, sort: 'id', order: 'asc' },
        searchable: [],
        security,
    };
}

const build = (raw: object, security?: ResolvedSecurity) =>
    QueryBuilder.build(raw as RawSpec, user, ctx(security));

describe('JSON columns with hidden keys', () => {
    it.each([
        ['distinct', { distinct: ['metadata'] }, 'distinct'],
        ['group-by', { by: ['active', 'metadata'] }, 'group by'],
    ])('are refused in %s', (_name, raw, clause) => {
        expect(() => build(raw, secret)).toThrow(`Cannot use 'metadata' in ${clause}`);
        expect(() => build(raw)).not.toThrow();
    });

    it.each([
        ['distinct', { distinct: ['metadata'] }, 'distinct'],
        ['group-by', { by: ['metadata'] }, 'group by'],
    ])('are refused in %s by the spec guard', (_name, spec, clause) => {
        expect(() => SpecGuard.check(spec, user, secret)).toThrow(`Cannot use 'metadata' in ${clause}`);
    });
});

describe('malformed input', () => {
    it.each<[string, object, RegExp]>([
        ['negative skip', { skip: -1 }, /'skip' must be a non-negative integer/],
        ['fractional skip', { skip: 1.5 }, /'skip' must be/],
        ['infinite skip', { skip: Infinity }, /'skip' must be/],
        ['textual skip', { skip: 'a' }, /'skip' must be/],
        ['fractional take', { take: 2.5 }, /'take' must be an integer/],
        ['infinite take', { take: -Infinity }, /'take' must be an integer/],
        ['textual limit', { limit: 'a' }, /'limit' must be an integer/],
        ['textual where', { where: 'age' }, /Filter must be an object/],
        ['list where', { where: [] }, /Filter must be an object/],
        ['numeric search', { search: 5 }, /'search' must be text/],
        ['textual having', { by: ['age'], having: 'age' }, /Having must be an object/],
        ['numeric count', { count: 5 }, /'count' takes true, false or field names/],
        ['object count', { count: { age: true } }, /'count' takes/],
        ['unknown sort option', { orderBy: [{ age: { sort: 'up' } }] }, /Sort direction of 'age'/],
        ['unknown nulls', { orderBy: [{ age: { sort: 'asc', nulls: 'middle' } }] }, /'nulls' of 'age'/],
        ['sort object without sort', { orderBy: [{ age: { nulls: 'last' } }] }, /Sort direction of 'age'/],
        ['fractional page', { page: 1.5 }, /'page' must be an integer/],
        ['page beyond the safe range', { page: 1e20 }, /'skip' must be/],
        ['group-by page beyond the safe range', { by: ['age'], limit: 10, page: 1e20 }, /'skip' must be/],
        ['empty sort entry', { orderBy: [{}] }, /'orderBy' takes objects/],
        ['null sort entry', { orderBy: [null] }, /'orderBy' takes objects/],
        ['textual sort entry', { orderBy: ['age'] }, /'orderBy' takes objects/],
        ['unknown direction', { orderBy: [{ age: 'up' }] }, /Sort direction of 'age'/],
        ['numeric direction', { orderBy: [{ age: 1 }] }, /Sort direction of 'age'/],
        ['non-string distinct', { distinct: ['age', 1] }, /'distinct' expects field names/],
        ['null distinct', { distinct: [null] }, /'distinct' expects field names/],
        ['non-string by', { by: [{}] }, /'by' expects field names/],
        ['non-string sum', { sum: [1] }, /'sum' expects field names/],
        ['object avg', { avg: [{ age: true }] }, /'avg' expects field names/],
        ['numeric min', { min: 5 }, /'min' expects field names/],
        ['null max', { max: [null] }, /'max' expects field names/],
        ['non-string count', { count: [true] }, /'count' expects field names/],
        ['empty select', { select: {} }, /'select' must be an object/],
        ['textual select', { select: 'id' }, /'select' must be an object/],
        ['list select', { select: ['id'] }, /'select' must be an object/],
        ['nested select', { select: { id: { id: true } } }, /'select' takes true or false for 'id'/],
        ['textual include', { include: 'enrolments' }, /'include' must be an object/],
        ['textual include next to select', { include: 'enrolments', select: { id: true } }, /'include' must be/],
        ['numeric include value', { include: { enrolments: 1 } }, /Invalid include on relation 'enrolments'/],
        ['null include value', { include: { enrolments: null } }, /Invalid include on relation/],
        ['empty cursor object', { cursor: {} }, /'cursor' must not be an empty object/],
        ['null cursor', { cursor: null }, /Invalid cursor/],
        ['fractional cursor', { cursor: 1.5 }, /Invalid cursor/],
        ['nested cursor value', { cursor: { id: { gt: 1 } } }, /Invalid cursor/],
        ['unknown cursor key', { cursor: { nope: 1 } }, /Unknown field 'nope'/],
        ['numeric cursor on text', { cursor: { email: 5 } }, /Invalid cursor/],
        ['null OR', { where: { OR: null } }, /'OR' expects filter objects/],
        ['null having OR', { by: ['age'], having: { OR: null } }, /'OR' expects filter objects/],
    ])('rejects a %s with a 400', (_name, raw, message) => {
        expect(() => build(raw)).toThrow(message);
        expect(() => build(raw)).toThrow(expect.objectContaining({ status: 400 }));
    });

    it('takes directions in any case and the long sort form', () => {
        expect(build({ orderBy: [{ age: 'DESC' }, { email: { sort: 'Desc', nulls: 'last' } }] }).orderBy)
            .toEqual([{ age: 'desc' }, { email: { sort: 'desc', nulls: 'last' } }]);
    });

    it('applies the keys of one sort object in order', () => {
        expect(build({ orderBy: [{ age: 'desc', id: 'asc' }] }).orderBy).toEqual([{ age: 'desc' }, { id: 'asc' }]);
    });

    it('orders a paged group-by by its fields', () => {
        expect(build({ by: ['age', 'active'], take: 5 }).orderBy).toEqual([{ age: 'asc' }, { active: 'asc' }]);
        expect(build({ by: ['metadata', 'age'], skip: 1 }).orderBy).toEqual([{ age: 'asc' }]);
        expect(build({ by: ['age'] }).orderBy).toBeUndefined();
        expect(build({ by: ['age'], take: 5, orderBy: [{ age: 'desc' }] }).orderBy).toEqual([{ age: 'desc' }]);
    });

    it('keeps valid values working', () => {
        expect(build({
            skip: 0,
            take: -5,
            orderBy: [{ age: 'desc' }],
            select: { id: true, email: 'true' },
            distinct: 'age, email',
            count: false,
            sum: ['age'],
            cursor: '3',
        })).toEqual({
            skip: 0,
            take: -5,
            orderBy: [{ age: 'desc' }],
            select: { id: true, email: true },
            distinct: ['age', 'email'],
            cursor: { id: 3 },
            _sum: { age: true },
        });
        expect(build({ limit: 1e30 }).take).toBe(100);
        expect(build({ include: { enrolments: 'true' } }).include).toEqual({ enrolments: true });
    });
});

describe('failed reads', () => {
    it.each([
        ['a rejected query', { name: 'PrismaClientValidationError' }],
        ['an input error', { name: 'PrismaClientKnownRequestError', code: 'P2019' }],
    ])('answers 400 without Prisma text to %s', (_name, shape) => {
        const error = Object.assign(new Error('Argument `age` of model User'), shape);
        const failure = InputGuard.readFailure(error) as Error & { status: number };

        expect(failure.status).toBe(400);
        expect(failure.message).toBe('Invalid query: a value or operation does not fit the data');
        expect(JSON.stringify(failure)).not.toContain('User');
        expect(failure.cause).toBe(error);
    });

    it.each([
        Object.assign(new Error('timeout'), { name: 'PrismaClientKnownRequestError', code: 'P2024' }),
        Object.assign(new Error('unreachable'), { name: 'PrismaClientInitializationError' }),
        new Error('boom'),
    ])('leaves a real failure as it is (%s)', error => {
        expect(InputGuard.readFailure(error)).toBe(error);
    });
});
