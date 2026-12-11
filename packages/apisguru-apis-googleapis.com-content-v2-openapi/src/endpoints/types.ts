/** One OpenAPI operation as a compact table row: method, path, operationId. */
export type EndpointRow = readonly [method: string, path: string, operationId: string];

const PATH_PARAM_RE = /\{([^}]+)\}/g;

/** Names of the `{param}` placeholders of an OpenAPI path, in order. */
export function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(PATH_PARAM_RE)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** Replace every `{param}` placeholder with its URL-encoded value. */
export function fillPath(path: string, params: Readonly<Record<string, string>>): string {
  return path.replace(PATH_PARAM_RE, (_match, name: string) => {
    const value = params[name];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/** Stable `METHOD path` key used for parity checks. */
export function endpointKey(method: string, path: string): string {
  return `${method.toUpperCase()} ${path}`;
}
