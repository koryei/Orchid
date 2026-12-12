/**
 * Turns a loose input bag (MCP tool arguments, or a caller of the generic
 * dispatcher) into the positional arguments of one SDK method.
 */
import type { OperationSpec } from "./table";
import type { PathValue, QueryValue } from "./transport";

/** Loose input bag accepted by the generic dispatcher. */
export type InputBag = Record<string, unknown>;

/** Runtime shape of one table-driven SDK method. */
export type ClientCall = (...args: unknown[]) => Promise<unknown>;

/** Object whose camelCase methods are the table-driven SDK operations. */
export type DispatchTarget = Record<string, unknown>;

/** Reads a path parameter, accepting only strings and numbers. */
function pathValue(input: InputBag, name: string): PathValue {
  const value = input[name];
  if (typeof value === "string" || typeof value === "number") {
    return value;
  }
  throw new Error(`Missing required path parameter: ${name}`);
}

/** Collects the query parameters that were actually supplied. */
export function queryOf(spec: OperationSpec, input: InputBag): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  for (const key of spec.queryParams) {
    const value = input[key];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      query[key] = value;
    }
  }
  return query;
}

/**
 * Positional arguments of `spec`'s SDK method: path values in template order,
 * then the query record when the operation takes one, then the JSON body.
 */
export function buildArgs(spec: OperationSpec, input: InputBag): unknown[] {
  const args: unknown[] = spec.pathParams.map((name) => pathValue(input, name));
  if (spec.queryParams.length > 0) {
    args.push(queryOf(spec, input));
  }
  if (spec.hasBody) {
    args.push(input["body"] ?? {});
  }
  return args;
}

/** Resolves one SDK method by name, refusing prototype-walking names. */
export function resolveCall(target: DispatchTarget, name: string): ClientCall {
  if (name === "__proto__" || name === "constructor" || name === "prototype") {
    throw new Error("Unknown client method");
  }
  const fn = target[name];
  if (typeof fn !== "function") {
    throw new Error(`Unknown client method: ${name}`);
  }
  return (fn as ClientCall).bind(target);
}
