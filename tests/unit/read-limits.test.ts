import { setupPrismaMock } from '../helpers/mock-dmmf';

jest.mock('@prisma/client', () => setupPrismaMock());

import { QueryBuilder } from '../../src/core/query-builder';
import { SpecGuard } from '../../src/core/spec-guard';
import { FieldMask } from '../../src/core/mask';
import { DmmfRegistry, ModelMeta } from '../../src/core/dmmf/registry';
import { BuildContext, RawSpec, ResolvedSecurity } from '../../src/types/query';

let user: ModelMeta;
let enrolment: ModelMeta;
let schedule: ModelMeta;

beforeAll(() => {
    DmmfRegistry.clear();
    user = DmmfRegistry.model('user');
    enrolment = DmmfRegistry.model('userEnrolment');
    schedule = DmmfRegistry.model('courseSchedule');
});

function security(overrides: Partial<ResolvedSecurity> = {}): ResolvedSecurity {
    return { fields: '*', relations: '*', maxDepth: 12, ...overrides };
}

const hidden = (...paths: string[]) => security({ hidden: FieldMask.compile(paths) });
const allowed = (...fields: string[]) => security({ fields: new Set(fields) });

function ctx(policy: ResolvedSecurity = security()): BuildContext {
    return {
        defaults: { limit: 10, maxLimit: 100, sort: 'id', order: 'asc' },
        searchable: [],
        security: policy,
    };
}

const build = (raw: RawSpec, policy?: ResolvedSecurity, model: ModelMeta = user) =>
    QueryBuilder.build(raw, model, ctx(policy));

const errorOf = (fn: () => unknown): string => {
    try {
        fn();
    } catch (err) {
        return (err as Error).message;
    }
    return '';
};

const AGGREGATES = ['_count', '_sum', '_avg', '_min', '_max'];

const probes = (field: string): Array<[string, Record<string, unknown>]> => [
    ['top level', { [field]: { equals: 1 } }],
    ['direct value', { [field]: 1 }],
    ['AND', { AND: [{ [field]: 1 }] }],
    ['single-clause AND', { AND: { [field]: 1 } }],
    ['OR', { OR: [{ [field]: 1 }] }],
    ['indexed OR', { OR: { 0: { [field]: 1 } } }],
    ['NOT', { NOT: { [field]: 1 } }],
    ['nested logic', { AND: [{ OR: [{ NOT: { [field]: 1 } }] }] }],
    ['field-level not', { [field]: { not: { gt: 1 } } }],
    ...AGGREGATES.map((key): [string, Record<string, unknown>] => [key, { [field]: { [key]: { gt: 1 } } }]),
];

describe('having – access control', () => {
    it.each(probes('age'))('treats a hidden field like a missing one (%s)', (_name, having) => {
        const policy = hidden('age');
        const message = errorOf(() => build({ by: 'active', having }, policy));
        const missing = JSON.parse(JSON.stringify(having).replace(/"age"/g, '"zzz"'));

        expect(message).toMatch(/Unknown field 'age' on User/);
        expect(errorOf(() => build({ by: 'active', having: missing }, policy)))
            .toBe(message.replace("'age'", "'zzz'"));
    });

    it.each(probes('age'))('enforces the fields allow-list (%s)', (_name, having) => {
        expect(() => build({ by: 'active', having }, allowed('id', 'active')))
            .toThrow(/Cannot filter by field 'age' \(not allowed\)/);
    });

    it('rejects relations, unknown operators and unknown aggregation keys', () => {
        expect(() => build({ having: { enrolments: { some: {} } } })).toThrow(/Unknown field 'enrolments'/);
        expect(() => build({ having: { age: { weird: 1 } } })).toThrow(/Unknown operator 'weird'/);
        expect(() => build({ having: { age: { _median: { gt: 1 } } } })).toThrow(/Unknown operator '_median'/);
        expect(() => build({ having: { age: { _avg: { _max: 1 } } } })).toThrow(/Unknown operator '_max'/);
        expect(() => build({ having: [] as never })).toThrow(/Having must be an object/);
    });

    it('rejects operands of the wrong shape', () => {
        expect(() => build({ having: { age: { _avg: { gt: 'abc' } } } })).toThrow(/expects a number/);
        expect(() => build({ having: { firstName: { _count: { contains: 'a' } } } })).toThrow(/expects a number/);
        expect(() => build({ having: { firstName: { equals: { _ref: 'email' } } } })).toThrow(/Invalid having value/);
    });

    it('applies maxDepth to logical and field-level nesting', () => {
        const policy = security({ maxDepth: 2 });
        expect(() => build({ having: { AND: [{ AND: [{ AND: [{ age: 1 }] }] }] } }, policy)).toThrow(/too deep/);
        expect(() => build({ having: { age: { not: { not: { not: { gt: 1 } } } } } }, policy)).toThrow(/too deep/);
    });

    it('coerces a valid having by aggregate and field type', () => {
        const spec = build({
            by: 'active',
            having: {
                AND: [{ age: { _avg: { gt: '30.5' }, _max: { lte: '60' } } }],
                NOT: [{ firstName: { _count: { gt: '1' } } }],
                OR: { 0: { age: { in: '1,2' } }, 1: { lastName: { contains: '12' } } },
                age: { not: { _sum: { gte: '10' }, not: '3' } },
                active: 'true',
            },
        });

        expect(spec.having).toEqual({
            AND: [{ age: { _avg: { gt: 30.5 }, _max: { lte: 60 } } }],
            NOT: [{ firstName: { _count: { gt: 1 } } }],
            OR: [{ age: { in: [1, 2] } }, { lastName: { contains: '12' } }],
            age: { not: { _sum: { gte: 10 }, not: 3 } },
            active: true,
        });
    });
});

describe('limit and take', () => {
    it('rejects a negative limit, grouped or not', () => {
        expect(() => build({ limit: -1 })).toThrow(/'limit' must not be negative/);
        expect(() => build({ limit: -1, by: 'active' })).toThrow(/'limit' must not be negative/);
        expect(() => build({ limit: -1, take: 5 })).toThrow(/'limit' must not be negative/);
    });

    it('keeps limit 0', () => {
        expect(build({ limit: 0 })).toMatchObject({ take: 0, skip: 0 });
    });

    it('caps take and keeps its sign', () => {
        expect(build({ take: 1000 }).take).toBe(100);
        expect(build({ take: -1000 }).take).toBe(-100);
        expect(build({ take: -5 }).take).toBe(-5);
        expect(build({ take: 1000, by: 'active' }).take).toBe(100);
        expect(build({ take: -1000, by: 'active' }).take).toBe(-100);
    });

    it('computes skip from the absolute page size', () => {
        expect(build({ take: -20, page: 3 }).skip).toBe(40);
        expect(build({ take: -20, page: 3, by: 'active' }).skip).toBe(40);
        expect(build({ take: -1000, page: 2 }).skip).toBe(100);
    });
});

describe('cursor – access control', () => {
    it.each([
        ['hidden field', { id: 1, age: 30 }],
        ['hidden field with a filter', { id: 1, age: { gt: 30 } }],
        ['logical operator', { id: 1, NOT: { age: 30 } }],
        ['compound member', { id_age: { id: 1, age: 30 } }],
    ])('rejects a %s', (_name, cursor) => {
        expect(() => build({ cursor }, hidden('age'))).toThrow(/Unknown field/);
    });

    it('enforces the allow-list and accepts readable fields', () => {
        expect(() => build({ cursor: { id: 1, age: 30 } }, allowed('id'))).toThrow(/Cannot paginate by field 'age'/);
        expect(() => build({ cursor: { id: { gt: 1 } } }, allowed('id'))).toThrow(/Invalid cursor/);
        expect(build({ cursor: { id: '4' } }, allowed('id')).cursor).toEqual({ id: 4 });
    });
});

describe('JSON and composite values with hidden keys', () => {
    it.each([
        ['a hidden path', { path: ['secret'], equals: 1 }],
        ['a string path', { path: '$.secret', equals: 1 }],
        ['no path', { equals: { secret: 1 } }],
    ])('rejects %s', (_name, condition) => {
        expect(() => build({ where: { metadata: condition } }, hidden('metadata.secret'))).toThrow(/needs a 'path'/);
    });

    it('keeps other JSON paths', () => {
        const where = { metadata: { path: ['theme'], equals: 'dark' } };
        expect(build({ where }, hidden('metadata.secret')).where).toEqual(where);
    });

    it('rejects whole-document equality over unreadable keys', () => {
        const where = { program: { equals: { name: 'P' } } };
        expect(() => build({ where }, hidden('program.uuid'), schedule)).toThrow(/Whole-document equality/);
        expect(() => build({ where }, allowed('program', 'name'), schedule)).toThrow(/Whole-document equality/);
        expect(build({ where }, undefined, schedule).where).toEqual(where);
    });
});

describe('SpecGuard – legacy specs', () => {
    it('checks ordering through a relation', () => {
        const spec = { orderBy: [{ user: { email: 'asc' } }] as never };
        expect(() => SpecGuard.check(spec, enrolment, hidden('user.email'))).toThrow(/Unknown field 'email'/);
        expect(() => SpecGuard.check(spec, enrolment, security({ relations: new Set() })))
            .toThrow(/Cannot traverse relation 'user'/);
    });

    it('rejects query arguments inside an include', () => {
        const include = { enrolments: { include: { user: { where: { active: true } } } } };
        expect(() => SpecGuard.check({ include }, user, hidden('email'))).toThrow(/Invalid include/);
    });

    it('allows _count only when every relation is readable', () => {
        expect(() => SpecGuard.check({ include: { _count: true } }, user, hidden('enrolments')))
            .toThrow(/Unknown field '_count'/);
        expect(() => SpecGuard.check({ include: { _count: true } }, user, hidden('email'))).not.toThrow();
    });
});
