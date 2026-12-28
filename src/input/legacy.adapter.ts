import type { RequestHandler, Router } from 'express';
import FilterMiddleware from '../legacy/filter.middleware';
import AutoReadMiddleware from '../legacy/auto-read.middleware';
import { SpecGuard } from '../core/spec-guard';
import { OperatorRegistry } from '../core/operators';
import { BadRequest } from '../errors';
import type { InputAdapter, AdapterContext } from '../types/adapters';
import type { RequestInput, QuerySpec } from '../types/query';

export interface LegacyAdapterOptions {
    /** Prisma model name, as accepted by the legacy `FilterMiddleware`. */
    modelName: string;
    /** Fields scanned by the legacy `?search=`. */
    searchableFields?: string[];
}

/**
 * Backward-compatibility adapter: understands the **original** GET query syntax
 * (`field[LIKE]=…`, `relation[field]=…`, `or[g][…]`, `field[jsonKey]=…`, `search=…`).
 *
 * Rather than re-implement any of it, it drives the **frozen** legacy middleware
 * pipeline and captures the exact Prisma args it builds, so behaviour can never
 * drift from the original engine. The steps run without an Express router, so
 * Express does not have to be installed.
 *
 * The captured args are then run through {@link SpecGuard}, because the frozen
 * pipeline knows nothing about `security`: without that pass, allow-lists and
 * hidden fields would apply to every dialect *except* this one.
 */
export class LegacyAdapter implements InputAdapter {
    readonly name = 'legacy';

    /** Legacy parameters that are not filters. */
    private static readonly CONTROL_PARAMS: ReadonlySet<string> = new Set([
        'page', 'limit', 'sort', 'order', 'include', 'search', 'or', 'and',
    ]);

    constructor(private readonly options: LegacyAdapterOptions) {}

    supports(input: RequestInput): boolean {
        return input.method === 'GET';
    }

    parse(input: RequestInput, ctx?: AdapterContext): Promise<QuerySpec> {
        return new Promise<QuerySpec>((resolve, reject) => {
            let captured: QuerySpec = {};

            const guarded = (spec: QuerySpec): QuerySpec => {
                if (ctx?.model) SpecGuard.check(spec, ctx.model, ctx.build?.security);
                return spec;
            };

            const fail = (err: unknown) => {
                reject(ctx?.build?.security?.hidden ? LegacyAdapter.conceal(err, ctx.model.name) : err);
            };

            if (ctx?.build?.security?.hidden) {
                const unknown = LegacyAdapter.unknownObjectKey(input.query ?? {}, ctx.model);
                if (unknown) return fail(new BadRequest({ message: `Unknown field '${unknown}'` }));
            }

            const chain: RequestHandler[] = [];
            const router = {
                use: (handler: RequestHandler) => chain.push(handler),
                get: (_path: string, handler: RequestHandler) => chain.push(handler),
            } as unknown as Router;
            router.use(FilterMiddleware.processQueryFilters(this.options.modelName));
            AutoReadMiddleware.applyToRouter(router, {
                modelName: this.options.modelName,
                searchableFields: this.options.searchableFields,
                maxLimit: ctx?.build?.defaults?.maxLimit,
                findByFilter: async (args: any) => {
                    captured = {
                        where: args.where,
                        include: args.include,
                        orderBy: args.orderBy ? [args.orderBy] : undefined,
                        take: args.take,
                        skip: args.skip,
                    };
                    return { data: [], total: 0 };
                },
            });

            const request: any = {
                method: 'GET',
                url: '/',
                originalUrl: '/',
                baseUrl: '',
                path: '/',
                query: input.query ?? {},
                headers: { host: 'localhost' },
                protocol: 'http',
            };
            const response: any = {
                statusCode: 200,
                status() { return this; },
                json() {
                    try { resolve(guarded(captured)); } catch (err) { fail(err); }
                    return this;
                },
                set() { return this; },
                setHeader() { return this; },
            };

            const run = (index: number): void => {
                const handler = chain[index];
                if (!handler) {
                    try { resolve(guarded(captured)); } catch (guardErr) { fail(guardErr); }
                    return;
                }
                const next = (err?: unknown) => (err ? fail(err) : run(index + 1));
                try {
                    Promise.resolve(handler(request, response, next)).catch(fail);
                } catch (err) {
                    fail(err);
                }
            };
            run(0);
        });
    }

    /**
     * The first parameter carrying an object under a name the model does not have.
     * The legacy engine silently ignores some of these, which would tell them apart
     * from hidden names.
     */
    private static unknownObjectKey(
        query: Record<string, unknown>,
        model: AdapterContext['model'],
    ): string | undefined {
        return Object.keys(query).find(key => {
            const value = query[key];
            return value !== null && typeof value === 'object' && !Array.isArray(value)
                && !LegacyAdapter.CONTROL_PARAMS.has(key)
                && !OperatorRegistry.logical(key)
                && !model.field(key) && !model.relation(key) && !model.composite(key);
        });
    }

    /**
     * Collapse every unknown-name error into one shape. The legacy messages list
     * every field of the model, and differ between a hidden name and a missing one.
     */
    private static conceal(err: unknown, model: string): unknown {
        const message = (err as { message?: unknown } | undefined)?.message;
        if (typeof message !== 'string') return err;

        const named = /Unknown field|Invalid filter|Invalid sort field|Available (fields|relations)/.test(message)
            ? /'([^']+)'/.exec(message)
            : null;
        return named
            ? new BadRequest({ message: `Unknown field '${named[1].toLowerCase()}' on ${model}` })
            : err;
    }
}
