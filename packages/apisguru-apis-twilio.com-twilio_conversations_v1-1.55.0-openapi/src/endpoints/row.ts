/** One OpenAPI operation, stored as a compact tuple: [method, path, operationId]. */
export type EndpointRow = readonly [method: string, path: string, operationId: string];

const PARAM_PATTERN = /\{([^{}]+)\}/g;

/** Extract the ordered `{Name}` path parameters of an OpenAPI path template. */
export function pathParams(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(PARAM_PATTERN)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** Substitute `{Name}` placeholders with URL-encoded path parameter values. */
export function fillPath(path: string, params: Readonly<Record<string, string | number>>): string {
  return path.replace(PARAM_PATTERN, (_whole: string, name: string): string => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter "${name}" for ${path}`);
    }
    return encodeURIComponent(String(value));
  });
}
