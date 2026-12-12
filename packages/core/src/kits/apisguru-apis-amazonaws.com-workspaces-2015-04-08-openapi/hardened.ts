/**
 * Transport hardening for the WorkSpaces client.
 *
 * Every operation method (and therefore every MCP tool handler) funnels
 * through `invoke`, so validation is installed exactly once, here:
 *   * the operation id must be one of the declared operations;
 *   * caller headers are checked for control characters and may not override
 *     the transport-owned ones;
 *   * JSON bodies are refused when they carry prototype-polluting keys or
 *     absurd nesting;
 *   * error messages are redacted before they escape.
 */
import { OPERATION_IDS } from "./operations";
import { WorkspacesApiError, WorkspacesClient, type JsonObject, type RequestOptions } from "./transport";
import { assertSafePathSegment, sanitizeHeaders, sanitizeJson, sanitizeText } from "./sanitize";

const originalInvoke = WorkspacesClient.prototype.invoke;
const KNOWN_OPERATIONS: ReadonlySet<string> = new Set<string>(OPERATION_IDS);

WorkspacesClient.prototype.invoke = async function hardenedInvoke<T>(
  this: WorkspacesClient,
  operationId: string,
  body?: JsonObject,
  options?: RequestOptions
): Promise<T> {
  assertSafePathSegment(operationId, "operationId");
  if (!KNOWN_OPERATIONS.has(operationId)) {
    throw new Error(`Unknown operation: ${sanitizeText(operationId)}`);
  }
  const safeOptions: RequestOptions = {
    headers: sanitizeHeaders(options?.headers),
    signal: options?.signal,
  };
  const safeBody = body === undefined ? undefined : sanitizeJson(body);
  try {
    const result = await originalInvoke.call(this, operationId, safeBody, safeOptions);
    return result as T;
  } catch (error) {
    if (error instanceof WorkspacesApiError) {
      throw new WorkspacesApiError(sanitizeText(error.message), error.status, error.body, error.code);
    }
    throw new Error(sanitizeText(error instanceof Error ? error.message : "request failed"));
  }
};
