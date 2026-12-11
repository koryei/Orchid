import { z } from "zod";
import { boundedJson, guardedJson, inspectJson } from "./scratch";
import { ApiError, OPS, OrchidClient, redactSecrets, type ClientOptions } from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Event Grid API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-eventgrid-eventgrid-2019-06-01-swagger";
const SERVER_VERSION = "0.0.1";
const MAX_RESULT_CHARS = 262_144;
const MAX_PROPERTY_DEPTH = 12;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const SEGMENT_CHARS = /^[A-Za-z0-9._-]+$/;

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

/** Free-form JSON bag: size/depth/keys are bounded before any merge happens. */
const freeJsonBag = guardedJson(z.record(boundedJson(MAX_PROPERTY_DEPTH)));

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

function schemaFor(name: string, path: string): z.ZodTypeAny {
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

function describeOperation(name: string, method: string, path: string): string {
  return `${method} ${path} (${name}). Azure Event Grid management operation; returns the JSON response body.`;
}

function boundedText(text: string): string {
  const redacted = redactSecrets(text);
  return redacted.length > MAX_RESULT_CHARS ? `${redacted.slice(0, MAX_RESULT_CHARS)}[truncated]` : redacted;
}

function textResult(data: unknown): McpToolResult {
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

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: boundedText(`Invalid input: ${detail.join("; ")}`) }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: boundedText(status > 0 ? `${status}: ${message}` : message) }],
    isError: true,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return OPS.map(([name, method, path]) => {
    const inputSchema = schemaFor(name, path);
    return {
      name: name.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`),
      description: describeOperation(name, method, path),
      method,
      path,
      operationId: `${name.charAt(0).toUpperCase()}${name.slice(1)}`,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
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
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
