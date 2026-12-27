import { setupPrismaMock } from '../helpers/mock-dmmf';

jest.mock('@prisma/client', () => setupPrismaMock());

import express, { Router } from 'express';
import request from 'supertest';
import { createAutoRead } from '../../src/auto-read';
import { AutoReadOptions } from '../../src/types/options';

function buildApp(config: Partial<AutoReadOptions> = {}, groups: unknown[] = []) {
    const captured: { list?: any; group?: any } = {};
    const delegate = {
        findMany: async (args: any) => { captured.list = args; return []; },
        count: async () => 0,
        aggregate: async () => ({}),
        groupBy: async (args: any) => { captured.group = args; return groups; },
    };

    const app = express();
    const router = Router();
    createAutoRead({
        model: 'User',
        delegate,
        output: 'plain',
        methods: ['GET', 'QUERY', 'POST'],
        routes: ['list', 'groupBy'],
        ...config,
    }).applyTo(router);
    app.use('/users', router);
    app.use((err: any, _req: any, res: any, _next: any) =>
        res.status(err.status ?? 500).json({ error: err.message }),
    );

    return { app, captured };
}

describe('[Integration] having', () => {
    const security = { hidden: ['email'], fields: ['id', 'age', 'active'] };

    it.each([
        ['hidden', 'email', /Unknown field 'email'/],
        ['disallowed', 'firstName', /Cannot filter by field 'firstName'/],
    ])('rejects a %s field from JSON and from the query string', async (_name, field, message) => {
        const { app, captured } = buildApp({ legacy: false, security });

        const body = await request(app).post('/users/group-by')
            .send({ by: ['active'], having: { NOT: { [field]: { _count: { gt: 0 } } } } });
        const query = await request(app)
            .get(`/users/group-by?by=active&having[OR][0][${field}][_min][startsWith]=a`);

        for (const res of [body, query]) {
            expect(res.status).toBe(400);
            expect(res.body.error).toMatch(message);
        }
        expect(captured.group).toBeUndefined();
    });

    it('keeps a valid having working from JSON and from the query string', async () => {
        const { app, captured } = buildApp({ legacy: false, security });
        const expected = { age: { _avg: { gt: 30 } } };

        await request(app).post('/users/group-by').send({ by: ['active'], having: expected }).expect(200);
        expect(captured.group.having).toEqual(expected);

        captured.group = undefined;
        await request(app).get('/users/group-by?by=active&having[age][_avg][gt]=30').expect(200);
        expect(captured.group.having).toEqual(expected);
    });
});

describe('[Integration] limit and take', () => {
    it.each([
        ['modern GET', false],
        ['legacy GET', true],
    ])('rejects a negative limit (%s)', async (_name, legacy) => {
        const { app, captured } = buildApp({ legacy });
        const res = await request(app).get('/users?limit=-1000');

        expect(res.status).toBe(400);
        expect(res.body.error).toMatch(/'limit' must not be negative/);
        expect(captured.list).toBeUndefined();
    });

    it('rejects a negative limit in a JSON body', async () => {
        const { app } = buildApp();
        const res = await request(app).post('/users').send({ limit: -1000 });

        expect(res.status).toBe(400);
        expect(res.body.error).toMatch(/'limit' must not be negative/);
    });

    it('caps take in a JSON body for lists and group-by', async () => {
        const { app, captured } = buildApp({ defaults: { maxLimit: 20 } });

        await request(app).post('/users').send({ take: 5000 }).expect(200);
        expect(captured.list.take).toBe(20);

        await request(app).post('/users').send({ take: -5000, page: 2 }).expect(200);
        expect(captured.list).toMatchObject({ take: -20, skip: 20 });

        await request(app).post('/users/group-by').send({ by: ['active'], take: -5000 }).expect(200);
        expect(captured.group.take).toBe(-20);
    });

    it('applies the configured maxLimit to the legacy path', async () => {
        const { app, captured } = buildApp({ legacy: true, defaults: { maxLimit: 20 } });

        await request(app).get('/users?limit=5000').expect(200);
        expect(captured.list.take).toBe(20);
    });
});

describe('[Integration] group-by rows', () => {
    it('strips hidden JSON keys', async () => {
        const { app } = buildApp(
            { security: { hidden: ['metadata.secret'] } },
            [{ metadata: { secret: 'x', theme: 'dark' }, _count: 1 }],
        );
        const res = await request(app).post('/users/group-by').send({ by: ['metadata'] });

        expect(res.body.data).toEqual([{ metadata: { theme: 'dark' }, _count: 1 }]);
    });
});

describe('[Integration] legacy path disclosure', () => {
    const config = { legacy: true, security: { hidden: ['email'] } };
    const get = (query: string, overrides: Partial<AutoReadOptions> = config) =>
        request(buildApp(overrides).app).get(`/users?${query}`);

    it.each([
        ['filter', (name: string) => `${name}=x`],
        ['operator object', (name: string) => `${name}[contains]=x`],
        ['string operator', (name: string) => `${name}[LIKE]=x`],
        ['OR group', (name: string) => `or[g][${name}]=x`],
        ['nested object', (name: string) => `${name}[foo]=x`],
        ['sort', (name: string) => `sort=${name}`],
        ['include', (name: string) => `include=${name}`],
    ])('answers a hidden and a missing name alike (%s)', async (_name, query) => {
        const concealed = await get(query('email'));
        const missing = await get(query('zzz'));

        expect(concealed.status).toBe(400);
        expect(missing.status).toBe(400);
        expect(concealed.body.error).toBe("Unknown field 'email' on User");
        expect(missing.body.error).toBe("Unknown field 'zzz' on User");
    });

    it('rejects a relation count over a hidden relation', async () => {
        const res = await get('include=_count', { legacy: true, security: { hidden: ['enrolments'] } });
        expect(res.status).toBe(400);
    });

    it('rejects ordering through a disallowed relation', async () => {
        const res = await get('sort=enrolments&order[_count]=desc', {
            legacy: true,
            security: { relations: [] },
        });
        expect(res.status).toBe(400);
        expect(res.body.error).toMatch(/Cannot traverse relation 'enrolments'/);
    });
});
