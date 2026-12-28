import { QueryBuilder } from '../core/query-builder';
import { InputGuard } from '../core/input-guard';
import { BadRequest } from '../errors';
import type { InputAdapter, AdapterContext } from '../types/adapters';
import type { RequestInput, RawSpec, QuerySpec } from '../types/query';

/**
 * Body adapter for the `QUERY` HTTP method (and the `POST` fallback). The body is
 * the query in Prisma-native shape and goes through the same validation and
 * coercion as the query-string dialects:
 *
 * ```jsonc
 * { "where": { "age": { "gte": 30 } }, "orderBy": [{ "createdAt": "desc" }],
 *   "select": { "id": true }, "page": 1, "limit": 20 }
 * ```
 */
export class JsonBodyAdapter implements InputAdapter {
    readonly name = 'json';

    supports(input: RequestInput): boolean {
        return (
            (input.method === 'QUERY' || input.method === 'POST') &&
            input.body != null &&
            typeof input.body === 'object'
        );
    }

    parse(input: RequestInput, ctx: AdapterContext): QuerySpec {
        const body = input.body ?? {};
        const raw: RawSpec = {};

        if (Array.isArray(body) && body.length > 0) {
            throw new BadRequest({ message: 'The query body must be an object' });
        }

        raw.where = body.where ?? undefined;

        const orderBy = body.orderBy ?? undefined;
        if (orderBy !== undefined) raw.orderBy = Array.isArray(orderBy) ? orderBy : [orderBy];

        raw.select = body.select ?? undefined;
        raw.include = body.include ?? undefined;
        raw.page = JsonBodyAdapter.number(body.page);
        raw.limit = JsonBodyAdapter.number(body.limit);
        raw.skip = JsonBodyAdapter.number(body.skip);
        raw.take = JsonBodyAdapter.number(body.take);
        raw.search = body.search ?? undefined;

        if (body.distinct) raw.distinct = body.distinct;
        if (body.cursor !== undefined) raw.cursor = body.cursor;
        if (body.by) raw.by = body.by;
        raw.having = body.having ?? undefined;

        // Aggregations: friendly (`sum: ['age']`) or Prisma-native (`_sum: { age: true }`).
        raw.sum = JsonBodyAdapter.aggregationList(body.sum, body._sum);
        raw.avg = JsonBodyAdapter.aggregationList(body.avg, body._avg);
        raw.min = JsonBodyAdapter.aggregationList(body.min, body._min);
        raw.max = JsonBodyAdapter.aggregationList(body.max, body._max);
        const count = body.count ?? body._count ?? undefined;
        raw.count = body.count == null && InputGuard.isPlainObject(count) ? Object.keys(count) : count;

        return QueryBuilder.build(raw, ctx.model as any, ctx.build);
    }

    /** Whole-number text means its number; the builder judges everything else. */
    private static number(value: any): any {
        if (value === null) return undefined;
        return typeof value === 'string' && /^\s*[+-]?\d+\s*$/.test(value) ? Number(value) : value;
    }

    private static aggregationList(friendly: any, native: any): string[] | undefined {
        if (friendly) return Array.isArray(friendly) ? friendly : [friendly];
        if (native && typeof native === 'object') return Object.keys(native);
        return undefined;
    }
}
