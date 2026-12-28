import { BadRequest } from '../errors';
import type { SortDir, SortOption } from '../types/query';

/**
 * Checks on client input, shared by every input format. Each rejection is a
 * `400`, so that malformed values never reach Prisma.
 */
export class InputGuard {
    private static readonly WHOLE_NUMBER = /^\s*[+-]?\d+\s*$/;

    static isPlainObject(value: unknown): value is Record<string, unknown> {
        return value !== null && typeof value === 'object'
            && !Array.isArray(value) && !(value instanceof Date);
    }

    static integer(name: string, value: unknown): void {
        if (!Number.isInteger(value)) throw new BadRequest({ message: `'${name}' must be an integer` });
    }

    /** A query-string number. Absent and empty values give `undefined`. */
    static queryInteger(name: string, value: unknown): number | undefined {
        if (value === undefined || value === null || value === '') return undefined;
        if (!InputGuard.WHOLE_NUMBER.test(String(value))) {
            throw new BadRequest({ message: `'${name}' must be an integer` });
        }
        return Number(value);
    }

    static offset(value: unknown): void {
        if (!Number.isSafeInteger(value) || (value as number) < 0) {
            throw new BadRequest({ message: `'skip' must be a non-negative integer` });
        }
    }

    /** One `orderBy` entry: an object with at least one key. */
    static sortEntry(entry: unknown): asserts entry is Record<string, unknown> {
        if (!InputGuard.isPlainObject(entry) || Object.keys(entry).length === 0) {
            throw new BadRequest({ message: `'orderBy' takes objects such as { "field": "asc" }` });
        }
    }

    static direction(field: string, value: unknown): SortDir {
        const direction = typeof value === 'string' ? value.toLowerCase() : value;
        if (direction !== 'asc' && direction !== 'desc') {
            throw new BadRequest({ message: `Sort direction of '${field}' must be 'asc' or 'desc'` });
        }
        return direction;
    }

    /** How one field is sorted: a direction, or Prisma's `{ sort, nulls }`. */
    static sortValue(field: string, value: unknown): SortDir | SortOption {
        if (!InputGuard.isSortOption(value)) return InputGuard.direction(field, value);

        const option: SortOption = { sort: InputGuard.direction(field, value.sort) };
        if ('nulls' in value) {
            if (value.nulls !== 'first' && value.nulls !== 'last') {
                throw new BadRequest({ message: `'nulls' of '${field}' must be 'first' or 'last'` });
            }
            option.nulls = value.nulls;
        }
        return option;
    }

    /** A Prisma `orderBy` tree, which may sort through relations and composites. */
    static sortTree(entry: unknown): Record<string, unknown> {
        InputGuard.sortEntry(entry);
        return Object.fromEntries(Object.entries(entry).map(([key, value]) => [
            key,
            InputGuard.isPlainObject(value) && !InputGuard.isSortOption(value)
                ? InputGuard.sortTree(value)
                : InputGuard.sortValue(key, value),
        ]));
    }

    /**
     * The error to answer a failed read with. Prisma's rejection of the query
     * itself becomes a `400` that repeats nothing of Prisma's message, which is
     * kept as a non-enumerable `cause`. Any other error is returned unchanged.
     */
    static readFailure(error: unknown): unknown {
        const { name, code } = (error ?? {}) as { name?: unknown; code?: unknown };
        const rejected = name === 'PrismaClientValidationError'
            || (name === 'PrismaClientKnownRequestError' && code === 'P2019');
        if (!rejected) return error;

        const failure = new BadRequest({ message: 'Invalid query: a value or operation does not fit the data' });
        return Object.defineProperty(failure, 'cause', { value: error, configurable: true });
    }

    private static isSortOption(value: unknown): value is Record<string, unknown> {
        return InputGuard.isPlainObject(value)
            && typeof value.sort === 'string'
            && Object.keys(value).every(key => key === 'sort' || key === 'nulls');
    }
}
