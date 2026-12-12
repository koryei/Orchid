/**
 * Zod vocabulary of the Event Grid MCP surface.
 *
 * Each path parameter is described once here; the per-operation input schemas
 * are assembled from those pieces by {@link buildToolSchema}.
 */
import { z } from "zod";

/** Longest free-text value accepted by any MCP schema. */
export const MAX_TEXT = 1_024;
/** Longest single ARM resource name accepted by any MCP schema. */
export const MAX_NAME = 256;
/** Longest ARM scope path accepted by any MCP schema. */
export const MAX_SCOPE = 2_048;
/** Largest accepted collection in an MCP payload. */
export const MAX_COLLECTION = 100;

/** Traversal separators, encoded dots/slashes, and control characters. */
const TRAVERSAL = /\.\.|%2e|%2f|%5c|[\\/\u0000-\u001f\u007f]/i;
/** Keys that would rewrite the prototype chain of a merged object. */
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function hasForbiddenKeys(value: Record<string, unknown>): boolean {
  return Object.keys(value).some((key) => FORBIDDEN_KEYS.has(key));
}

/** Bounded single path segment that cannot escape its template slot. */
const segment = (label: string) =>
  z
    .string()
    .min(1)
    .max(MAX_NAME)
    .describe(label)
    .refine((value) => !TRAVERSAL.test(value), {
      message: `${label} must not contain traversal sequences, separators, or control characters`,
    });

/** Optional `api-version` query parameter. */
export const apiVersion = z
  .string()
  .min(1)
  .max(64)
  .describe("Client API version query parameter, e.g. 2019-02-01-preview");
/** OData filter expression. */
export const filter = z.string().max(MAX_TEXT).describe("OData filter expression used to narrow the results");
/** Page size. */
export const top = z.number().int().positive().max(1_000).describe("Maximum number of results to return");
/** Event subscription label filter. */
export const label = z.string().max(MAX_NAME).describe("Label used to filter event subscription results");

/** Every path parameter of the Event Grid RP, by template name. */
export const PATH_PARAMS: Readonly<Record<string, z.ZodTypeAny>> = {
  subscriptionId: segment("The Microsoft Azure subscription ID"),
  resourceGroupName: segment("The name of the resource group within the subscription"),
  location: segment("Name of the Azure location, e.g. westus2"),
  topicTypeName: segment("Name of the topic type, e.g. Microsoft.Storage.StorageAccounts"),
  domainName: segment("Name of the Event Grid domain"),
  domainTopicName: segment("Name of the domain topic"),
  topicName: segment("Name of the Event Grid topic"),
  eventSubscriptionName: segment("Name of the event subscription (3-64 characters)").pipe(z.string().min(3).max(64)),
  scope: z
    .string()
    .min(1)
    .max(MAX_SCOPE)
    .describe(
      "Scope of the event subscription: a subscription, resource group, resource or Event Grid topic path without the leading slash"
    )
    .refine(
      (value) => {
        const trimmed = value.replace(/^\/+|\/+$/g, "");
        if (!trimmed || /\\|[\u0000-\u001f\u007f]|%2e|%2f|%5c/i.test(trimmed)) {
          return false;
        }
        return trimmed
          .split("/")
          .every((part) => part.length > 0 && part.length <= MAX_NAME && part !== "." && part !== "..");
      },
      { message: "scope must be a safe ARM resource path without traversal segments" }
    ),
  providerNamespace: segment("Namespace of the resource provider of the topic"),
  resourceTypeName: segment("Resource type of the topic"),
  resourceName: segment("Name of the topic resource"),
};

/** ARM resource tags. */
export const tags = z
  .record(z.string().max(MAX_NAME))
  .describe("ARM resource tags")
  .refine((value) => Object.keys(value).length <= 50 && !hasForbiddenKeys(value), {
    message: "tags must not contain prototype-polluting keys and may hold at most 50 entries",
  });

/** Shared access key name. */
export const keyName = (resource: string) =>
  z
    .string()
    .min(1)
    .max(64)
    .describe(`Key name of the ${resource} to regenerate (key1 or key2)`);
