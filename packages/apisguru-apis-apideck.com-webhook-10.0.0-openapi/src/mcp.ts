import { z } from "zod";
import { ApiError, OrchidClient, UNIFIED_API_IDS, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Apideck Webhook API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-apideck.com-webhook-10.0.0-openapi";
const SERVER_VERSION = "10.0.0";

const idSchema = z.string().min(1).describe("JWT webhook token identifying the subscription");
const serviceIdSchema = z.string().min(1).describe("Service provider id, e.g. factorialhr");
const eventTypeSchema = z
  .string()
  .min(1)
  .optional()
  .describe(
    "Downstream event name when the connector supplies none, e.g. Employees::Events::EmployeeCreated"
  );

const payloadSchema = z
  .union([z.record(z.string(), z.unknown()), z.array(z.record(z.string(), z.unknown())).min(1)])
  .describe("Webhook event payload, a single event object or a non-empty array of events");

const pagingSchema = {
  cursor: z.string().min(1).optional().describe("Cursor from meta.cursors for the next page"),
  limit: z.number().int().min(1).max(200).optional().describe("Page size, 1-200 (default 20)"),
};

const eventLogsAllSchema = z
  .object({
    ...pagingSchema,
    filter: z
      .object({
        consumer_id: z.string().optional(),
        entity_type: z.string().optional(),
        event_type: z.string().optional(),
        exclude_apis: z.string().optional(),
        service: z.object({ id: z.string() }).strict().optional(),
      })
      .strict()
      .optional()
      .describe("Filter event logs, e.g. { event_type: 'vault.connection.updated' }"),
  })
  .strict();

const webhooksAllSchema = z.object({ ...pagingSchema }).strict();

const webhookVerifySchema = z
  .object({
    id: idSchema,
    serviceId: serviceIdSchema,
    eventType: eventTypeSchema,
  })
  .strict();

const webhooksResolveSchema = z
  .object({
    id: idSchema,
    serviceId: serviceIdSchema,
    eventType: eventTypeSchema,
    body: payloadSchema,
  })
  .strict();

const webhooksAddSchema = z
  .object({
    delivery_url: z.string().min(1).describe("HTTPS endpoint that receives the events"),
    status: z.enum(["enabled", "disabled"]).describe("Subscription status"),
    events: z
      .array(z.string().min(1))
      .min(1)
      .describe("Subscribed events, ['*'] enables every event"),
    unified_api: z.enum(UNIFIED_API_IDS).describe("Apideck Unified API, e.g. crm"),
    description: z.string().nullable().optional().describe("Human readable description"),
  })
  .strict();

const webhooksIdSchema = z.object({ id: idSchema }).strict();

const webhooksUpdateSchema = z
  .object({
    id: idSchema,
    delivery_url: z.string().min(1).optional(),
    status: z.enum(["enabled", "disabled"]).optional(),
    events: z.array(z.string().min(1)).min(1).optional(),
    description: z.string().nullable().optional(),
  })
  .strict();

const webhooksExecuteSchema = z
  .object({
    id: idSchema,
    serviceId: serviceIdSchema,
    body: payloadSchema,
  })
  .strict();

const webhooksShortExecuteSchema = z
  .object({
    id: idSchema,
    serviceId: serviceIdSchema,
    lookupId: z
      .string()
      .min(1)
      .optional()
      .describe("Unique identifier used to look up the consumer/connection"),
    eventType: eventTypeSchema,
    body: payloadSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "event_logs_all",
      description:
        "List webhook event delivery logs with cursor paging and deepObject filters (GET /webhook/logs).",
      method: "GET",
      path: "/webhook/logs",
      operationId: "eventLogsAll",
      inputSchema: eventLogsAllSchema,
      handler: (input) =>
        run(eventLogsAllSchema, input, async (parsed) =>
          client.eventLogsAll({
            cursor: parsed.cursor,
            limit: parsed.limit,
            filter: parsed.filter,
          })
        ),
    },
    {
      name: "webhook_verify",
      description:
        "Resolve a webhook from its lookup token and execute it (GET /webhook/w/{id}/{serviceId}).",
      method: "GET",
      path: "/webhook/w/{id}/{serviceId}",
      operationId: "webhookVerify",
      inputSchema: webhookVerifySchema,
      handler: (input) =>
        run(webhookVerifySchema, input, async (parsed) =>
          client.webhookVerify({
            id: parsed.id,
            serviceId: parsed.serviceId,
            eventType: parsed.eventType,
          })
        ),
    },
    {
      name: "webhooks_resolve",
      description:
        "Resolve a connection webhook and execute it with an event payload (POST /webhook/w/{id}/{serviceId}).",
      method: "POST",
      path: "/webhook/w/{id}/{serviceId}",
      operationId: "webhooksResolve",
      inputSchema: webhooksResolveSchema,
      handler: (input) =>
        run(webhooksResolveSchema, input, async (parsed) =>
          client.webhooksResolve({
            id: parsed.id,
            serviceId: parsed.serviceId,
            eventType: parsed.eventType,
            body: parsed.body,
          })
        ),
    },
    {
      name: "webhooks_all",
      description: "List webhook subscriptions with cursor paging (GET /webhook/webhooks).",
      method: "GET",
      path: "/webhook/webhooks",
      operationId: "webhooksAll",
      inputSchema: webhooksAllSchema,
      handler: (input) =>
        run(webhooksAllSchema, input, async (parsed) =>
          client.webhooksAll({ cursor: parsed.cursor, limit: parsed.limit })
        ),
    },
    {
      name: "webhooks_add",
      description: "Create a webhook subscription to receive events (POST /webhook/webhooks).",
      method: "POST",
      path: "/webhook/webhooks",
      operationId: "webhooksAdd",
      inputSchema: webhooksAddSchema,
      handler: (input) =>
        run(webhooksAddSchema, input, async (parsed) =>
          client.webhooksAdd({
            delivery_url: parsed.delivery_url,
            status: parsed.status,
            events: parsed.events,
            unified_api: parsed.unified_api,
            description: parsed.description,
          })
        ),
    },
    {
      name: "webhooks_delete",
      description: "Delete a webhook subscription (DELETE /webhook/webhooks/{id}).",
      method: "DELETE",
      path: "/webhook/webhooks/{id}",
      operationId: "webhooksDelete",
      inputSchema: webhooksIdSchema,
      handler: (input) =>
        run(webhooksIdSchema, input, async (parsed) => client.webhooksDelete({ id: parsed.id })),
    },
    {
      name: "webhooks_one",
      description: "Get one webhook subscription (GET /webhook/webhooks/{id}).",
      method: "GET",
      path: "/webhook/webhooks/{id}",
      operationId: "webhooksOne",
      inputSchema: webhooksIdSchema,
      handler: (input) =>
        run(webhooksIdSchema, input, async (parsed) => client.webhooksOne({ id: parsed.id })),
    },
    {
      name: "webhooks_update",
      description: "Update a webhook subscription (PATCH /webhook/webhooks/{id}).",
      method: "PATCH",
      path: "/webhook/webhooks/{id}",
      operationId: "webhooksUpdate",
      inputSchema: webhooksUpdateSchema,
      handler: (input) =>
        run(webhooksUpdateSchema, input, async (parsed) =>
          client.webhooksUpdate({
            id: parsed.id,
            body: {
              delivery_url: parsed.delivery_url,
              status: parsed.status,
              events: parsed.events,
              description: parsed.description,
            },
          })
        ),
    },
    {
      name: "webhooks_execute",
      description:
        "Execute a webhook for a service with an event payload (POST /webhook/webhooks/{id}/execute/{serviceId}).",
      method: "POST",
      path: "/webhook/webhooks/{id}/execute/{serviceId}",
      operationId: "webhooksExecute",
      inputSchema: webhooksExecuteSchema,
      handler: (input) =>
        run(webhooksExecuteSchema, input, async (parsed) =>
          client.webhooksExecute({
            id: parsed.id,
            serviceId: parsed.serviceId,
            body: parsed.body,
          })
        ),
    },
    {
      name: "webhooks_short_execute",
      description:
        "Execute a webhook through the short route with lookup id (POST /webhook/webhooks/{id}/x/{serviceId}).",
      method: "POST",
      path: "/webhook/webhooks/{id}/x/{serviceId}",
      operationId: "webhooksShortExecute",
      inputSchema: webhooksShortExecuteSchema,
      handler: (input) =>
        run(webhooksShortExecuteSchema, input, async (parsed) =>
          client.webhooksShortExecute({
            id: parsed.id,
            serviceId: parsed.serviceId,
            lookupId: parsed.lookupId,
            eventType: parsed.eventType,
            body: parsed.body,
          })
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
