import { Route, RouteExecutionContext, RouteResult } from './route';
import { Serializer } from '../output/serializer';
import { FieldMask } from '../core/mask';
import { NotImplementedError } from '../errors';
import type { QuerySpec } from '../types/query';
import type { RouteName } from '../types/options';

/** `findMany` + `count`, rendered through the negotiated output format. */
export class ListRoute extends Route {
    readonly name: RouteName = 'list';

    async execute(spec: QuerySpec, ctx: RouteExecutionContext): Promise<RouteResult> {
        const adapter = ctx.output.get(ctx.outputFormat);
        if (!adapter) throw new NotImplementedError(`output format '${ctx.outputFormat}'`);

        const cursorField = ListRoute.cursorField(spec, ctx);
        // The next cursor needs the id even when the client did not select it.
        const added = cursorField && spec.select && !spec.select[cursorField] ? cursorField : undefined;
        const result = await ctx.executor.list(
            added ? { ...spec, select: { ...spec.select, [added]: true } } : spec,
        );
        // Redact before formatting, so a hidden column cannot slip through `include`, a wildcard
        // or an embedded document, whichever way the row was fetched.
        const data = result.data.map(item => {
            const row = FieldMask.apply(Serializer.sanitize(item), ctx.hidden);
            return added ? ListRoute.without(row, added) : row;
        });

        const body = adapter.format(
            { data, total: result.total },
            {
                page: ctx.page,
                limit: ctx.limit,
                total: result.total,
                baseUrl: ctx.baseUrl,
                query: ctx.query,
                resource: ctx.resource,
                keywords: ctx.keywords,
                cursorMode: spec.cursor !== undefined,
                nextCursor: ListRoute.nextCursor(spec, result.data, cursorField),
            },
        );

        return { body, contentType: adapter.contentType };
    }

    /** The id that feeds the next cursor: only in cursor mode, never when hidden. */
    private static cursorField(spec: QuerySpec, ctx: RouteExecutionContext): string | undefined {
        if (spec.cursor === undefined || !ctx.idField) return undefined;
        return FieldMask.hides(ctx.hidden, ctx.idField) ? undefined : ctx.idField;
    }

    /** A copy of `row` without `field`. */
    private static without(row: any, field: string): any {
        const { [field]: _omitted, ...rest } = row;
        return rest;
    }

    /** The id of the last row, read before masking, while a full page came back. */
    private static nextCursor(
        spec: QuerySpec,
        rows: any[],
        cursorField?: string,
    ): string | number | undefined {
        if (!cursorField || rows.length === 0) return undefined;
        const take = spec.take ?? rows.length;
        return rows.length >= take ? Serializer.sanitize(rows[rows.length - 1]?.[cursorField]) : undefined;
    }
}
