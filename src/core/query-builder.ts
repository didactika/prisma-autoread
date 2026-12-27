import { BadRequest } from '../errors';
import { DmmfRegistry, ModelMeta } from './dmmf/registry';
import { ValueCoercer } from './dmmf/coercer';
import { OperatorRegistry } from './operators';
import { FieldMask } from './mask';
import type { FieldMeta, RelationMeta, CompositeMeta } from '../types/dmmf';
import type {
    RawSpec,
    QuerySpec,
    BuildContext,
    SortDir,
    ResolvedSecurity,
    JsonPathSyntax,
    MaskNode,
} from '../types/query';

/** Nesting cap when no `security.maxDepth` is configured. */
const DEFAULT_MAX_DEPTH = 12;

/** Keys of `having` that aggregate a field. */
const HAVING_AGGREGATES: ReadonlySet<string> = new Set(['_count', '_sum', '_avg', '_min', '_max']);

/** Field types whose `_sum` keeps the column type. */
const NUMERIC_TYPES: ReadonlySet<string> = new Set(['Int', 'BigInt', 'Float', 'Decimal']);

/** Everything threaded through the recursive build. */
interface BuildScope {
    security: ResolvedSecurity;
    jsonPathSyntax: JsonPathSyntax;
    /** Mask that applies at the current nesting level (`security.hidden`). */
    mask?: MaskNode;
}

/**
 * Turns a {@link RawSpec} (operator aliases, raw values) into a Prisma-ready
 * {@link QuerySpec}: validates every field/relation against the DMMF and the
 * security allow-list, maps operator aliases to Prisma operators, and coerces
 * values to their column type.
 *
 * This is the single place where filtering semantics live, shared by every input
 * adapter that speaks the operator vocabulary.
 */
export class QueryBuilder {
    static build(raw: RawSpec, model: ModelMeta, ctx: BuildContext): QuerySpec {
        const security = ctx.security ?? { fields: '*', relations: '*', maxDepth: DEFAULT_MAX_DEPTH };
        const scope: BuildScope = {
            security,
            jsonPathSyntax: ctx.jsonPathSyntax ?? 'array',
            mask: security.hidden,
        };
        const spec: QuerySpec = {};

        let where = raw.where ? QueryBuilder.buildWhere(raw.where, model, scope, 0) : undefined;

        // `search` convenience → OR (contains) across configured fields.
        // Hidden fields drop out: they must not be probed, not even indirectly.
        const searchable = FieldMask.visible(ctx.searchable, scope.mask);
        if (raw.search && searchable.length > 0) {
            const or = searchable.map(field => ({ [field]: { contains: raw.search } }));
            where = where ? { AND: [where, { OR: or }] } : { OR: or };
        }
        if (where) spec.where = where;

        // group-by has its own Prisma constraints, so the list defaults are skipped.
        const grouping = !!raw.by;

        if (raw.orderBy?.length) {
            spec.orderBy = QueryBuilder.buildOrderBy(raw.orderBy, model, scope);
        } else if (!grouping) {
            const sortField = model.field(ctx.defaults.sort)?.name;
            if (sortField) spec.orderBy = [{ [sortField]: ctx.defaults.order }];
        }

        // Prisma forbids `select` and `include` together → select wins.
        if (raw.select) {
            spec.select = QueryBuilder.buildSelect(raw.select, model, scope);
        } else if (raw.include) {
            const include = QueryBuilder.buildInclude(raw.include, model, scope, 0);
            // Everything asked for may have been a composite (always returned anyway).
            if (Object.keys(include).length > 0) spec.include = include;
        }

        QueryBuilder.applyPagination(raw, spec, ctx, grouping);

        if (raw.distinct) spec.distinct = QueryBuilder.fieldList(raw.distinct, model, scope, 'distinct');
        if (raw.cursor !== undefined && raw.cursor !== '') {
            spec.cursor = QueryBuilder.buildCursor(raw.cursor, model, scope);
        }

        QueryBuilder.applyAggregations(raw, spec, model, scope);

        // `having` uses Prisma's aggregation shape (field → _sum/_avg… → op).
        if (raw.having && typeof raw.having === 'object') {
            spec.having = QueryBuilder.buildHaving(raw.having, model, scope, 0);
        }

        return spec;
    }

    // ── where ────────────────────────────────────────────────────────────────

    private static buildWhere(
        node: any,
        model: ModelMeta,
        scope: BuildScope,
        depth: number,
    ): Record<string, any> {
        if (depth > scope.security.maxDepth) throw new BadRequest({ message: 'Filter nesting too deep' });
        if (node === null || typeof node !== 'object' || Array.isArray(node)) {
            throw new BadRequest({ message: 'Filter must be an object' });
        }

        const out: Record<string, any> = {};

        for (const [key, value] of Object.entries(node)) {
            const logical = OperatorRegistry.logical(key);
            if (logical) {
                if (logical === 'NOT') {
                    out.NOT = QueryBuilder.buildWhere(value, model, scope, depth + 1);
                } else {
                    const branches = Array.isArray(value) ? value : Object.values(value as any);
                    out[logical] = branches.map((sub: any) =>
                        QueryBuilder.buildWhere(sub, model, scope, depth + 1),
                    );
                }
                continue;
            }

            // A hidden name is treated as if it did not exist at all.
            if (FieldMask.hides(scope.mask, key)) throw QueryBuilder.unknown(key, model, scope);

            const relation = model.relation(key);
            if (relation) {
                QueryBuilder.assertRelationAllowed(relation, scope.security);
                out[relation.name] = QueryBuilder.buildRelation(value, relation, scope, depth + 1);
                continue;
            }

            const composite = model.composite(key);
            if (composite) {
                QueryBuilder.assertFieldAllowed(composite.name, scope.security);
                out[composite.name] = QueryBuilder.buildComposite(value, composite, scope, depth + 1);
                continue;
            }

            const field = QueryBuilder.resolveField(model, key, scope);
            if (field.type === 'Json') {
                const condition = QueryBuilder.buildJson(value, scope.jsonPathSyntax);
                const mask = FieldMask.child(scope.mask, field.name);
                if (mask && value !== null && !FieldMask.allowsJsonPath(mask, condition.path)) {
                    throw new BadRequest({
                        message: `Filter on '${field.name}' needs a 'path' to a readable value`,
                    });
                }
                out[field.name] = condition;
            } else {
                out[field.name] = QueryBuilder.buildFieldCondition(value, field);
            }
        }

        return out;
    }

    // ── having ───────────────────────────────────────────────────────────────

    private static buildHaving(
        node: unknown,
        model: ModelMeta,
        scope: BuildScope,
        depth: number,
    ): Record<string, any> {
        if (depth > scope.security.maxDepth) throw new BadRequest({ message: 'Filter nesting too deep' });
        if (!QueryBuilder.isPlainObject(node)) {
            throw new BadRequest({ message: 'Having must be an object' });
        }

        const out: Record<string, any> = {};

        for (const [key, value] of Object.entries(node)) {
            const logical = OperatorRegistry.logical(key);
            if (logical) {
                const build = (sub: unknown) => QueryBuilder.buildHaving(sub, model, scope, depth + 1);
                // Unlike OR, Prisma also takes a single clause for AND and NOT.
                const indexed = Array.isArray(value)
                    || (QueryBuilder.isPlainObject(value) && Object.keys(value).every(k => /^\d+$/.test(k)));
                out[logical] = indexed || logical === 'OR'
                    ? Object.values(value as object).map(build)
                    : build(value);
                continue;
            }

            const field = QueryBuilder.resolveField(model, key, scope);
            if (field.type === 'Json' && FieldMask.child(scope.mask, field.name)) {
                throw new BadRequest({ message: `Cannot use '${field.name}' in having` });
            }
            out[field.name] = QueryBuilder.buildHavingCondition(value, field, scope, depth + 1);
        }

        return out;
    }

    /** A direct value, an operator object, or an aggregation object for one field. */
    private static buildHavingCondition(
        value: unknown,
        field: FieldMeta,
        scope: BuildScope,
        depth: number,
    ): any {
        if (depth > scope.security.maxDepth) throw new BadRequest({ message: 'Filter nesting too deep' });
        if (!QueryBuilder.isPlainObject(value)) return QueryBuilder.buildHavingOperand(value, field, false);

        const out: Record<string, any> = {};
        for (const [key, operand] of Object.entries(value)) {
            if (HAVING_AGGREGATES.has(key)) {
                const numeric = key === '_count' || key === '_avg' || key === '_sum';
                out[key] = QueryBuilder.buildHavingOperand(
                    operand,
                    numeric ? QueryBuilder.aggregateField(key, field) : field,
                    numeric,
                );
            } else if (OperatorRegistry.field(key) === 'not' && QueryBuilder.isPlainObject(operand)) {
                out.not = QueryBuilder.buildHavingCondition(operand, field, scope, depth + 1);
            } else {
                Object.assign(out, QueryBuilder.buildHavingOperand({ [key]: operand }, field, false));
            }
        }
        return out;
    }

    /** Coerce a value or operator object and reject operands of the wrong shape. */
    private static buildHavingOperand(value: unknown, field: FieldMeta, numeric: boolean): any {
        const condition = QueryBuilder.buildFieldCondition(value, field);

        const check = (operand: unknown, key?: string): void => {
            if (Array.isArray(operand)) {
                operand.forEach(item => check(item));
            } else if (QueryBuilder.isPlainObject(operand)) {
                for (const [name, inner] of Object.entries(operand)) check(inner, name);
            } else if (
                numeric && key !== 'mode' && operand !== null
                && typeof operand !== 'number' && typeof operand !== 'bigint'
            ) {
                throw new BadRequest({ message: `Having on '${field.name}' expects a number` });
            }
        };
        const nested = (operand: unknown): boolean =>
            QueryBuilder.isPlainObject(operand)
            && Object.entries(operand).some(
                ([key, inner]) => QueryBuilder.isPlainObject(inner) && (key !== 'not' || nested(inner)),
            );
        if (nested(condition)) {
            throw new BadRequest({ message: `Invalid having value for field '${field.name}'` });
        }
        check(condition);
        return condition;
    }

    /** The numeric type an aggregate of `field` is compared against. */
    private static aggregateField(aggregate: string, field: FieldMeta): FieldMeta {
        let type = 'Float';
        if (aggregate === '_count') type = 'Int';
        else if (aggregate === '_sum' && NUMERIC_TYPES.has(field.type)) type = field.type;
        return { name: field.name, type, kind: 'scalar', isList: false };
    }

    private static isPlainObject(value: unknown): value is Record<string, unknown> {
        return value !== null && typeof value === 'object'
            && !Array.isArray(value) && !(value instanceof Date);
    }

    private static buildRelation(
        value: any,
        relation: RelationMeta,
        scope: BuildScope,
        depth: number,
    ): Record<string, any> {
        if (value === null || typeof value !== 'object' || Array.isArray(value)) {
            throw new BadRequest({ message: `Relation '${relation.name}' expects a nested filter object` });
        }

        const related = DmmfRegistry.model(relation.target);
        const inner = QueryBuilder.descend(scope, relation.name);
        const keys = Object.keys(value);

        if (keys.some(key => OperatorRegistry.isRelation(key))) {
            const result: Record<string, any> = {};
            for (const [key, sub] of Object.entries(value)) {
                if (!OperatorRegistry.isRelation(key)) {
                    throw new BadRequest({ message: `Invalid relation operator '${key}' on '${relation.name}'` });
                }
                result[key] = QueryBuilder.buildWhere(sub, related, inner, depth + 1);
            }
            return result;
        }

        // Bare nested filter: wrap to-many in `some`, keep to-one direct.
        const filter = QueryBuilder.buildWhere(value, related, inner, depth + 1);
        return relation.isList ? { some: filter } : filter;
    }

    /**
     * Build the filter for an embedded MongoDB composite type.
     *
     * Prisma does not accept a bare nested object here — that shape means *whole
     * document equality* — so a plain filter is wrapped in `is` (single document)
     * or `some` (list), which is what `?filter[program][shortname]=X` means.
     *
     * @example
     * // filter[program][shortname]=MAT → { program: { is: { shortname: 'MAT' } } }
     * // filter[program][subjects][type]=lab
     * //   → { program: { is: { subjects: { some: { type: 'lab' } } } } }
     */
    private static buildComposite(
        value: any,
        composite: CompositeMeta,
        scope: BuildScope,
        depth: number,
    ): Record<string, any> {
        if (depth > scope.security.maxDepth) throw new BadRequest({ message: 'Filter nesting too deep' });

        // `program=null` on an optional embedded document.
        if (value === null) return { is: null };
        if (typeof value !== 'object' || Array.isArray(value)) {
            throw new BadRequest({
                message: `Composite field '${composite.name}' expects a nested filter object`,
            });
        }

        const target = DmmfRegistry.composite(composite.target);
        const inner = QueryBuilder.descend(scope, composite.name);
        const keys = Object.keys(value);

        if (keys.some(key => OperatorRegistry.isComposite(key, composite.isList))) {
            const result: Record<string, any> = {};
            for (const [key, sub] of Object.entries(value)) {
                const op = OperatorRegistry.composite(key, composite.isList);
                if (!op) {
                    throw new BadRequest({
                        message: `Invalid operator '${key}' on composite field '${composite.name}'. Available: ${OperatorRegistry.compositeNames(composite.isList).join(', ')}`,
                    });
                }
                if (OperatorRegistry.COMPOSITE_FLAG_OPS.has(op)) {
                    result[op] = sub === true || sub === 'true' || sub === 1 || sub === '1';
                } else if (op === 'equals') {
                    // Whole-document equality: Prisma matches the value verbatim.
                    if (!QueryBuilder.isFullyReadable(target, inner, depth)) {
                        throw new BadRequest({
                            message: `Whole-document equality is not allowed on composite field '${composite.name}'`,
                        });
                    }
                    result.equals = sub;
                } else if (sub === null) {
                    result[op] = null;
                } else {
                    result[op] = QueryBuilder.buildWhere(sub, target, inner, depth + 1);
                }
            }
            return result;
        }

        const filter = QueryBuilder.buildWhere(value, target, inner, depth + 1);
        return composite.isList ? { some: filter } : { is: filter };
    }

    /** Whether every value inside a composite document may be filtered and returned. */
    private static isFullyReadable(target: ModelMeta, scope: BuildScope, depth: number): boolean {
        const { fields } = scope.security;
        if (fields === '*' && !scope.mask) return true;
        if (depth > scope.security.maxDepth) return true;

        const usable = (name: string) =>
            !FieldMask.hides(scope.mask, name) && (fields === '*' || fields.has(name.toLowerCase()));

        return target.fieldNames().every(name => usable(name) && !FieldMask.child(scope.mask, name))
            && target.compositeNames().every(name => usable(name) && QueryBuilder.isFullyReadable(
                DmmfRegistry.composite(target.composite(name)!.target),
                QueryBuilder.descend(scope, name),
                depth + 1,
            ));
    }

    /** Same scope, moved one level down the `hidden` mask tree. */
    private static descend(scope: BuildScope, name: string): BuildScope {
        const mask = FieldMask.child(scope.mask, name);
        return mask === scope.mask ? scope : { ...scope, mask };
    }

    private static buildFieldCondition(value: any, field: FieldMeta): any {
        if (value === null) return null;
        if (Array.isArray(value)) return { in: ValueCoercer.fieldList(value, field) };
        if (typeof value !== 'object') return ValueCoercer.field(value, field);

        const condition: Record<string, any> = {};
        for (const [key, operand] of Object.entries(value)) {
            const op = OperatorRegistry.field(key);
            if (!op) throw new BadRequest({ message: `Unknown operator '${key}'` });

            if (op === 'isNull') {
                const truthy = operand === true || operand === 'true' || operand === 1 || operand === '1';
                if (truthy) condition.equals = null;
                else condition.not = null;
            } else if (OperatorRegistry.LIST_OPS.has(op)) {
                condition[op] = ValueCoercer.fieldList(operand, field);
            } else if (op === 'mode') {
                condition.mode = operand;
            } else if (OperatorRegistry.PARTIAL_OPS.has(op)) {
                // `contains`/`startsWith`/… carry fragments, so the native-type check
                // (a full ObjectId, say) must not apply to them.
                condition[op] = ValueCoercer.scalar(operand, field.type);
            } else if (op === 'not') {
                condition.not = operand !== null && typeof operand === 'object'
                    ? QueryBuilder.buildFieldCondition(operand, field)
                    : ValueCoercer.field(operand, field);
            } else {
                condition[op] = ValueCoercer.field(operand, field);
            }
        }
        return condition;
    }

    /** Pass a JSON filter through, normalising `path` to the datasource syntax. */
    private static buildJson(value: any, syntax: JsonPathSyntax): any {
        if (value === null || typeof value !== 'object' || Array.isArray(value)) {
            return { equals: ValueCoercer.jsonLeaf(value) };
        }
        const out: Record<string, any> = {};
        for (const [key, operand] of Object.entries(value)) {
            if (key === 'path') {
                out.path = QueryBuilder.normalizeJsonPath(operand, syntax);
            } else if (operand !== null && typeof operand === 'object' && !Array.isArray(operand)) {
                out[key] = QueryBuilder.buildJson(operand, syntax);
            } else {
                out[key] = typeof operand === 'string' ? ValueCoercer.jsonLeaf(operand) : operand;
            }
        }
        return out;
    }

    private static normalizeJsonPath(path: any, syntax: JsonPathSyntax): string[] | string {
        const segments = Array.isArray(path)
            ? path.map(String)
            : String(path).replace(/^\$\./, '').split('.');
        return syntax === 'string' ? `$.${segments.join('.')}` : segments;
    }

    // ── orderBy / select / include ─────────────────────────────────────────────

    private static buildOrderBy(
        orderBy: Array<Record<string, SortDir>>,
        model: ModelMeta,
        scope: BuildScope,
    ): Array<Record<string, SortDir>> {
        return orderBy.map(entry => {
            const [field, dir] = Object.entries(entry)[0];
            const resolved = QueryBuilder.resolveField(model, field, scope, 'sort by');
            return { [resolved.name]: dir === 'desc' ? 'desc' : 'asc' } as Record<string, SortDir>;
        });
    }

    private static buildSelect(
        fields: Record<string, any>,
        model: ModelMeta,
        scope: BuildScope,
    ): Record<string, any> {
        const out: Record<string, any> = {};
        for (const key of Object.keys(fields)) {
            // An embedded composite document can be projected as a whole.
            const composite = !FieldMask.hides(scope.mask, key) && model.composite(key);
            if (composite) {
                QueryBuilder.assertFieldAllowed(composite.name, scope.security, 'select');
                out[composite.name] = true;
                continue;
            }
            out[QueryBuilder.resolveField(model, key, scope, 'select').name] = true;
        }
        return out;
    }

    private static buildInclude(
        include: any,
        model: ModelMeta,
        scope: BuildScope,
        depth: number,
    ): Record<string, any> {
        if (depth > scope.security.maxDepth) throw new BadRequest({ message: 'Include nesting too deep' });
        const out: Record<string, any> = {};
        for (const [key, value] of Object.entries(include)) {
            if (FieldMask.hides(scope.mask, key)) {
                throw new BadRequest({ message: `Cannot include unknown relation '${key}' on ${model.name}` });
            }

            // Embedded composite documents always come back with the row; Prisma
            // rejects them inside `include`, so asking for one is a no-op.
            if (model.composite(key)) continue;

            const relation = model.relation(key);
            if (!relation) {
                throw new BadRequest({ message: `Cannot include unknown relation '${key}' on ${model.name}` });
            }
            QueryBuilder.assertRelationAllowed(relation, scope.security);
            if (value && typeof value === 'object' && !Array.isArray(value)) {
                const related = DmmfRegistry.model(relation.target);
                const inner = QueryBuilder.descend(scope, relation.name);
                out[relation.name] = { include: QueryBuilder.buildInclude(value, related, inner, depth + 1) };
            } else {
                out[relation.name] = true;
            }
        }
        return out;
    }

    // ── pagination / aggregations ──────────────────────────────────────────────

    private static applyPagination(
        raw: RawSpec,
        spec: QuerySpec,
        ctx: BuildContext,
        grouping: boolean,
    ): void {
        if (raw.limit !== undefined && raw.limit < 0) {
            throw new BadRequest({ message: `'limit' must not be negative` });
        }
        // A negative `take` pages backwards, so only its size is capped.
        const cap = (take: number) => Math.sign(take) * Math.min(Math.abs(take), ctx.defaults.maxLimit);

        if (!grouping) {
            spec.take = cap(raw.take ?? raw.limit ?? ctx.defaults.limit);
            if (raw.skip !== undefined) {
                spec.skip = raw.skip;
            } else if (raw.cursor !== undefined && raw.page === undefined) {
                // Cursor mode: leave skip undefined so the executor skips the cursor row.
            } else {
                spec.skip = (Math.max(1, raw.page ?? 1) - 1) * Math.abs(spec.take);
            }
            return;
        }

        if (raw.take !== undefined || raw.limit !== undefined) {
            spec.take = cap(raw.take ?? raw.limit!);
        }
        if (raw.skip !== undefined) spec.skip = raw.skip;
        else if (raw.page !== undefined && spec.take) {
            spec.skip = (Math.max(1, raw.page) - 1) * Math.abs(spec.take);
        }
    }

    private static applyAggregations(
        raw: RawSpec,
        spec: QuerySpec,
        model: ModelMeta,
        scope: BuildScope,
    ): void {
        if (raw.by) spec.by = QueryBuilder.fieldList(raw.by, model, scope, 'group by');
        if (raw.sum) spec._sum = QueryBuilder.fieldFlags(raw.sum, model, scope);
        if (raw.avg) spec._avg = QueryBuilder.fieldFlags(raw.avg, model, scope);
        if (raw.min) spec._min = QueryBuilder.fieldFlags(raw.min, model, scope);
        if (raw.max) spec._max = QueryBuilder.fieldFlags(raw.max, model, scope);

        if (raw.count === true || raw.count === 'true') {
            spec._count = true;
        } else if ((typeof raw.count === 'string' && raw.count !== 'false') || Array.isArray(raw.count)) {
            spec._count = QueryBuilder.fieldFlags(raw.count, model, scope);
        }
    }

    private static toList(value: string | string[]): string[] {
        return (Array.isArray(value) ? value : String(value).split(','))
            .map(item => (typeof item === 'string' ? item.trim() : item))
            .filter(Boolean) as string[];
    }

    private static fieldList(
        value: string | string[],
        model: ModelMeta,
        scope: BuildScope,
        verb: string,
    ): string[] {
        return QueryBuilder.toList(value).map(
            name => QueryBuilder.resolveField(model, name, scope, verb).name,
        );
    }

    private static fieldFlags(
        value: string | string[],
        model: ModelMeta,
        scope: BuildScope,
    ): Record<string, true> {
        const out: Record<string, true> = {};
        for (const name of QueryBuilder.toList(value)) {
            out[QueryBuilder.resolveField(model, name, scope, 'aggregate').name] = true;
        }
        return out;
    }

    /**
     * Build the `cursor` argument, coercing and validating it like any other value.
     *
     * Without this the cursor was the one input that reached Prisma unchecked, so
     * `?cursor=2` against a MongoDB `@db.ObjectId` id surfaced as a 500 from inside
     * the driver (`Malformed ObjectID`) instead of a 400.
     */
    private static buildCursor(value: any, model: ModelMeta, scope: BuildScope): Record<string, any> {
        if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
            const { fields, relations } = scope.security;
            const restricted = !!scope.mask || fields !== '*' || relations !== '*';
            const out: Record<string, any> = {};
            for (const [key, operand] of Object.entries(value)) {
                if (restricted) {
                    out[key] = QueryBuilder.buildRestrictedCursor(key, operand, model, scope);
                    continue;
                }
                const field = model.field(key);
                // Unknown keys pass through: Prisma also accepts a compound unique
                // (`{ userId_campusId: { … } }`), which is no single field.
                out[key] = field ? QueryBuilder.cursorValue(operand, field) : operand;
            }
            return out;
        }

        const idField = model.field('id');
        if (!idField) {
            throw new BadRequest({
                message: `Cursor pagination needs an 'id' field on ${model.name}; pass an explicit cursor object instead, e.g. cursor[uuid]=…`,
            });
        }
        return { [idField.name]: QueryBuilder.cursorValue(value, idField) };
    }

    /**
     * One entry of a cursor object under access control. Prisma accepts arbitrary
     * filters next to the unique key, so only readable fields with scalar values
     * pass, either directly or as the members of a compound unique.
     */
    private static buildRestrictedCursor(
        key: string,
        operand: unknown,
        model: ModelMeta,
        scope: BuildScope,
    ): any {
        const member = (name: string, value: unknown) => {
            const field = QueryBuilder.resolveField(model, name, scope, 'paginate by');
            if (QueryBuilder.isPlainObject(value) || Array.isArray(value)) {
                throw QueryBuilder.badCursor(value, field);
            }
            return QueryBuilder.cursorValue(value, field);
        };

        const compound = QueryBuilder.isPlainObject(operand)
            && !FieldMask.hides(scope.mask, key)
            && !OperatorRegistry.logical(key)
            && !model.field(key)
            && !model.relation(key)
            && !model.composite(key);
        if (!compound) return member(key, operand);

        return Object.fromEntries(
            Object.entries(operand as Record<string, unknown>).map(([name, value]) => [name, member(name, value)]),
        );
    }

    /**
     * Coerce one cursor value, reporting failures in terms of the `cursor` parameter.
     *
     * A cursor is a *record identifier*, not a row number, and that is the single
     * most common misreading of it — so when the value does not fit the column, say
     * what a cursor is rather than complaining about a field the client never named.
     */
    private static cursorValue(value: any, field: FieldMeta): any {
        let coerced: any;
        try {
            coerced = ValueCoercer.field(value, field);
        } catch {
            throw QueryBuilder.badCursor(value, field);
        }

        // Coercion is best-effort: an unconvertible value comes back as the raw
        // string, which Prisma would then reject with a validation error of its own.
        const fits =
            field.type === 'Int' || field.type === 'Float' || field.type === 'Decimal'
                ? typeof coerced === 'number'
                : field.type === 'BigInt' ? typeof coerced === 'bigint'
                : field.type === 'DateTime' ? coerced instanceof Date
                : true;
        if (!fits) throw QueryBuilder.badCursor(value, field);

        return coerced;
    }

    private static badCursor(value: any, field: FieldMeta): BadRequest {
        const expected = field.nativeType === 'ObjectId'
            ? 'a 24-character hex ObjectId'
            : `a valid ${field.type}`;
        return new BadRequest({
            message: `Invalid cursor '${value}': a cursor is the '${field.name}' of the last row you saw (see pagination.nextCursor), not a row number, and '${field.name}' expects ${expected}. For positional paging use page and limit instead.`,
        });
    }

    // ── access control ─────────────────────────────────────────────────────────

    private static resolveField(
        model: ModelMeta,
        name: string,
        scope: BuildScope,
        verb = 'filter by',
    ): FieldMeta {
        const field = FieldMask.hides(scope.mask, name) ? undefined : model.field(name);
        if (!field) throw QueryBuilder.unknown(name, model, scope);

        QueryBuilder.assertFieldAllowed(field.name, scope.security, verb);
        return field;
    }

    private static assertFieldAllowed(
        name: string,
        security: ResolvedSecurity,
        verb = 'filter by',
    ): void {
        if (security.fields !== '*' && !security.fields.has(name.toLowerCase())) {
            throw new BadRequest({ message: `Cannot ${verb} field '${name}' (not allowed)` });
        }
    }

    private static assertRelationAllowed(relation: RelationMeta, security: ResolvedSecurity): void {
        if (security.relations !== '*' && !security.relations.has(relation.name.toLowerCase())) {
            throw new BadRequest({ message: `Cannot traverse relation '${relation.name}' (not allowed)` });
        }
    }

    /**
     * The 400 raised for a name the client may not use. Hidden names are reported
     * exactly like names that do not exist, and never appear in the hint, so the
     * response cannot be used to probe for their existence.
     */
    private static unknown(name: string, model: ModelMeta, scope: BuildScope): BadRequest {
        const fields = FieldMask.visible(
            [...model.fieldNames(), ...model.compositeNames()],
            scope.mask,
        );
        const relations = FieldMask.visible(model.relationNames(), scope.mask);
        return new BadRequest({
            message: `Unknown field '${name}' on ${model.name}. Available fields: ${fields.join(', ')}. Relations: ${relations.join(', ')}`,
        });
    }
}
