import { execFileSync } from 'child_process';
import path from 'path';

const ROOT = path.resolve(__dirname, '../../');

const HIDE_EXPRESS = `
const Module = require('module');
const resolve = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
    if (request === 'express' || request.startsWith('express/')) {
        throw Object.assign(new Error("Cannot find module 'express'"), { code: 'MODULE_NOT_FOUND' });
    }
    return resolve.call(this, request, ...rest);
};
Module.register('data:text/javascript,' + encodeURIComponent(\`
export async function resolve(specifier, context, next) {
    if (specifier === 'express' || specifier.startsWith('express/')) {
        throw new Error("Cannot find module 'express'");
    }
    return next(specifier, context);
}\`));
`;

const WITHOUT_EXPRESS = `
(async () => {
    await import('express').then(() => { throw new Error('express is resolvable'); }, () => {});
    const { createAutoRead } = await load();
    const delegate = { findMany: async () => [{ id: 1 }], count: async () => 1 };
    const endpoint = () => createAutoRead({ model: 'User', delegate, methods: ['GET', 'POST'] });

    let fastify;
    endpoint().applyToFastify({ route: options => { fastify = options.handler; } });
    const reply = { code(status) { this.status = status; return this; }, type() { return this; }, send() {} };
    await fastify({ method: 'GET', url: '/users?sort=id', headers: {} }, reply);

    let hono;
    endpoint().applyToHono({ on: (_methods, _path, handler) => { hono = handler; } });
    const answer = await hono({
        req: { url: 'http://host/users', method: 'GET' },
        json: (_body, status) => ({ status }),
    });

    console.log(reply.status, answer.status);
})().catch(err => { console.error(err); process.exit(1); });
`;

const WITH_EXPRESS = `
(async () => {
    const { createAutoRead } = await load();
    const express = require('express');
    const delegate = { findMany: async args => [args.where], count: async () => 1 };
    const router = createAutoRead({
        model: 'User', delegate, methods: ['POST'], output: 'plain', legacy: false,
    }).applyTo(express.Router());
    const server = express().use('/users', router).listen(0, async () => {
        const response = await fetch('http://127.0.0.1:' + server.address().port + '/users', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ where: { age: 30 } }),
        });
        console.log(response.status, JSON.stringify((await response.json()).data));
        server.close();
    });
})().catch(err => { console.error(err); process.exit(1); });
`;

const FORMATS = [
    ['CJS', `const load = async () => require('./dist/index.js');`],
    ['ESM', `const load = () => import('./dist/index.mjs');`],
];

const run = (script: string): string =>
    execFileSync(process.execPath, ['-e', script], { cwd: ROOT, encoding: 'utf8' }).trim();

describe.each(FORMATS)('[E2E] Express as an optional peer (%s build)', (_format, load) => {
    it('serves Fastify and Hono when express cannot be resolved', () => {
        expect(run(HIDE_EXPRESS + load + WITHOUT_EXPRESS)).toBe('200 200');
    });

    it('loads the JSON parser for the Express binding', () => {
        expect(run(load + WITH_EXPRESS)).toBe('200 [{"age":30}]');
    });
});
