import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS } from "./client";
import { assertSafeValue, isSafeSegment, redactAuth } from "./guard";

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

/** Semantic MCP server exposing every operation of the EventGrid management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-eventgrid-eventgrid-2017-06-15-preview-swagger";
const SERVER_VERSION = "0.0.1";

/** Longest path parameter accepted by a tool schema. */
export const MAX_PARAM_LENGTH = 1_024;

/** Linear-time allow list for the api-version query parameter. */
const SAFE_VERSION = /^[0-9A-Za-z][0-9A-Za-z._-]{0,63}$/;

/** One-line description of every path parameter used by the API. */
const PARAM_DOC: Readonly<Record<string, string>> = {
  subscriptionId: "Subscription credentials that uniquely identify the Microsoft Azure subscription",
  resourceGroupName: "The name of the resource group within the user's subscription",
  location: "Name of the Azure location, e.g. westus2",
  topicTypeName: "Name of the topic type, e.g. Microsoft.Storage.StorageAccounts",
  topicName: "Name of the EventGrid topic",
  providerNamespace: "Namespace of the provider of the topic",
  resourceTypeName: "Name of the resource type",
  resourceName: "Name of the resource",
  scope: "The scope of the event subscription: a subscription, resource group, top level resource or EventGrid topic ARM id",
  eventSubscriptionName: "Name of the event subscription",
};

/** snake_case tool name derived from an OpenAPI operationId. */
export function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/_+/g, "_")
    .toLowerCase();
}

/** Path parameter names of one OpenAPI path template, in order. */
export function pathParams(path: string): readonly string[] {
  return [...path.matchAll(/\{([^{}]+)\}/g)].map((match) => match[1] ?? "");
}

/** Whether one operation carries a JSON request body. */
export function takesBody(method: string, operationId: string): boolean {
  return method === "PUT" || method === "PATCH" || operationId.includes("RegenerateKey");
}

function safeSegmentSchema(name: string): z.ZodTypeAny {
  return z
    .string()
    .min(1)
    .max(MAX_PARAM_LENGTH)
    .refine((value) => isSafeSegment(value), {
      message: "must be a single URL path segment without traversal sequences",
    })
    .describe(PARAM_DOC[name] ?? name);
}

/** Reject prototype pollution, excessive nesting and oversized payloads. */
function safePayloadSchema(): z.ZodTypeAny {
  return z
    .unknown()
    .describe("JSON request body sent with the operation")
    .refine(
      (body) => {
        try {
          assertSafeValue(body);
          return true;
        } catch {
          return false;
        }
      },
      { message: "must not contain prototype keys, deep nesting or oversized values" }
    );
}

/** Build the strict Zod input schema of one operation from its path template. */
export function inputSchemaFor(method: string, path: string, operationId: string): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParams(path)) {
    shape[name] = safeSegmentSchema(name);
  }
  if (takesBody(method, operationId)) {
    shape.body = safePayloadSchema();
  }
  shape.apiVersion = z
    .string()
    .min(1)
    .max(64)
    .regex(SAFE_VERSION, "must be a dotted API version")
    .optional()
    .describe("Client API version query parameter, e.g. 2017-06-15-preview");
  const base = z.object(shape).strict();
  return takesBody(method, operationId)
    ? base.refine((value) => value.body !== undefined, { message: "body: Required" })
    : base;
}

/**
 * Extra runtime guard applied to every tool call, beyond the Zod schema:
 * rejects hostile inputs even when a caller bypasses the schema.
 */
export function checkToolInput(input: unknown): void {
  if (input === null || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("Tool input must be a JSON object");
  }
  assertSafeValue(input);
}

function textResult(data: unknown): McpToolResult {
  const text =
    data === undefined ? "null" : typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return {
      content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }],
      isError: true,
    };
  }
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactAuth(raw);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Shape a rejected input as a tool error, never echoing credentials. */
function invalidInputResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "invalid input";
  return { content: [{ type: "text", text: `Invalid input: ${redactAuth(raw)}` }], isError: true };
}

async function run(
  schema: z.ZodTypeAny,
  input: unknown,
  execute: (parsed: Record<string, unknown>) => Promise<unknown>
): Promise<McpToolResult> {
  try {
    checkToolInput(input);
  } catch (error) {
    return invalidInputResult(error);
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data as Record<string, unknown>));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((spec) => {
    const key = `${spec.method} ${spec.path}`;
    const schema = inputSchemaFor(spec.method, spec.path, spec.operationId);
    return {
      name: toolName(spec.operationId),
      description: `${spec.operationId}: ${spec.method} ${spec.path}`,
      method: spec.method,
      path: spec.path,
      operationId: spec.operationId,
      inputSchema: schema,
      handler: (input: unknown) => run(schema, input, (parsed) => client.request(key, parsed)),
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
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
