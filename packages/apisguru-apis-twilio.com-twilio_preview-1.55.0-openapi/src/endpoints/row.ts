/**
 * Table of every operation of the Twilio - Preview OpenAPI document.
 *
 * One short row per `(METHOD, path)` pair; the SDK client and the MCP server
 * are both generated from this table instead of one hand written method per
 * endpoint. Rows are split over several modules to keep each file small.
 */

/** One row of the endpoint table. */
export interface EndpointRow {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Build one endpoint row. */
export function r(method: string, path: string, operationId: string): EndpointRow {
  return { method, path, operationId };
}

/** Extract the `{Param}` names of a path template. */
export function pathParams(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}
