/**
 * Semantic MCP server for the Azure Event Grid management API.
 *
 * One MCP tool is generated per row of the shared operation table: the input
 * schema is assembled from the path parameters of the row's template plus the
 * shared `$filter` / `$top` / `api-version` query fields, so no schema is
 * written twice.
 */
import { z } from "zod";
import {
  EventGridApiError,
  EventGridClient,
  EVENTGRID_OPS,
  redactSecrets,
} from "./eventgrid-client";

/** Text content block returned by an MCP tool handler. */
export interface EventGridMcpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface EventGridMcpToolResult {
  readonly content: readonly EventGridMcpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface EventGridMcpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<EventGridMcpToolResult>;
}

/** Semantic MCP server exposing every operation of the Event Grid API. */
export interface EventGridMcpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly EventGridMcpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<EventGridMcpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-eventgrid-eventgrid-2019-06-01-swagger";
const SERVER_VERSION = "0.0.1";
const MAX_RESULT_CHARS = 262_144;
const MAX_PROPERTY_DEPTH = 12;
const MAX_INPUT_DEPTH = 24;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const SEGMENT_CHARS = /^[A-Za-z0-9._-]+$/;
const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Bounded, traversal-proof path segment (no separators, no `..`, no control chars). */
function pathSegment(max: number, label: string): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(max)
    .regex(SEGMENT_CHARS, `${label} may only contain letters, digits, dot, underscore and dash`)
    .refine((value) => !value.includes(".."), `${label} must not contain path traversal sequences`);
}

const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^[A-Za-z0-9.-]+$/, "apiVersion may only contain letters, digits, dot and dash")
  .optional()
  .describe("Version of the API to be used with the client request, e.g. 2019-06-01");

/** Per-parameter schemas, keyed by the `{name}` used in the path templates. */
const PARAMS: Readonly<Record<string, z.ZodTypeAny>> = {
  subscriptionId: pathSegment(128, "subscriptionId").describe(
    "Subscription credentials that uniquely identify a Microsoft Azure subscription"
  ),
  resourceGroupName: pathSegment(90, "resourceGroupName").describe(
    "The name of the resource group within the user's subscription"
  ),
  location: pathSegment(64, "location").describe("Name of the Azure location, e.g. westus2"),
  topicTypeName: pathSegment(128, "topicTypeName").describe("Name of the topic type"),
  domainName: pathSegment(64, "domainName").describe("Name of the Event Grid domain"),
  domainTopicName: pathSegment(128, "domainTopicName").describe("Name of the domain topic"),
  topicName: pathSegment(128, "topicName").describe("Name of the Event Grid topic"),
  providerNamespace: pathSegment(128, "providerNamespace").describe("Namespace of the resource provider"),
  resourceTypeName: pathSegment(128, "resourceTypeName").describe("Name of the resource type"),
  resourceName: pathSegment(128, "resourceName").describe("Name of the resource"),
  eventSubscriptionName: pathSegment(64, "eventSubscriptionName")
    .refine((value) => value.length >= 3, "eventSubscriptionName must be at least 3 characters")
    .describe("Name of the event subscription, 3 to 64 alphanumeric characters"),
  scope: z
    .string()
    .min(1)
    .max(1024)
    .refine(
      (value) => !CONTROL_CHARS.test(value) && !value.includes("\\") && !value.includes(".."),
      "scope must not contain control characters, backslashes or path traversal sequences"
    )
    .describe("Scope of the event subscription: a subscription, resource group, resource id or topic id"),
};

const listFields = {
  filter: z
    .string()
    .max(1024)
    .refine((value) => !CONTROL_CHARS.test(value), "filter must not contain control characters")
    .optional()
    .describe("OData filter expression applied to the list results ($filter)"),
  top: z
    .number()
    .int()
    .min(1)
    .max(100)
    .optional()
    .describe("Number of results to return per page, 1 to 100 ($top)"),
  apiVersion: apiVersionSchema,
};

/** Deepest container nesting level of an arbitrary JSON value. */
function measureDepth(value: unknown, depth = 0): number {
  if (Array.isArray(value)) {
    let deepest = depth;
    for (const item of value) {
      const nested = measureDepth(item, depth + 1);
      if (nested > deepest) {
        deepest = nested;
      }
    }
    return deepest;
  }
  if (value !== null && typeof value === "object") {
    let deepest = depth;
    for (const entry of Object.values(value as Record<string, unknown>)) {
      const nested = measureDepth(entry, depth + 1);
      if (nested > deepest) {
        deepest = nested;
      }
    }
    return deepest;
  }
  return depth;
}

/**
 * Inspect the *raw* JSON value before Zod can normalise it: prototype-polluting
 * keys, control characters and excessive nesting are reported here, because a
 * parser rebuilding the object would silently drop a `__proto__` key.
 */
function inspectJson(value: unknown, depth = 0): string | null {
  if (depth > MAX_INPUT_DEPTH) {
    return "payload is nested too deeply";
  }
  if (typeof value === "string") {
    return CONTROL_CHARS.test(value) ? "payload string contains control characters" : null;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const problem = inspectJson(item, depth + 1);
      if (problem !== null) {
        return problem;
      }
    }
    return null;
  }
  if (value !== null && typeof value === "object") {
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (UNSAFE_KEYS.has(key)) {
        return `payload key "${key}" is not allowed`;
      }
      if (CONTROL_CHARS.test(key)) {
        return "payload key contains control characters";
      }
      const problem = inspectJson(entry, depth + 1);
      if (problem !== null) {
        return problem;
      }
    }
  }
  return null;
}

/** Wraps a schema so the raw input is inspected before Zod parses it. */
function guardedJson<T>(schema: z.ZodType<T>): z.ZodType<T> {
  return z.custom<T>((value) => inspectJson(value) === null && schema.safeParse(value).success, {
    message: "payload contains hostile or oversized content",
  });
}

/** Schema that accepts only JSON values whose nesting depth stays within `max`. */
function boundedJson(max: number): z.ZodType<unknown> {
  return z.custom<unknown>((value) => measureDepth(value) <= max, {
    message: "payload is nested too deeply",
  });
}

/** Free-form JSON bag: size/depth/keys are bounded before any merge happens. */
const freeJsonBag = guardedJson(boundedJson(MAX_PROPERTY_DEPTH));

const tagsSchema = guardedJson(z.record(z.string())).optional().describe("Resource tags");

const trackedResourceBodySchema = z
  .object({
    location: pathSegment(64, "location").describe("Azure location of the resource"),
    tags: tagsSchema,
    properties: freeJsonBag.optional().describe("Resource-specific properties bag"),
  })
  .strict();

const regenerateKeyBodySchema = z
  .object({ keyName: z.enum(["key1", "key2"]).describe("Name of the shared access key to regenerate") })
  .strict();

const eventSubscriptionBodySchema = z
  .object({
    properties: z
      .object({
        destination: freeJsonBag.optional().describe("Delivery destination of the events"),
        filter: freeJsonBag.optional().describe("Filter applied to the events"),
        labels: z.array(z.string().max(256)).max(32).optional().describe("User defined labels"),
        expirationTimeUtc: z.string().max(64).optional().describe("Expiration time of the subscription"),
        retryPolicy: freeJsonBag.optional().describe("Delivery retry policy"),
        deadLetterDestination: freeJsonBag.optional().describe("Dead letter destination"),
      })
      .strict()
      .optional(),
  })
  .strict();

/**
 * Per-operation schema overrides for the operations that carry a request body.
 * Everything else gets a strict schema generated from its path parameters plus
 * the shared `$filter` / `$top` / `api-version` query fields.
 */
const EXTRA: Readonly<Record<string, z.ZodObject<z.ZodRawShape>>> = {
  domainsUpdate: z.object({ tags: tagsSchema }).strict(),
  domainsCreateOrUpdate: z.object({ body: trackedResourceBodySchema }).strict(),
  domainsRegenerateKey: z.object({ body: regenerateKeyBodySchema }).strict(),
  topicsUpdate: z.object({ tags: tagsSchema }).strict(),
  topicsCreateOrUpdate: z.object({ body: trackedResourceBodySchema }).strict(),
  topicsRegenerateKey: z.object({ body: regenerateKeyBodySchema }).strict(),
  eventSubscriptionsCreateOrUpdate: z.object({ body: eventSubscriptionBodySchema }).strict(),
  eventSubscriptionsUpdate: z.object({ body: eventSubscriptionBodySchema }).strict(),
};

/** Fields of a path template, in order of appearance. */
function pathFields(path: string): string[] {
  const names: string[] = [];
  for (const segment of path.split("/")) {
    if (segment.startsWith("{") && segment.endsWith("}")) {
      names.push(segment.slice(1, -1));
    }
  }
  return names;
}

/** Strict input schema of one operation, generated from its path template. */
export function eventGridSchemaFor(name: string, path: string): z.ZodTypeAny {
  const shape: z.ZodRawShape = { ...listFields };
  for (const field of pathFields(path)) {
    const schema = PARAMS[field];
    if (schema === undefined) {
      throw new Error(`No schema for path parameter: ${field}`);
    }
    shape[field] = schema;
  }
  const extra = EXTRA[name];
  if (extra !== undefined) {
    Object.assign(shape, extra.shape);
  }
  return z.object(shape).strict();
}

/** Human readable description of one generated tool. */
export function describeEventGridOperation(name: string, method: string, path: string): string {
  return `${method} ${path} (${name}). Azure Event Grid management operation; returns the JSON response body.`;
}

/** MCP tool name of an operation id (`topicsGet` becomes `topics_get`). */
export function eventGridToolName(operationId: string): string {
  return operationId.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
}

function boundedText(text: string): string {
  const redacted = redactSecrets(text);
  return redacted.length > MAX_RESULT_CHARS ? `${redacted.slice(0, MAX_RESULT_CHARS)}[truncated]` : redacted;
}

function textResult(data: unknown): EventGridMcpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data) ?? "null";
  }
  return { content: [{ type: "text", text: boundedText(text) }] };
}

function errorResult(error: unknown): EventGridMcpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: boundedText(`Invalid input: ${detail.join("; ")}`) }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof EventGridApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: boundedText(status > 0 ? `${status}: ${message}` : message) }],
    isError: true,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createEventGridMcpTools(client: EventGridClient): readonly EventGridMcpTool[] {
  return EVENTGRID_OPS.map(([name, method, path]) => {
    const inputSchema = eventGridSchemaFor(name, path);
    return {
      name: eventGridToolName(name),
      description: describeEventGridOperation(name, method, path),
      method,
      path,
      operationId: `${name.charAt(0).toUpperCase()}${name.slice(1)}`,
      inputSchema,
      handler: async (input: unknown): Promise<EventGridMcpToolResult> => {
        const hostile = inspectJson(input);
        if (hostile !== null) {
          return { content: [{ type: "text", text: boundedText(`Invalid input: input: ${hostile}`) }], isError: true };
        }
        const parsed = inputSchema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        const fields = parsed.data as Record<string, unknown>;
        const params: Record<string, string | number | boolean | undefined> = {};
        for (const [key, value] of Object.entries(fields)) {
          if (key !== "body" && key !== "tags" && value !== undefined) {
            params[key] = value as string | number | boolean;
          }
        }
        const body =
          fields.body ?? (fields.tags === undefined ? undefined : { tags: fields.tags as Record<string, string> });
        try {
          const result = await client.call(name, params, body);
          return textResult(result === undefined ? undefined : result);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createEventGridMcpServer(client: EventGridClient): EventGridMcpServer {
  const tools = createEventGridMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const EVENTGRID_MCP_TOOLS: readonly EventGridMcpTool[] = createEventGridMcpTools(new EventGridClient());

/** Default semantic MCP server instance. */
export const EVENTGRID_MCP_SERVER: EventGridMcpServer = createEventGridMcpServer(new EventGridClient());

export type { EventGridClientOptions } from "./eventgrid-client";
