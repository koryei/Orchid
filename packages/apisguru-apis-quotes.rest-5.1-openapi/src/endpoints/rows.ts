/**
 * Shared row types for the endpoint table.
 *
 * Every OpenAPI operation is one short row: `[method, path, operationId, paramSpec]`.
 * `paramSpec` is a comma separated list of parameter names; a trailing `!`
 * marks a parameter as required (for example `"id!,title,description"`).
 */

/** One table row: `[method, path, operationId, paramSpec]`. */
export type EndpointRow = readonly [
  method: string,
  path: string,
  operationId: string,
  paramSpec: string,
];

/** One parameter derived from a row's `paramSpec`. */
export interface ParamSpec {
  readonly name: string;
  readonly required: boolean;
}

/** Parse a compact parameter spec into structured parameter descriptors. */
export function parseParams(spec: string): ParamSpec[] {
  const params: ParamSpec[] = [];
  for (const raw of spec.split(",")) {
    const token = raw.trim();
    if (token.length === 0) {
      continue;
    }
    const required = token.endsWith("!");
    params.push({ name: required ? token.slice(0, -1) : token, required });
  }
  return params;
}
