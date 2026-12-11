/** HTTP verbs used by the BeyondCorp API document. */
export type HttpMethod = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

/** One OpenAPI operation described as a compact table row. */
export interface EndpointRow {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
  readonly summary: string;
}

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

const PATH_PARAM = /\{([^}]+)\}/g;

/** Names of the `{placeholder}` segments of a templated path, in order. */
export function pathParamsOf(template: string): readonly string[] {
  const names: string[] = [];
  for (const match of template.matchAll(PATH_PARAM)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** True when the row's method carries a JSON request body. */
export function hasRequestBody(method: HttpMethod): boolean {
  return method === "POST" || method === "PATCH" || method === "PUT";
}
