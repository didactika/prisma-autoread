import { BadRequest } from '../errors';
import { DmmfRegistry } from './dmmf/registry';
import { OperatorRegistry } from './operators';
import { FieldMask } from './mask';
import type { ModelMetadata } from '../types/dmmf';
import type { QuerySpec, ResolvedSecurity, MaskNode } from '../types/query';

/**
 * Applies the security policy to an **already-built** {@link QuerySpec}.
 *
 * Adapters that produce Prisma args without going through {@link QueryBuilder} —
 * today only the legacy GET engine, which is frozen and cannot be re-plumbed —
 * would otherwise escape the allow-lists entirely. This validator walks the spec
 * with the same rules and rejects anything the builder would have rejected.
 */
export class SpecGuard {
    /** Keys that stay at the same model level while walking a `where` tree. */
    private static readonly PASSTHROUGH = new Set(['AND', 'OR', 'NOT', 'and', 'or', 'not']);

    static check(spec: QuerySpec, model: ModelMetadata, security?: ResolvedSecurity): void {
        if (!security) return;
        if (security.fields === '*' && security.relations === '*' && !security.hidden) return;

        const mask = security.hidden;
        if (spec.where) SpecGuard.where(spec.where, model, security, mask, 0);

        for (const entry of spec.orderBy ?? []) SpecGuard.orderBy(entry, model, security, mask, 0);
        for (const name of Object.keys(spec.select ?? {})) {
            SpecGuard.field(name, model, security, mask, 'select');
        }
        for (const name of spec.distinct ?? []) {
            SpecGuard.field(name, model, security, mask, 'distinct');
            SpecGuard.compared(name, model, mask, 'distinct');
        }
        for (const name of spec.by ?? []) {
            SpecGuard.field(name, model, security, mask, 'group by');
            SpecGuard.compared(name, model, mask, 'group by');
        }
        if (spec.include) SpecGuard.include(spec.include, model, security, mask, 0);
    }

    // ── walkers ───────────────────────────────────────────────────────────────

    private static where(
        node: any,
        model: ModelMetadata,
        security: ResolvedSecurity,
        mask: MaskNode | undefined,
        depth: number,
    ): void {
        if (depth > security.maxDepth) throw new BadRequest({ message: 'Filter nesting too deep' });
        if (node === null || typeof node !== 'object') return;

        if (Array.isArray(node)) {
            for (const item of node) SpecGuard.where(item, model, security, mask, depth + 1);
            return;
        }

        for (const [key, value] of Object.entries(node)) {
            if (SpecGuard.PASSTHROUGH.has(key)) {
                SpecGuard.where(value, model, security, mask, depth + 1);
                continue;
            }
            if (FieldMask.hides(mask, key)) throw SpecGuard.unknown(key, model);

            const relation = model.relation(key);
            if (relation) {
                SpecGuard.relation(relation.name, security);
                SpecGuard.nested(
                    value,
                    DmmfRegistry.model(relation.target),
                    security,
                    FieldMask.child(mask, relation.name),
                    op => OperatorRegistry.isRelation(op),
                    depth,
                );
                continue;
            }

            const composite = model.composite(key);
            if (composite) {
                SpecGuard.allowed(composite.name, security, 'filter by');
                SpecGuard.nested(
                    value,
                    DmmfRegistry.composite(composite.target),
                    security,
                    FieldMask.child(mask, composite.name),
                    op => OperatorRegistry.isComposite(op, composite.isList),
                    depth,
                );
                continue;
            }

            SpecGuard.field(key, model, security, mask, 'filter by');
            SpecGuard.json(key, value, model, mask);
        }
    }

    /** A JSON column with hidden keys is only filterable along a readable path. */
    private static json(name: string, value: unknown, model: ModelMetadata, mask: MaskNode | undefined): void {
        const child = FieldMask.child(mask, name);
        if (!child || value === null || !model.isJson(name)) return;
        if (!FieldMask.allowsJsonPath(child, (value as { path?: unknown }).path)) {
            throw new BadRequest({ message: `Filter on '${name}' needs a 'path' to a readable value` });
        }
    }

    /** A JSON column with hidden keys cannot be compared as a whole value. */
    private static compared(name: string, model: ModelMetadata, mask: MaskNode | undefined, verb: string): void {
        if (model.isJson(name) && FieldMask.child(mask, name)) {
            throw new BadRequest({ message: `Cannot use '${name}' in ${verb}` });
        }
    }

    /** Ordering through a relation or composite is checked at every level it reaches. */
    private static orderBy(
        entry: object,
        model: ModelMetadata,
        security: ResolvedSecurity,
        mask: MaskNode | undefined,
        depth: number,
    ): void {
        if (depth > security.maxDepth) throw new BadRequest({ message: 'Sort nesting too deep' });

        for (const [key, direction] of Object.entries(entry)) {
            if (FieldMask.hides(mask, key)) throw SpecGuard.unknown(key, model);
            if (key === '_count') continue;

            const relation = model.relation(key);
            const composite = relation ? undefined : model.composite(key);
            if (!relation && !composite) {
                SpecGuard.field(key, model, security, mask, 'sort by');
                continue;
            }
            if (relation) SpecGuard.relation(relation.name, security);
            else SpecGuard.allowed(composite!.name, security, 'sort by');

            if (direction && typeof direction === 'object') {
                SpecGuard.orderBy(
                    direction,
                    relation
                        ? DmmfRegistry.model(relation.target)
                        : DmmfRegistry.composite(composite!.target),
                    security,
                    FieldMask.child(mask, (relation ?? composite!).name),
                    depth + 1,
                );
            }
        }
    }

    /** Walk into a relation/composite value, unwrapping its operators first. */
    private static nested(
        value: any,
        target: ModelMetadata,
        security: ResolvedSecurity,
        mask: MaskNode | undefined,
        isOperator: (key: string) => boolean,
        depth: number,
    ): void {
        if (value === null || typeof value !== 'object' || Array.isArray(value)) return;

        const keys = Object.keys(value);
        if (keys.some(isOperator)) {
            for (const key of keys) {
                if (isOperator(key)) SpecGuard.where(value[key], target, security, mask, depth + 1);
            }
            return;
        }
        SpecGuard.where(value, target, security, mask, depth + 1);
    }

    private static include(
        node: any,
        model: ModelMetadata,
        security: ResolvedSecurity,
        mask: MaskNode | undefined,
        depth: number,
    ): void {
        if (depth > security.maxDepth) throw new BadRequest({ message: 'Include nesting too deep' });

        for (const [key, value] of Object.entries(node ?? {})) {
            if (FieldMask.hides(mask, key)) throw SpecGuard.unknown(key, model);

            // `_count` counts every relation, so all of them must be readable.
            if (key === '_count' && value === true && security.relations === '*'
                && FieldMask.visible(model.relationNames(), mask).length === model.relationNames().length) {
                continue;
            }
            if (model.composite(key)) continue;

            const relation = model.relation(key);
            if (!relation) throw SpecGuard.unknown(key, model);
            SpecGuard.relation(relation.name, security);
            if (value === true) continue;

            // Only nesting is accepted: `where`, `select` or `orderBy` would reach unchecked fields.
            const keys = value && typeof value === 'object' && !Array.isArray(value)
                ? Object.keys(value)
                : [];
            if (keys.length !== 1 || keys[0] !== 'include') {
                throw new BadRequest({ message: `Invalid include on relation '${relation.name}'` });
            }
            SpecGuard.include(
                (value as { include: object }).include,
                DmmfRegistry.model(relation.target),
                security,
                FieldMask.child(mask, relation.name),
                depth + 1,
            );
        }
    }

    // ── checks ────────────────────────────────────────────────────────────────

    private static field(
        name: string,
        model: ModelMetadata,
        security: ResolvedSecurity,
        mask: MaskNode | undefined,
        verb: string,
    ): void {
        if (FieldMask.hides(mask, name)) throw SpecGuard.unknown(name, model);

        const field = model.field(name) ?? model.composite(name);
        if (!field) {
            // With hidden fields, a missing name must be answered like a hidden one.
            if (security.hidden) throw SpecGuard.unknown(name, model);
            return;
        }
        SpecGuard.allowed(field.name, security, verb);
    }

    private static relation(name: string, security: ResolvedSecurity): void {
        if (security.relations !== '*' && !security.relations.has(name.toLowerCase())) {
            throw new BadRequest({ message: `Cannot traverse relation '${name}' (not allowed)` });
        }
    }

    private static allowed(name: string, security: ResolvedSecurity, verb: string): void {
        if (security.fields !== '*' && !security.fields.has(name.toLowerCase())) {
            throw new BadRequest({ message: `Cannot ${verb} field '${name}' (not allowed)` });
        }
    }

    private static unknown(name: string, model: ModelMetadata): BadRequest {
        return new BadRequest({ message: `Unknown field '${name}' on ${model.name}` });
    }
}
