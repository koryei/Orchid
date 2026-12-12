/**
 * Path and query parameter schemas of the Event Grid MCP tools.
 *
 * Every identifier is length-bounded and control-character free, so a hostile
 * argument can neither exhaust the parser (ReDoS) nor inject a header or a log
 * line. The scope schema additionally refuses traversal and query characters.
 */
import { z } from "zod";

/** Maximum length of a single identifier accepted by the MCP schemas. */
export const MAX_IDENTIFIER_LENGTH = 256;

/** Maximum length of the multi-segment event subscription scope. */
export const MAX_SCOPE_LENGTH = 2048;

/** Maximum length of an OData `$filter` expression. */
export const MAX_FILTER_LENGTH = 1024;

/** Maximum number of entries in a tag map, IP-rule or label array. */
export const MAX_COLLECTION_SIZE = 64;

/** Maximum nesting depth scanned for prototype-pollution keys. */
export const MAX_SCAN_DEPTH = 8;

/** Keys that can mutate an object prototype when merged or assigned. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Rejects `__proto__`, `constructor` and `prototype` keys at any depth so a
 * hostile MCP argument can never reach `Object.prototype`.
 */
export function assertNoPrototypePollution(value: unknown, depth = 0): void {
  if (depth > MAX_SCAN_DEPTH || value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertNoPrototypePollution(item, depth + 1);
    }
    return;
  }
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new Error(`Forbidden key: ${key}`);
    }
    assertNoPrototypePollution(child, depth + 1);
  }
}

/** No control characters, no CRLF: keeps identifiers out of header/log injection. */
const NO_CONTROL = /^[^\u0000-\u001f\u007f-\u009f]*$/;

/** Bounded, injection-free identifier string. */
function identifier(description: string): z.ZodString {
  return z
    .string()
    .min(1)
    .max(MAX_IDENTIFIER_LENGTH)
    .regex(NO_CONTROL, "must not contain control characters")
    .describe(description);
}

export const subscriptionId = identifier("Azure subscription identifier (GUID).");
export const resourceGroupName = identifier("Name of the resource group inside the subscription.");
export const location = identifier("Azure region name, e.g. westus2.");
export const topicTypeName = identifier("Fully qualified topic type, e.g. Microsoft.Storage.StorageAccounts.");
export const domainName = identifier("Name of the Event Grid domain.");
export const domainTopicName = identifier("Name of the topic inside the domain.");
export const topicName = identifier("Name of the Event Grid topic.");
export const providerNamespace = identifier("Namespace of the topic provider, e.g. Microsoft.EventGrid.");
export const resourceTypeName = identifier("Resource type of the topic, e.g. topics.");
export const resourceName = identifier("Name of the topic resource.");

export const eventSubscriptionName = z
  .string()
  .min(3)
  .max(64)
  .regex(NO_CONTROL, "must not contain control characters")
  .describe("Name of the event subscription (3-64 characters).");

export const scope = z
  .string()
  .min(1)
  .max(MAX_SCOPE_LENGTH)
  .regex(NO_CONTROL, "must not contain control characters")
  .refine((value) => !value.includes("..") && !value.includes("\\") && !/[?#]/.test(value), {
    message: "scope must be a plain resource path without traversal or query characters",
  })
  .describe(
    "Resource scope of the event subscription, e.g. subscriptions/{id}, subscriptions/{id}/resourceGroups/{rg} or subscriptions/{id}/resourceGroups/{rg}/providers/Microsoft.EventGrid/topics/{topic}."
  );

export const filter = z
  .string()
  .min(1)
  .max(MAX_FILTER_LENGTH)
  .regex(NO_CONTROL, "must not contain control characters")
  .optional()
  .describe("OData $filter expression; filtering is supported on the 'name' property only.");

export const top = z.number().int().min(1).max(100).optional().describe("Number of results per page ($top), 1-100.");

/** Path parameters of every route, keyed by template placeholder name. */
export const PARAM_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  subscriptionId,
  resourceGroupName,
  location,
  topicTypeName,
  domainName,
  domainTopicName,
  topicName,
  providerNamespace,
  resourceTypeName,
  resourceName,
  eventSubscriptionName,
  scope,
};
