import { setupPrismaMock } from '../helpers/mock-dmmf';

jest.mock('@prisma/client', () => setupPrismaMock());

import express, { Router } from 'express';
import request from 'supertest';
import { createAutoRead } from '../../src/auto-read';
import AutoReadMiddleware from '../../src/legacy/auto-read.middleware';
import FilterMiddleware from '../../src/legacy/filter.middleware';
import type { AutoReadOptions } from '../../src/types/options';

function buildApp(config: Partial<AutoReadOptions> = {}) {
    const calls: unknown[] = [];
    const record = async (args: unknown) => { calls.push(args); return []; };
    const app = express();
    const router = Router();
    createAutoRead({
        model: 'User',
        delegate: { findMany: record, count: async () => 0, aggregate: record, groupBy: record },
        methods: ['GET', 'QUERY', 'POST'],
        routes: ['list', 'aggregate', 'groupBy'],
        legacy: false,
        ...config,
    }).applyTo(router);
    app.use('/users', router);
    app.use((err: any, _req: any, res: any, _next: any) =>
        res.status(err.status ?? 500).json({ error: err.message }),
    );
    return { app, calls };
}

describe('[Integration] malformed input', () => {
    it.each([
        ['/users', { skip: -1 }],
        ['/users', { skip: 'a' }],
        ['/users', [{ age: 1 }]],
        ['/users', { where: 'age' }],
        ['/users', { search: ['a'] }],
        ['/users/group-by', { by: ['age'], having: 'x' }],
        ['/users/aggregate', { _count: 5 }],
        ['/users', { limit: -1 }],
        ['/users', { skip: '-1' }],
        ['/users', { orderBy: {} }],
        ['/users', { orderBy: 'age' }],
        ['/users', { distinct: [1] }],
        ['/users', { select: 'id' }],
        ['/users', { include: 'enrolments' }],
        ['/users/aggregate', { sum: [1] }],
        ['/users/aggregate', { count: [null] }],
        ['/users/group-by', {}],
        ['/users/group-by', { by: [] }],
    ])('answers 400 to a JSON body on %s: %j', async (path, body) => {
        const { app, calls } = buildApp();

        await request(app).post(path).send(body).expect(400);
        expect(calls).toHaveLength(0);
    });

    it.each([
        ['brackets', 'page=abc'],
        ['brackets', 'limit=10.5'],
        ['brackets', 'filter[]=a'],
        ['brackets', 'search=a&search=b'],
        ['RSQL', 'filter=age=gt=1&search[a]=1'],
        ['OData', '$filter=age gt 1&$filter=age lt 9'],
        ['OData', '$select=id&$filter=a&$filter=b'],
        ['OData', '$filter=age gt 1&$top=abc'],
        ['brackets', 'cursor[id][gt]=1'],
        ['RSQL', 'filter=age=gt=1&page=99999999999999999999'],
        ['OData', '$filter=age gt 1&$skip=-1'],
        ['OData', '$orderby=age sideways'],
        ['OData', '$orderby=age desc extra'],
    ])('answers 400 to the %s query %s', async (_format, query) => {
        const { app, calls } = buildApp();

        await request(app).get(`/users?${query}`).expect(400);
        expect(calls).toHaveLength(0);
    });

    it.each([
        [{ limit: '5', page: '2' }, { take: 5, skip: 5 }],
        [{ take: '5', skip: '3' }, { take: 5, skip: 3 }],
        [{ orderBy: { age: 'DESC' } }, { orderBy: [{ age: 'desc' }] }],
        [{ orderBy: { age: { sort: 'asc', nulls: 'first' } } }, { orderBy: [{ age: { sort: 'asc', nulls: 'first' } }] }],
        [{ where: null, search: null, having: null, count: null }, { take: 10 }],
    ])('applies the clear intent of the body %j', async (body, args) => {
        const { app, calls } = buildApp();

        await request(app).post('/users').send(body).expect(200);
        expect(calls[0]).toMatchObject(args);
    });

    it.each(['fields=', '$select=', 'fields=,'])('reads an empty selection as none (%s)', async query => {
        const { app, calls } = buildApp();

        await request(app).get(`/users?${query}`).expect(200);
        expect(calls[0]).not.toHaveProperty('select');
    });

    it('keeps OData directions case-insensitive', async () => {
        const { app, calls } = buildApp();

        await request(app).get('/users?$orderby=age DESC,id').expect(200);
        expect(calls[0]).toMatchObject({ orderBy: [{ age: 'desc' }, { id: 'asc' }] });
    });

    it.each([
        'order=sideways',
        'page=abc',
        'limit=abc',
        'search=a&search=b',
        'search[a]=b',
        'or=abc',
        'and=abc',
        'order[]=asc',
        'sort=age&sort=id',
        'sort[age]=asc',
        'page=99999999999999999999',
        'sort=enrolments&order[_count]=sideways',
    ])('answers 400 to the 0.x query %s', async query => {
        const { app, calls } = buildApp({ legacy: true });

        await request(app).get(`/users?${query}`).expect(400);
        expect(calls).toHaveLength(0);
    });

    it.each(['sort=age&order=desc', 'order=DESC', 'sort=enrolments&order[_count]=desc', 'order=', 'page=&limit=&or='])(
        'keeps the 0.x query %s working',
        async query => {
            await request(buildApp({ legacy: true }).app).get(`/users?${query}`).expect(200);
        },
    );
});

describe('[Integration] JSON columns with hidden keys', () => {
    const security = { hidden: ['metadata.secret'] };

    it.each([
        ['distinct', '/users', { distinct: ['metadata'] }, 'distinct=metadata'],
        ['group by', '/users/group-by', { by: ['metadata'] }, 'by=metadata'],
    ])('are refused in %s from JSON and from the query string', async (clause, path, body, query) => {
        const { app, calls } = buildApp({ security });

        for (const res of [await request(app).post(path).send(body), await request(app).get(`${path}?${query}`)]) {
            expect(res.status).toBe(400);
            expect(res.body.error).toBe(`Cannot use 'metadata' in ${clause}`);
        }
        expect(calls).toHaveLength(0);
    });
});

describe('[Integration] reads Prisma refuses', () => {
    const refusal = Object.assign(new Error('Invalid value for `age` of model User'), {
        name: 'PrismaClientValidationError',
    });
    const failing = (error: Error) => {
        const reject = async () => { throw error; };
        return { findMany: reject, count: reject, aggregate: reject, groupBy: reject };
    };

    it.each(['/users', '/users/aggregate', '/users/group-by?by=age'])('answers a generic 400 on %s', async path => {
        const { app } = buildApp({ delegate: failing(refusal) });

        const res = await request(app).get(path).expect(400);
        expect(res.body.error).toBe('Invalid query: a value or operation does not fit the data');
    });

    it('keeps a connection failure a 500', async () => {
        const { app } = buildApp({ delegate: failing(new Error('connection refused')) });

        await request(app).get('/users').expect(500);
    });
});

describe('[Integration] 0.x middlewares mounted directly', () => {
    function mount(findByFilter: () => Promise<{ data: unknown[]; total: number }>) {
        const app = express();
        app.set('query parser', 'extended');
        const router = Router();
        router.use(FilterMiddleware.processQueryFilters('User'));
        AutoReadMiddleware.applyToRouter(router, { modelName: 'User', findByFilter });
        app.use('/users', router);
        app.use((err: any, _req: any, res: any, _next: any) =>
            res.status(err.status ?? 500).json({ error: err.message }),
        );
        return app;
    }
    const empty = async () => ({ data: [], total: 0 });

    it.each([
        'page=abc', 'limit=-1', 'sort=age&sort=id', 'order=up', 'search=a&search=b', 'or=abc',
        'page=99999999999999999999',
    ])('answers 400 to %s', async query => {
        await request(mount(empty)).get(`/users?${query}`).expect(400);
    });

    it('keeps a valid query working', async () => {
        await request(mount(empty)).get('/users?page=2&limit=5&sort=age&order=DESC&search=a').expect(200);
    });

    it('answers a generic 400 when Prisma refuses the query', async () => {
        const app = mount(async () => {
            throw Object.assign(new Error('model User'), { name: 'PrismaClientValidationError' });
        });

        const res = await request(app).get('/users').expect(400);
        expect(res.body.error).not.toContain('User');
    });
});
