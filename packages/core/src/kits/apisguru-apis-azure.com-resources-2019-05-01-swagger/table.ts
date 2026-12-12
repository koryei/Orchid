/**
 * Derives the SDK surface (method names, endpoint manifest, semantic roles)
 * from the endpoint table so no operation is ever written out by hand.
 */
import {
  AZURE_QUERY_WIRE,
  BODY_OPERATIONS,
  ENDPOINT_ROWS,
  QUERY_PARAMS,
  type EndpointRow,
} from "./endpoints";
import type { EndpointSpec, QueryValue } from "./transport";

/** One fully described operation, derived from a table row. */
export interface OperationSpec extends EndpointSpec {
  /** camelCase client method name. */
  readonly methodName: string;
  /** Semantic role, for example `resourceGroups.get`. */
  readonly role: string;
  /** Path parameter names, in template order. */
  readonly pathParams: readonly string[];
  /** Optional query parameter names, as exposed to callers. */
  readonly queryParams: readonly string[];
  /** Whether the operation carries a JSON request body. */
  readonly hasBody: boolean;
}

const PATH_PARAM = /\{([^}]+)\}/g;

/** Splits `Group_Action` into its two halves. */
function splitOperationId(operationId: string): readonly [string, string] {
  const index = operationId.indexOf("_");
  if (index < 0) {
    return [operationId, ""];
  }
  return [operationId.slice(0, index), operationId.slice(index + 1)];
}

function lowerFirst(value: string): string {
  return `${value.charAt(0).toLowerCase()}${value.slice(1)}`;
}

/** camelCase SDK method name derived from an operation id. */
export function methodNameOf(operationId: string): string {
  const [group, action] = splitOperationId(operationId);
  return `${lowerFirst(group)}${action.charAt(0).toUpperCase()}${action.slice(1)}`;
}

/** Semantic role derived from an operation id, for example `resources.get`. */
export function roleOf(operationId: string): string {
  const [group, action] = splitOperationId(operationId);
  return `${lowerFirst(group)}.${lowerFirst(action)}`;
}

/** Path parameter names of a path template, in order. */
export function pathParamNames(path: string): string[] {
  return [...path.matchAll(PATH_PARAM)]
    .map((match) => match[1])
    .filter((value): value is string => typeof value === "string");
}

/** Renames caller-facing query keys to their OData wire names (`top` -> `$top`). */
export function wireQuery(query: Record<string, QueryValue>): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(query)) {
    out[AZURE_QUERY_WIRE[key] ?? key] = value;
  }
  return out;
}

function describe(row: EndpointRow): OperationSpec {
  const [method, path, operationId] = row;
  return {
    method,
    path,
    operationId,
    methodName: methodNameOf(operationId),
    role: roleOf(operationId),
    pathParams: pathParamNames(path),
    queryParams: QUERY_PARAMS[operationId] ?? [],
    hasBody: BODY_OPERATIONS.has(operationId),
  };
}

/** Every operation of the API, in table order. */
export const OPERATIONS: readonly OperationSpec[] = ENDPOINT_ROWS.map(describe);

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map((op) => ({
  method: op.method,
  path: op.path,
  operationId: op.operationId,
}));

/** Operations keyed by operation id. */
export const OPERATIONS_BY_ID: ReadonlyMap<string, OperationSpec> = new Map(
  OPERATIONS.map((op) => [op.operationId, op])
);

/** Operations keyed by semantic role. */
export const OPERATIONS_BY_ROLE: ReadonlyMap<string, OperationSpec> = new Map(
  OPERATIONS.map((op) => [op.role, op])
);
