/** Linear-time path trimming for values that may come from an HTTP request. */
export class PathNormalizer {
    static stripEdgeSlashes(value: string): string {
        let start = 0;
        let end = value.length;

        while (start < end && value.charCodeAt(start) === 47) start++;
        while (end > start && value.charCodeAt(end - 1) === 47) end--;

        return value.slice(start, end);
    }

    static stripTrailingSlashes(value: string): string {
        let end = value.length;
        while (end > 0 && value.charCodeAt(end - 1) === 47) end--;
        return value.slice(0, end);
    }

    /**
     * The part of a request pathname that precedes the route: the mount prefix,
     * without a trailing slash and empty at the root. As many trailing segments
     * as the route path has are removed, so route parameters are covered too.
     */
    static mountPath(pathname: string, routePath: string): string {
        const route = PathNormalizer.stripEdgeSlashes(routePath);
        let mount = PathNormalizer.stripTrailingSlashes(pathname);
        for (let left = route ? route.split('/').length : 0; left > 0; left--) {
            mount = PathNormalizer.stripTrailingSlashes(mount.slice(0, mount.lastIndexOf('/') + 1));
        }
        return mount;
    }
}
