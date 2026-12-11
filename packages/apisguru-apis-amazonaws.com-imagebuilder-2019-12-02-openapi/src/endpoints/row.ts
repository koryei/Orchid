export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS";

export interface ParamSpec {
  /** Parameter name exactly as it appears in the OpenAPI document. */
  readonly name: string;
  /** Where the parameter travels: query string or path segment. */
  readonly in: "query" | "path";
  readonly required: boolean;
  readonly description: string;
}

export interface EndpointRow {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
  readonly summary: string;
  readonly params: readonly ParamSpec[];
  /** True when the OpenAPI operation declares a JSON request body. */
  readonly body: boolean;
}

export function q(
  name: string,
  required: boolean,
  description: string,
): ParamSpec {
  return { name, in: "query", required, description };
}

export function p(
  name: string,
  required: boolean,
  description: string,
): ParamSpec {
  return { name, in: "path", required, description };
}

/** Placeholder rendered into a path template, e.g. `/tags/{resourceArn}`. */
export function pathKeys(path: string): string[] {
  const keys: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const key = match[1];
    if (key) keys.push(key);
  }
  return keys;
}

export function fillPath(path: string, values: Record<string, string>): string {
  return path.replace(/\{([^}]+)\}/g, (_whole, key: string) => {
    const value = values[key];
    if (value === undefined || value === "") {
      throw new Error(`missing path parameter "${key}" for ${path}`);
    }
    return encodeURIComponent(value);
  });
}
