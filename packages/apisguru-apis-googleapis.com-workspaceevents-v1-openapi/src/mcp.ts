import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ListSubscriptionsResponse,
  type Operation,
  type Subscription,
} from "./client";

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

/** Semantic MCP server exposing every operation of the Google Workspace Events API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-workspaceevents-v1-openapi";
const SERVER_VERSION = "0.0.1";

const notificationEndpointSchema = z
  .object({
    pubsubTopic: z
      .string()
      .min(1)
      .optional()
      .describe("Cloud Pub/Sub topic receiving events, e.g. projects/my-project/topics/my-topic"),
  })
  .strict();

const payloadOptionsSchema = z
  .object({
    fieldMask: z.string().min(1).optional().describe("Comma-separated fields to include in the payload"),
    includeResource: z.boolean().optional().describe("Whether the payload includes changed resource data"),
  })
  .strict();

const subscriptionSchema = z
  .object({
    name: z.string().min(1).optional().describe("Resource name, format subscriptions/{subscription}"),
    eventTypes: z
      .array(z.string().min(1))
      .min(1)
      .optional()
      .describe("CloudEvents event types to receive about the target resource"),
    targetResource: z
      .string()
      .min(1)
      .optional()
      .describe("Full resource name of the monitored Workspace resource"),
    notificationEndpoint: notificationEndpointSchema
      .optional()
      .describe("Where the subscription delivers events (Pub/Sub topic)"),
    payloadOptions: payloadOptionsSchema.optional().describe("Options about the event payload contents"),
    ttl: z.string().min(1).optional().describe("Time-to-live duration, e.g. 86400s"),
    expireTime: z.string().min(1).optional().describe("UTC expiry timestamp"),
    etag: z.string().min(1).optional().describe("Server-computed checksum for optimistic concurrency"),
  })
  .strict();

const nameSchema = z
  .string()
  .min(1)
  .describe("Resource name of the subscription, format subscriptions/{subscription}");

const listSchema = z
  .object({
    filter: z
      .string()
      .min(1)
      .optional()
      .describe('Query filter, e.g. event_types:"google.workspace.chat.message.v1.created"'),
    pageSize: z.number().int().min(1).max(100).optional().describe("Maximum subscriptions per page"),
    pageToken: z.string().min(1).optional().describe("Token from a previous list call"),
  })
  .strict();

const createSchema = z
  .object({
    body: subscriptionSchema.optional().describe("Subscription to create"),
    validateOnly: z.boolean().optional().describe("Validate and preview without creating"),
  })
  .strict();

const getSchema = z.object({ name: nameSchema }).strict();

const deleteSchema = z
  .object({
    name: nameSchema,
    allowMissing: z.boolean().optional().describe("Succeed when the subscription is not found"),
    etag: z.string().min(1).optional().describe("Etag that must match the server value"),
    validateOnly: z.boolean().optional().describe("Validate and preview without deleting"),
  })
  .strict();

const patchSchema = z
  .object({
    name: nameSchema,
    body: subscriptionSchema.optional().describe("Subscription fields to update"),
    updateMask: z.string().min(1).optional().describe("Fields to update, e.g. expire_time or ttl"),
    validateOnly: z.boolean().optional().describe("Validate and preview without updating"),
  })
  .strict();

const reactivateSchema = z
  .object({
    name: nameSchema,
    body: z.object({}).strict().optional().describe("Empty reactivation request body"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "null" : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "list_subscriptions",
      description:
        "List Google Workspace subscriptions, optionally filtered by event type or target resource (GET /v1/subscriptions).",
      method: "GET",
      path: "/v1/subscriptions",
      operationId: "workspaceevents.subscriptions.list",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<ListSubscriptionsResponse> =>
          client.listSubscriptions({
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "create_subscription",
      description:
        "Create a Google Workspace subscription delivering events to a Pub/Sub topic (POST /v1/subscriptions).",
      method: "POST",
      path: "/v1/subscriptions",
      operationId: "workspaceevents.subscriptions.create",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<Operation> =>
          client.createSubscription({
            body: parsed.body as Subscription | undefined,
            validateOnly: parsed.validateOnly,
          })
        ),
    },
    {
      name: "get_subscription",
      description: "Get details about a Google Workspace subscription (GET /v1/{name}).",
      method: "GET",
      path: "/v1/{name}",
      operationId: "workspaceevents.subscriptions.get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<Subscription> =>
          client.getSubscription({ name: parsed.name })
        ),
    },
    {
      name: "delete_subscription",
      description: "Delete a Google Workspace subscription (DELETE /v1/{name}).",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "workspaceevents.subscriptions.delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<Operation> =>
          client.deleteSubscription({
            name: parsed.name,
            allowMissing: parsed.allowMissing,
            etag: parsed.etag,
            validateOnly: parsed.validateOnly,
          })
        ),
    },
    {
      name: "patch_subscription",
      description:
        "Update or renew a Google Workspace subscription, e.g. its expire_time or ttl (PATCH /v1/{name}).",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "workspaceevents.subscriptions.patch",
      inputSchema: patchSchema,
      handler: (input) =>
        run(patchSchema, input, async (parsed): Promise<Operation> =>
          client.patchSubscription({
            name: parsed.name,
            body: parsed.body as Subscription | undefined,
            updateMask: parsed.updateMask,
            validateOnly: parsed.validateOnly,
          })
        ),
    },
    {
      name: "reactivate_subscription",
      description:
        "Reactivate a suspended Google Workspace subscription, resetting its state to ACTIVE (POST /v1/{name}:reactivate).",
      method: "POST",
      path: "/v1/{name}:reactivate",
      operationId: "workspaceevents.subscriptions.reactivate",
      inputSchema: reactivateSchema,
      handler: (input) =>
        run(reactivateSchema, input, async (parsed): Promise<Operation> =>
          client.reactivateSubscription({ name: parsed.name, body: parsed.body })
        ),
    },
  ];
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

export type { ClientOptions };
