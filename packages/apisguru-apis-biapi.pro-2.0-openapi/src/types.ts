export type HttpMethod = "GET" | "POST" | "PUT" | "DELETE" | "PATCH";

/** One OpenAPI operation: HTTP method plus the templated path. */
export type EndpointRow = readonly [method: HttpMethod, path: string];

/** Public manifest entry mirroring the OpenAPI operation. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Values accepted for query parameters. */
export type QueryValue = string | number | boolean | undefined;

/** Parameters accepted by a table driven endpoint call. */
export interface CallOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
  readonly signal?: AbortSignal;
}

/** Normalised HTTP response returned by the client. */
export interface ApiResponse {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extracts the names of the path parameters of a templated path. */
export function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) names.push(name);
  }
  return names;
}

/** Camel cased operation id derived from the method and the path. */
export function operationIdFor(method: string, path: string): string {
  const segments = path.split("/").filter((segment) => segment.length > 0);
  const camel = segments
    .map((segment) =>
      segment
        .replace(/[{}]/g, "")
        .split(/[^A-Za-z0-9]+/)
        .filter((part) => part.length > 0)
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join("")
    )
    .join("");
  return `${method.toLowerCase()}${camel}`;
}

/** Substitutes `{name}` placeholders with the supplied values. */
export function fillPath(template: string, params: Record<string, unknown>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = params[name];
    if (value === undefined || value === null || value === "") {
      throw new Error(`missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}
