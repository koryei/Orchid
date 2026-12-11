import { compactQuery, safeAssign, type Query } from "./query-value";

/** Result of splitting validated tool input into SDK call pieces. */
export interface ToolCall {
  readonly pathParams: Record<string, string>;
  readonly query: Query;
  readonly body: Record<string, unknown> | undefined;
  readonly headers: Record<string, string>;
}

/** Declarative wiring of one MCP tool onto an SDK operation. */
export interface ToolPlan {
  readonly pathKeys: readonly string[];
  readonly queryKeys?: readonly string[];
  readonly bodyKeys?: readonly string[];
  readonly headerKeys?: readonly string[];
  readonly expectEmpty?: boolean;
}

/** Split validated tool input into SDK call pieces. */
export function buildCall(
  input: Readonly<Record<string, unknown>>,
  plan: ToolPlan
): ToolCall {
  const pathParams: Record<string, string> = {};
  for (const key of plan.pathKeys) {
    const value = input[key];
    if (value !== undefined && value !== null) {
      safeAssign(pathParams, key, String(value));
    }
  }

  const querySource: Record<string, unknown> = {};
  const queryKeys = plan.queryKeys ?? Object.keys(input).filter((key) => !plan.pathKeys.includes(key));
  for (const key of queryKeys) {
    if (Object.prototype.hasOwnProperty.call(input, key)) {
      safeAssign(querySource, key, input[key]);
    }
  }
  const query = compactQuery(querySource);

  let body: Record<string, unknown> | undefined;
  if (plan.bodyKeys && plan.bodyKeys.length > 0) {
    const payload: Record<string, unknown> = {};
    for (const key of plan.bodyKeys) {
      const value = input[key];
      if (value !== undefined) {
        safeAssign(payload, key, value);
      }
    }
    body = payload;
  }

  const headers: Record<string, string> = {};
  for (const key of plan.headerKeys ?? []) {
    const value = input[key];
    if (typeof value === "string") {
      safeAssign(headers, key, value);
    }
  }

  return { pathParams, query, body, headers };
}
