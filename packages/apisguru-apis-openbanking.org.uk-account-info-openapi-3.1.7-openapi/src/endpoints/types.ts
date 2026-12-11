/**
 * One row describes one OpenAPI operation. The whole SDK and MCP surface is
 * generated from these rows so the code stays small and table driven.
 */
export interface EndpointRow {
  /** HTTP method, upper case. */
  readonly method: string;
  /** OpenAPI path template, e.g. `/accounts/{AccountId}/balances`. */
  readonly path: string;
  /** OpenAPI operationId, unique per spec. */
  readonly operationId: string;
  /** Short human summary taken from the spec. */
  readonly summary: string;
  /** Query parameter names accepted by the operation. */
  readonly query?: readonly string[];
  /** True when the operation expects a JSON request body. */
  readonly body?: boolean;
}

/** Path template tokens, e.g. `/a/{X}/b/{Y}` gives `["X", "Y"]`. */
export function pathParams(path: string): string[] {
  const found: string[] = [];
  const parts = path.split("/");
  for (const part of parts) {
    if (part.startsWith("{") && part.endsWith("}")) {
      found.push(part.slice(1, -1));
    }
  }
  return found;
}
