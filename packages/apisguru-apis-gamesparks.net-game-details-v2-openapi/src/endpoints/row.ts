/** One OpenAPI operation: HTTP method, templated path and operation id. */
export interface EndpointRow {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Matches a `{name}` path template segment. */
const PATH_PARAM = /\{([^}]+)\}/g;

/** Names of the path parameters declared by a templated path, in order. */
export function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(PATH_PARAM)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** Substitute `{name}` placeholders with encoded path parameter values. */
export function fillPath(path: string, params: Readonly<Record<string, string | number>>): string {
  return path.replace(PATH_PARAM, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}
