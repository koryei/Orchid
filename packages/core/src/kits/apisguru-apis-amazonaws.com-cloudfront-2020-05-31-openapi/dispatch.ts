/**
 * Table-driven request planning for the CloudFront SDK.
 *
 * A row of the endpoint table plus a flat parameter object is all it takes to
 * build the request path and the declared header parameters.
 */
import type { OperationSpec, ParamValues } from "./types";
import { appendQuery, expandPath } from "./url";

/** Looks up an operation by its `operationId`. */
export function findOperation(
  operationId: string,
  operations: readonly OperationSpec[]
): OperationSpec | undefined {
  return operations.find((op) => op.operationId === operationId);
}

/**
 * Builds the request path for one operation.
 *
 * Path parameters are substituted and encoded, query parameters are appended
 * (keeping any `#fragment` from the template at the end), optional parameters
 * left undefined are omitted, and required ones must be present.
 */
export function buildOperationPath(op: OperationSpec, params: ParamValues = {}): string {
  const pathValues: Record<string, string> = {};
  for (const spec of op.params) {
    const value = params[spec.name];
    if (value === undefined) {
      if (spec.required) throw new Error(`missing required parameter: ${spec.name}`);
      continue;
    }
    if (spec.in === "path") pathValues[spec.name] = String(value);
  }
  const expanded = expandPath(op.path, pathValues);
  const query: Record<string, string | number | boolean | undefined> = {};
  for (const spec of op.params) {
    if (spec.in !== "query") continue;
    query[spec.name] = params[spec.name];
  }
  return appendQuery(expanded, query);
}

/** Collects declared header parameters for one operation. */
export function buildOperationHeaders(
  op: OperationSpec,
  params: ParamValues = {}
): Record<string, string> {
  const headers: Record<string, string> = {};
  for (const spec of op.params) {
    if (spec.in !== "header") continue;
    const value = params[spec.name];
    if (value === undefined) {
      if (spec.required) throw new Error(`missing required parameter: ${spec.name}`);
      continue;
    }
    headers[spec.name] = String(value);
  }
  return headers;
}
