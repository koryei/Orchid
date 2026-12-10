/** Path parameters substituted into a templated endpoint path. */
export type PathParams = Record<string, string>;

/**
 * Fill `{placeholder}` segments of an endpoint path with encoded values.
 *
 * Google Cloud resource names contain `/` separators, so each segment is
 * encoded individually and the separators are preserved.
 */
export function fillPath(path: string, params: PathParams): string {
  return path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter "${key}" for ${path}`);
    }
    return value
      .split("/")
      .map((segment: string) => encodeURIComponent(segment))
      .join("/");
  });
}
