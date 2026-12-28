import { Route, RouteExecutionContext, RouteResult } from './route';
import { Serializer } from '../output/serializer';
import { FieldMask } from '../core/mask';
import { BadRequest } from '../errors';
import type { QuerySpec } from '../types/query';
import type { RouteName } from '../types/options';

/** `groupBy` with aggregations and an optional `having`. */
export class GroupByRoute extends Route {
    readonly name: RouteName = 'groupBy';

    async execute(spec: QuerySpec, ctx: RouteExecutionContext): Promise<RouteResult> {
        if (!spec.by?.length) throw new BadRequest({ message: `'by' must name at least one field` });
        const rows: unknown[] = Serializer.sanitize(await ctx.executor.groupBy(spec));
        return { body: { data: rows.map(row => FieldMask.apply(row, ctx.hidden)) } };
    }
}
