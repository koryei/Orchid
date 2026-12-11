/**
 * Compact route table for the Shinobi SDK.
 *
 * Each operation is one line: `<methodName> <METHOD> <path> <operationId> [body | <query> | <query>=<pathParam>]`.
 * Path parameters are derived from the `{name}` placeholders, so a path is
 * written exactly once and feeds both SDK_ENDPOINTS and the client methods.
 */

export type Arg = string | boolean | number | Record<string, unknown> | undefined;
export type ApiMethod = (...args: Arg[]) => Promise<unknown>;

export interface Route {
  readonly name: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly params: readonly string[];
  readonly extra: string | undefined;
}

export interface RouteCall {
  readonly values: Record<string, string>;
  readonly query: Record<string, string | number | boolean> | undefined;
  readonly body: unknown;
  readonly hasBody: boolean;
}

export const PARAM = /\{(\w+)\}/g;

export function parseRoutes(lines: readonly string[]): Route[] {
  return lines.map((line) => {
    const [name = "", method = "", path = "", operationId = "", extra] = line.split(" ");
    return {
      name,
      method,
      path,
      operationId,
      params: [...path.matchAll(PARAM)].map((match) => match[1] ?? ""),
      extra,
    };
  });
}

function scalar(value: Arg): string | number | boolean | undefined {
  return typeof value === "string" || typeof value === "number" || typeof value === "boolean"
    ? value
    : undefined;
}

/** Maps positional method arguments onto path values, an optional body and an optional query entry. */
export function routeCall(route: Route, args: readonly Arg[]): RouteCall {
  const values: Record<string, string> = {};
  route.params.forEach((param, index) => {
    values[param] = String(args[index] ?? "");
  });
  const extra = route.extra;
  if (extra === "body") {
    return { values, query: undefined, body: args[0], hasBody: true };
  }
  if (extra === undefined) {
    return { values, query: undefined, body: undefined, hasBody: false };
  }
  const [key = "", from] = extra.split("=");
  const value = scalar(from === undefined ? args[route.params.length] : values[from]);
  return {
    values,
    query: value === undefined ? undefined : { [key]: value },
    body: undefined,
    hasBody: false,
  };
}
